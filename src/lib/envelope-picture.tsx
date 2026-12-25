import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";
import sharp from "sharp";
import { invitation as i } from "@/config/demo";
import type { Theme } from "@/config/types";
import { format } from "./dates";
import { heart } from "./heart";
import { sealInitials } from "./initials";
import { raisedInitials } from "./relief";

/* The pictures that travel with the link: the sealed envelope that a chat shows
   beside it, and the seal in the tab of the browser. Both follow the names, the
   date and the theme in data.json, and are drawn once when the site is built. */

const envelopeSize = { width: 1200, height: 630 };
const { width, height } = envelopeSize;

// As in themes.css, with the paper a little lighter for a small picture.
type Tones = {
  flap: string;
  fold: string;
  left: string;
  right: string;
  pen: string;
  gold: string;
  grain: number;
  // The letters in the tab, lighter or darker than their wax.
  letters: string;
};
const tones: Record<Theme, Tones> = {
  olive: {
    flap: "#fffaf1",
    fold: "#fdf6ea",
    left: "#f5ead8",
    right: "#f1e5d0",
    pen: "#39281d",
    gold: "#a87a3a",
    grain: 0.42,
    letters: "#ffe9d6",
  },
  burgundy: {
    flap: "#6d1a2b",
    fold: "#651727",
    left: "#561020",
    right: "#4f0e1d",
    pen: "#f3dcb2",
    gold: "#e3c088",
    grain: 0.35,
    letters: "#5a3410",
  },
  sand: {
    flap: "#efe7da",
    fold: "#eae1d2",
    left: "#e0d5c4",
    right: "#d9cdbb",
    pen: "#231f1b",
    gold: "#7d6644",
    grain: 0.5,
    letters: "#e6d5b8",
  },
  midnight: {
    flap: "#f6f4f1",
    fold: "#f0eeec",
    left: "#e7e5e5",
    right: "#dedde0",
    pen: "#17223e",
    gold: "#94712f",
    grain: 0.4,
    letters: "#f0dcae",
  },
};
const paper = tones[i.theme];
const dark = i.theme === "burgundy";

const file = (...path: string[]) => readFile(join(process.cwd(), ...path));
const image = (name: string) =>
  join(process.cwd(), "public", "images", name + ".webp");
const typeface = (family: string, name: string) =>
  file("node_modules/@fontsource", family, "files", name + ".woff");

async function lettering(node: ReactElement, size = envelopeSize) {
  const bodoni = (letters: string) =>
    typeface("bodoni-moda", `bodoni-moda-${letters}-400-normal`);
  const cormorant = (style: string) =>
    typeface("cormorant-garamond", "cormorant-garamond-latin-" + style);
  const [names, accents, and, initials, date] = await Promise.all([
    bodoni("latin"),
    bodoni("latin-ext"),
    cormorant("600-italic"),
    cormorant("700-normal"),
    file("src/assets/jost-500.woff"),
  ]);
  const drawn = new ImageResponse(node, {
    ...size,
    fonts: [
      { name: "Names", data: names },
      { name: "Accents", data: accents },
      { name: "And", data: and },
      { name: "Initials", data: initials },
      { name: "Date", data: date },
    ],
  });
  return Buffer.from(await drawn.arrayBuffer());
}
const drawing = (body: string, defs: string, size = envelopeSize) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size.width}" height="${size.height}"><defs>${defs}</defs>${body}</svg>`,
  );
const soft = (id: string, by: number) =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${by}"/></filter>`;

async function envelope() {
  const middle = width / 2;
  const flap = `M-30-14H${width + 30}L${middle + 40} 314Q${middle} 336 ${middle - 40} 314Z`;
  const fold = `M-10 ${height + 6}L${middle - 44} 288Q${middle} 262 ${middle + 44} 288L${width + 10} ${height + 6}Z`;
  // The gold line inside the flap.
  const line = `M46 22H${width - 46}L${middle + 34} 292Q${middle} 311 ${middle - 34} 292Z`;
  const grain = await sharp(image("paper-grain")).png().toBuffer();
  const sheet = (d: string, colour: string) =>
    `<path d="${d}" fill="${colour}"/><path d="${d}" fill="url(#light)"/>`;
  const cast = (d: string, opacity: number, by: number) =>
    `<path d="${d}" transform="translate(0 ${by})" fill="#3a220a" opacity="${opacity}" filter="url(#soft)"/>`;
  return sharp(
    drawing(
      `<path fill="${paper.left}" d="M0 0H${width}V${height}H0Z"/>
      <path fill="${paper.right}" d="M${width}-20 ${middle} 318V${height}H${width}Z"/>
      <path fill="url(#sides)" d="M0 0H${width}V${height}H0Z"/>
      ${cast(fold, dark ? 0.6 : 0.34, 0)}${sheet(fold, paper.fold)}
      ${cast(flap, dark ? 0.7 : 0.42, 7)}${sheet(flap, paper.flap)}
      <path d="${line}" fill="none" stroke="url(#foil)" stroke-width="2.6"/>
      <path fill="url(#grain)" opacity="${paper.grain}" style="mix-blend-mode:multiply" d="M0 0H${width}V${height}H0Z"/>`,
      `${soft("soft", 9)}
      <pattern id="grain" width="300" height="300" patternUnits="userSpaceOnUse"><image width="300" height="300" xlink:href="data:image/png;base64,${grain.toString("base64")}"/></pattern>
      <linearGradient id="light" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="${dark ? 0.1 : 0.35}"/><stop offset="1" stop-color="#6b4a22" stop-opacity="${dark ? 0.16 : 0.1}"/></linearGradient>
      <linearGradient id="sides"><stop stop-color="#5a3c18" stop-opacity=".13"/><stop offset=".5" stop-color="#5a3c18" stop-opacity="0"/><stop offset="1" stop-color="#5a3c18" stop-opacity=".16"/></linearGradient>
      <linearGradient id="foil" y2=".5"><stop stop-color="#b98a4c"/><stop offset=".22" stop-color="#f6e2b4"/><stop offset=".45" stop-color="#c0925a"/><stop offset=".68" stop-color="#f2d9a4"/><stop offset="1" stop-color="#a87a40"/></linearGradient>`,
    ),
  )
    .png()
    .toBuffer();
}

