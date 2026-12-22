import { useRef } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";

// Sent on the tap itself, so that the music may start with it.
export const envelopeOpened = "envelope-opened";

const ease = "cubic-bezier(0.32, 0.06, 0.18, 1)";
// Stretches every step of the opening. At 1 it lasts just under three seconds.
// The song in Controls.tsx rises over the same time.
const pace = 1.35;

// The photograph is a full-size layer behind the envelope. While opening, it is
// cropped and scaled into a print that rises out, then grows to fill the screen.
async function play(home: HTMLElement) {
  const find = (name: string) => home.querySelector<HTMLElement>(name)!;
  const envelope = find(".envelope"),
    print = find(".opening-photo"),
    flap = find(".flap");
  const page = home.getBoundingClientRect(),
    box = envelope.getBoundingClientRect();
  const width = box.width * 0.82,
    height = box.height * 1.2;
  const scale = Math.max(width / page.width, height / page.height);
  // Keep the faces in the crop: upper part of a tall page, right of a wide one.
  const wide = page.width > page.height;
  const spareX = page.width - width / scale,
    spareY = page.height - height / scale;
  const left = Math.min(
    spareX,
    Math.max(0, page.width * (wide ? 0.75 : 0.5) - width / scale / 2),
  );
  const top = spareY * 0.12;
  const x = box.left - page.left + (box.width - width) / 2 - left * scale;
  const y = (from: number) =>
    box.top - page.top + from * box.height - top * scale;
  const crop = (shown: number) =>
    `inset(${top}px ${spareX - left}px ${page.height - top - shown / scale}px ${left}px)`;
  const place = (from: number) =>
    `translate(${x}px, ${y(from)}px) scale(${scale})`;
  // On a short screen the print stops just inside the top edge.
  const risen = Math.max(-0.68, (page.top + 16 - box.top) / box.height);
  const run = (
    element: Element,
    frames: Keyframe[],
    duration: number,
    easing = ease,
    delay = 0,
  ) =>
    element.animate(frames, {
      duration: duration * pace,
      easing,
      delay: delay * pace,
      fill: "both",
    }).finished;

  run(find(".greeting"), [{ opacity: 1 }, { opacity: 0 }], 300);
  run(find(".open-hint"), [{ opacity: 1 }, { opacity: 0 }], 200);
  await run(
    find(".envelope .wax"),
    [
      { scale: 1, opacity: 1 },
      { scale: 0.9, opacity: 1, offset: 0.45 },
      { scale: 1.12, opacity: 0 },
    ],
    420,
    "ease-in-out",
  );
  const lift = "perspective(1100px) rotateX(";
  await run(
    flap,
    [
      { transform: lift + "0deg)", filter: "brightness(1)" },
      { transform: lift + "90deg)", filter: "brightness(0.8)" },
    ],
    260,
    "ease-in",
  );
  home.dataset.flap = "up";
  await run(
    flap,
    [
      { transform: lift + "90deg)", filter: "brightness(0.8)" },
      { transform: lift + "180deg)", filter: "brightness(0.94)" },
    ],
    300,
    "ease-out",
  );
  home.dataset.print = "out";
  await run(
    print,
    [
      { transform: place(0.06), clipPath: crop(box.height * 0.86) },
      { transform: place(risen), clipPath: crop(height) },
    ],
    820,
  );
  for (const part of envelope.querySelectorAll(":scope > :not(.wax)"))
    part.animate(
      [{ opacity: 1 }, { opacity: 0, translate: `0 ${box.height * 0.4}px` }],
      {
        duration: 520 * pace,
        easing: "ease-in",
        fill: "both",
      },
    );
  await run(
    print,
    [
      { transform: place(risen), clipPath: crop(height) },
      { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0px)" },
    ],
    1000,
    ease,
    120,
  );
}

// The couple's monogram for A and R, or their initials, pressed into the seal.
function Seal() {
  const [bride, groom] = [i.bride.name.en[0], i.groom.name.en[0]];
  return (
    <span className="wax" aria-hidden="true">
      {bride + groom === "AR" ? <span className="cypher" /> : bride + groom}
    </span>
  );
}

