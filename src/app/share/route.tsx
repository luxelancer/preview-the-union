import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { invitation as i } from "@/config/demo";
import { format } from "@/lib/dates";
import { themes } from "@/config/themes";
import sharp from "sharp";
export async function GET() {
  const [photo, font] = await Promise.all([
    i.hero &&
      sharp(join(process.cwd(), "public", i.hero.src))
        .resize(1200, 630)
        .jpeg()
        .toBuffer(),
    readFile(
      join(
        process.cwd(),
        "node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff",
      ),
    ),
  ]);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        // Without a photograph the names lie on the theme's deep tone.
        ...(photo
          ? {
              backgroundImage:
                "url(data:image/jpeg;base64," + photo.toString("base64") + ")",
            }
          : { backgroundColor: themes[i.theme].swatch[0] }),
        color: "#fffaf3",
        flexDirection: "column",
        justifyContent: "center",
        paddingLeft: 75,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: Math.min(
            86,
            650 / Math.max(i.bride.name.en.length, i.groom.name.en.length),
          ),
          lineHeight: 1.05,
        }}
      >
        <span>{i.bride.name.en.toUpperCase()}</span>
        <span>&amp;</span>
        <span>{i.groom.name.en.toUpperCase()}</span>
      </div>
      <span style={{ marginTop: 34, fontSize: 24, letterSpacing: 4 }}>
        {format(i.wedding, i.zone, "en").toUpperCase()}
      </span>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Cormorant", data: font, style: "normal", weight: 400 }],
    },
  );
}