// The seal as it lies on the envelope, with its letters raised from the wax.
async function seal(size: number) {
  const initials = sealInitials();
  const letters = initials && (await raisedInitials(initials[0], initials[1]));
  const whole = await sharp(image("wax-" + i.theme))
    .composite(letters ? [{ input: Buffer.from(letters) }] : [])
    .png()
    .toBuffer();
  return sharp(whole).resize(size, size).png().toBuffer();
}

// A letter of Bodoni is about half as wide as it is tall. Long names stand one
// above the other, so that they can still be read in a chat.
const long = (i.bride.name.en + i.groom.name.en).length > 20;
const fit = (text: string, largest: number) =>
  Math.min(largest, 640 / (text.length * 0.49));
function Names() {
  const [first, second] = [i.bride.name.en, i.groom.name.en];
  const size = long
    ? Math.min(fit(first + "  ", 57), fit(second + "   ", 57))
    : fit(`${first} & ${second}`, 88);
  return (
    <div
      style={{
        position: "absolute",
        top: long ? 422 : 434,
        width: "100%",
        display: "flex",
        flexDirection: long ? "column" : "row",
        alignItems: long ? "center" : "baseline",
        justifyContent: "center",
        fontFamily: "Names, Accents",
        fontSize: size,
        lineHeight: long ? 1.12 : 1,
        color: paper.pen,
      }}
    >
      <span>{first}</span>
      <div style={{ display: "flex", alignItems: "baseline" }}>
        <span
          style={{
            margin: `0 ${size * 0.24}px`,
            fontFamily: "And",
            lineHeight: 1,
            color: paper.gold,
          }}
        >
          &amp;
        </span>
        <span>{second}</span>
      </div>
    </div>
  );
}

export async function envelopePicture() {
  const size = 246,
    left = (width - size) / 2,
    top = 169;
  const shadow = drawing(
    `<circle cx="${width / 2 + 6}" cy="${top + size / 2 + 14}" r="110" fill="#1a0f06" opacity=".62" filter="url(#soft)"/>`,
    soft("soft", 14),
  );
  const text = await lettering(
    <div style={{ display: "flex", width: "100%", height: "100%" }}>
      <Names />
      <div
        style={{
          position: "absolute",
          bottom: long ? 19 : 30,
          width: "100%",
          display: "flex",
          justifyContent: "center",
          fontFamily: "Date",
          fontSize: 27,
          letterSpacing: 5,
          color: paper.gold,
        }}
      >
        {format(i.wedding, i.zone, "en").toUpperCase()}
      </div>
    </div>,
  );
  return sharp(await envelope())
    .composite([
      { input: shadow },
      { input: await seal(size), left, top },
      { input: text },
    ])
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

// In a tab the raised letters would be lost, so they are plain and bright. A
// phone's home screen has no transparency, and gets the seal on the paper.
export async function sealIcon(size: number, onPaper = false) {
  const large = { width: 512, height: 512 };
  const initials = sealInitials();
  const letters = initials
    ? await lettering(
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 20px 8px 0",
            fontFamily: "Initials",
            // M and W are the widest.
            fontSize: /[MW]/.test(initials) ? 226 : 268,
            letterSpacing: -26,
            color: paper.letters,
            textShadow: "0 5px 8px rgba(20, 0, 0, 0.55)",
          }}
        >
          {initials}
        </div>,
        large,
      )
    : drawing(
        `<path d="${heart(256, 264, 104)}" fill="${paper.letters}"/>`,
        "",
        large,
      );
  const wax = await sharp(image("wax-" + i.theme))
    .trim({ threshold: 1 })
    .resize({ ...large, fit: "contain", background: "#0000" })
    .png()
    .toBuffer();
  const whole = await sharp(wax)
    .composite([{ input: letters }])
    .png()
    .toBuffer();
  if (!onPaper) return sharp(whole).resize(size, size).png().toBuffer();
  const inner = Math.round(size * 0.82);
  return sharp({
    create: { width: size, height: size, channels: 3, background: "#faf5ed" },
  })
    .composite([{ input: await sharp(whole).resize(inner, inner).toBuffer() }])
    .png()
    .toBuffer();
}