const sheet = {
  viewBox: "0 0 360 270",
  preserveAspectRatio: "none",
  "aria-hidden": true,
} as const;
// One panel of paper: its colour, the fall of light, then the grain.
function Paper({ d, light }: { d: string; light?: string }) {
  return (
    <>
      <path d={d} />
      {light && <path d={d} fill={`url(#${light})`} />}
      <path className="grain" d={d} fill="url(#grain)" />
    </>
  );
}

export function Envelope({
  l,
  guest,
  onOpen,
}: {
  l: Language;
  guest: string;
  onOpen: () => void;
}) {
  const busy = useRef(false);
  const { greeting, addressee, open } = i.first.envelope;
  return (
    // The rest of the page is hidden while this is sealed. Without a script the
    // button submits this form, which loads the opened invitation instead.
    <form className="envelope-scene" suppressHydrationWarning>
      <input type="hidden" name="lang" value={l} />
      <script
        dangerouslySetInnerHTML={{
          // Keeps the guest's name when tapped before the page is ready.
          __html:
            "document.currentScript.parentElement.action=location.pathname+location.hash",
        }}
      />
      <div className="greeting">
        <p className="label">{greeting[l]}</p>
        <h1>
          {i.bride.name[l]} <i>&amp;</i> {i.groom.name[l]}
        </h1>
      </div>
      <button
        name="cover"
        value="0"
        className="envelope"
        aria-describedby="open-hint"
        onClick={async (event) => {
          event.preventDefault();
          const { currentTarget } = event;
          if (busy.current) return;
          busy.current = true;
          const home = currentTarget.closest<HTMLElement>("#home")!;
          window.dispatchEvent(new Event(envelopeOpened));
          window.scrollTo({ top: 0, behavior: "instant" });
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
            // An animation that fails or stalls must not keep the page sealed.
            await Promise.race([
              play(home).catch(() => {}),
              new Promise((done) => setTimeout(done, 6000)),
            ]);
          onOpen();
          // The shade and the names arrive together, more slowly than usual.
          home.dataset.opened = "";
          setTimeout(() => delete home.dataset.opened, 5000);
          for (const animation of home.getAnimations({ subtree: true }))
            if (!(animation instanceof CSSAnimation)) animation.cancel();
          delete home.dataset.flap;
          delete home.dataset.print;
        }}
      >
        <svg className="lining" {...sheet}>
          <Paper d="M0 0H360V270H0Z" />
        </svg>
        <svg className="pocket" {...sheet}>
          <defs>
            <pattern
              id="grain"
              width="220"
              height="220"
              patternUnits="userSpaceOnUse"
            >
              <image href="/images/paper-grain.webp" width="220" height="220" />
            </pattern>
            <linearGradient id="fold-light" x2="0" y2="1">
              <stop stopColor="#fff" stopOpacity=".5" />
              <stop offset=".45" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#7a5a34" stopOpacity=".13" />
            </linearGradient>
            <linearGradient id="side-light">
              <stop stopColor="#fff" stopOpacity=".28" />
              <stop offset=".5" stopColor="#6b4c2a" stopOpacity=".12" />
              <stop offset="1" stopColor="#6b4c2a" stopOpacity=".02" />
            </linearGradient>
          </defs>
          <g className="side">
            <Paper d="M0 0 180 156V270H0Z" light="side-light" />
          </g>
          <g className="side right">
            <Paper d="M360 0 180 156V270H360Z" light="side-light" />
          </g>
          <g className="fold">
            <Paper
              d="M0 270 164 131Q180 119 196 131L360 270Z"
              light="fold-light"
            />
          </g>
        </svg>
        <svg className="flap" {...sheet} viewBox="0 0 360 162">
          <Paper d="M0 0H360L198 147Q180 162 162 147Z" light="fold-light" />
          <path className="rule" d="M20 7H340L194 139Q180 151 166 139Z" />
        </svg>
        <Seal />
        <span
          className={guest.length > 26 ? "addressee long" : "addressee"}
          key={guest}
        >
          {guest ? (l === "en" ? guest : guest + " గారికి") : addressee[l]}
        </span>
      </button>
      <p id="open-hint" className="open-hint label">
        {open[l]}
      </p>
    </form>
  );
}
