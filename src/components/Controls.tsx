import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Language, Theme } from "@/config/types";
import { invitation as i } from "@/config/demo";
import { Icon } from "./shared";
import { RecordPlate } from "./RecordPlate";
import { ThemePicker } from "./ThemePicker";
import { crossing, heart, mark } from "@/lib/heart";
import { closeMenu, nameAt, openMenu, turned } from "./reveal";
import { envelopeOpened } from "./Envelope";
import { allowThud } from "@/lib/thud";

function Music({
  src,
  label,
  l,
}: {
  src: string;
  // The picture on the record. Without one, the button is a plain icon.
  label?: string;
  l: Language;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [error, setError] = useState(false);
  const frame = useRef(0);
  // The song has stopped only because the guest is elsewhere.
  const held = useRef(false);
  const returned = useRef(-Infinity);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function fade(start: boolean, duration: number) {
    cancelAnimationFrame(frame.current);
    const player = audio.current!;
    const then = performance.now(),
      from = player.volume,
      to = start ? 0.62 : 0;
    const step = () => {
      const v = Math.min(1, (performance.now() - then) / duration);
      player.volume = from + (to - from) * v;
      if (v < 1) frame.current = requestAnimationFrame(step);
      else if (!start) player.pause();
    };
    step();
  }
  // Browsers allow sound only while handling a tap, so play() comes first.
  async function start(duration: number) {
    const player = audio.current!;
    if (player.error) player.load();
    player.volume = 0;
    allowThud();
    await player.play();
    // The guest may have left while the song was loading.
    if (held.current) player.pause();
    else fade(true, duration);
  }
  function toggle() {
    // The click that brings a guest back to this window has already done it.
    if (performance.now() - returned.current < 500) return;
    held.current = false;
    setError(false);
    if (audio.current!.paused) start(400).catch(() => setError(!held.current));
    else fade(false, 400);
  }
  useEffect(() => {
    // The song rises while the envelope opens, unless the guest has already
    // used the record. If it cannot play, the page simply opens in silence.
    const opened = () => {
      const player = audio.current!;
      if (player.paused && !player.currentTime) start(3500).catch(() => {});
    };
    window.addEventListener(envelopeOpened, opened);
    return () => window.removeEventListener(envelopeOpened, opened);
  });
  useEffect(() => {
    // The song stops while the guest is in another tab, window or app, and goes
    // on from the same place when they return. A song they paused stays paused.
    const player = audio.current!;
    const leave = () => {
      // A map or other frame on this page takes the focus without leaving it.
      if (!document.hidden && document.hasFocus()) return;
      if (!player.paused) held.current = true;
      if (!held.current) return;
      // A hidden page draws nothing, so there it could not fade.
      if (document.hidden) {
        cancelAnimationFrame(frame.current);
        player.pause();
      } else fade(false, 300);
    };
    const enter = () => {
      if (!held.current || document.hidden || !document.hasFocus()) return;
      held.current = false;
      returned.current = performance.now();
      // Where the browser wants a tap first, the record waits for one.
      if (player.paused)
        start(900).catch(() => {
          returned.current = -Infinity;
        });
      else fade(true, 400);
    };
    const change = () => (document.hidden ? leave() : enter());
    document.addEventListener("visibilitychange", change);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", enter);
    return () => {
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", enter);
    };
  });
  return (
    <>
      <audio
        ref={audio}
        loop
        preload="none"
        src={src}
        onPlaying={() => {
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          if (playing) setError(true);
          setPlaying(false);
        }}
      />
      <button
        className={label ? "music vinyl" : "music"}
        data-playing={playing}
        aria-label={
          playing
            ? l === "en"
              ? "Pause music"
              : "సంగీతం ఆపండి"
            : l === "en"
              ? "Play music"
              : "సంగీతం వినండి"
        }
        onClick={toggle}
      >
        {label ? (
          <RecordPlate playing={playing} labelSrc={label} />
        ) : (
          <Icon name={playing ? "pause" : "music"} />
        )}
      </button>
      {error && (
        <span className="audio-error" role="alert">
          {l === "en"
            ? "Music unavailable. Tap to retry."
            : "సంగీతం అందుబాటులో లేదు. మళ్లీ ప్రయత్నించండి."}
        </span>
      )}
    </>
  );
}
// What the menu button may cross besides paper.
const backdrops = {
  dark: "#home",
  date: "#wedding",
  photo:
    ".story-photo, #venue .scene:not(.mapped), .portrait, .album button:not([data-quiet]), .event-image",
};
// Tells the button what is behind it, so that its lines stay clear.
function followPage(button: HTMLButtonElement) {
  let frame = 0;
  const look = () => {
    frame = 0;
    const { left, top, width, height } = button.getBoundingClientRect();
    if (!width) return;
    const x = left + width / 2,
      y = top + height / 2;
    const crosses = (parts: string) =>
      [...document.querySelectorAll(parts)].some((part) => {
        const box = part.getBoundingClientRect();
        // A photograph that is still opening shows paper around it.
        return (
          !part.getAnimations().length &&
          !part.closest(".motion-ready") &&
          !part.querySelector(
            "[data-waiting], .gold-heart:not([data-covers])",
          ) &&
          x >= box.left &&
          x <= box.right &&
          y >= box.top &&
          y <= box.bottom
        );
      });
    button.dataset.over = crosses(backdrops.photo)
      ? "photo"
      : crosses(backdrops.dark)
        ? "dark"
        : crosses(backdrops.date)
          ? "date"
          : "paper";
  };
  const queue = () => {
    frame ||= requestAnimationFrame(look);
  };
  // The page also changes under the button without a scroll, as when an answer
  // opens or the language is switched.
  const size = new ResizeObserver(queue);
  size.observe(document.body);
  size.observe(button);
  document.addEventListener("animationstart", queue);
  document.addEventListener("animationend", queue);
  document.addEventListener("viewchange", queue);
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    document.removeEventListener("animationstart", queue);
    document.removeEventListener("animationend", queue);
    document.removeEventListener("viewchange", queue);
    window.removeEventListener("scroll", queue);
    window.removeEventListener("resize", queue);
  };
}

// The section a guest is reading: the last one to have reached the middle.
function sectionInView(ids: string[]) {
  return ids.findLast((id) => {
    const box = document.getElementById(id)?.getBoundingClientRect();
    return box && box.top <= innerHeight / 2;
  });
}

// The heart on the menu button, and the cross that its two halves become.
const symbol = [heart(mark.x, mark.y, mark.size)];
const cross = crossing(1);
function Heart({ paths }: { paths: string[] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

export function Controls({
  l,
  switchLanguage,
  theme,
  switchTheme,
  menu,
  enquiry,
}: {
  l: Language;
  switchLanguage: () => void;
  theme: Theme;
  switchTheme: (theme: Theme) => void;
  menu: [string, string][];
  // Where a visitor to the demo asks for one like it.
  enquiry?: string;
}) {
  const nav = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The section in gold, and the one that was before it.
  const [[here, was], setMarked] = useState<(string | undefined)[]>([]);
  const setHere = (id?: string) => setMarked(([now]) => [id, now]);
  useEffect(() => followPage(button.current!), []);
  const en = l === "en";
  const close = en ? "Close" : "మూసివేయండి";
  const dismiss = () => closeMenu(nav.current!, button.current!);
  const list = (
    <nav>
      {menu.map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          aria-current={id === here ? "location" : undefined}
          data-turning={id === here || id === was || undefined}
          onClick={async (event) => {
            // Let the menu close, then follow the link.
            if (!nav.current?.open || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            const link = event.currentTarget;
            // The name turns to gold, and then the menu closes.
            flushSync(() => setHere(id));
            await turned();
            // The page goes there under the menu, which then opens onto it.
            document
              .getElementById(id)
              ?.scrollIntoView({ behavior: "instant", block: "start" });
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            await closeMenu(nav.current, button.current!, link);
            if (!nav.current?.open) link.click();
          }}
        >
          <span>
            <i>{label}</i>
            <i className="script" aria-hidden="true">
              {label}
            </i>
          </span>
        </a>
      ))}
    </nav>
  );
  return (
    <>
      <header>
        <div className="utilities">
          {i.show.telugu && (
            <>
              <button
                className="language"
                aria-describedby="switch-description"
                onClick={switchLanguage}
              >
                <span lang="en" aria-current={en}>
                  EN
                </span>
                <span lang="te" aria-current={!en}>
                  తె
                </span>
              </button>
              <span id="switch-description" hidden>
                {en ? "Switch to Telugu" : "ఆంగ్లంలో చూడండి"}
              </span>
            </>
          )}
          {i.show.themes && (
            <ThemePicker l={l} theme={theme} choose={switchTheme} />
          )}
          {i.show.music && i.music && (
            <Music src={i.music.src} label={i.music.label} l={l} />
          )}
          <button
            className="hamburger"
            ref={button}
            aria-label={en ? "Open menu" : "మెనూ తెరవండి"}
            aria-haspopup="dialog"
            onClick={(event) => {
              const reading = sectionInView(menu.map(([id]) => id));
              // The names are measured as the menu opens, so this comes first.
              flushSync(() => setHere(reading));
              openMenu(nav.current!, event.currentTarget);
            }}
          >
            <Heart paths={symbol} />
          </button>
        </div>
      </header>
      <dialog
        className="drawer"
        ref={nav}
        aria-label={en ? "Menu" : "మెనూ"}
        onClick={(e) => {
          if ((e.target as Element).closest("a, button")) return;
          const name = nameAt(nav.current!, e.clientX, e.clientY);
          if (name) name.click();
          else dismiss();
        }}
        onCancel={(event) => {
          event.preventDefault();
          dismiss();
        }}
      >
        <button className="dismiss" onClick={dismiss} aria-label={close}>
          <Heart paths={cross} />
        </button>
        <svg className="drawer-wave" aria-hidden="true">
          <path />
        </svg>
        <div className={"drawer-sheet paper" + (enquiry ? " asking" : "")}>
          {list}
          {enquiry && (
            <a
              className="drawer-yours"
              href={enquiry}
              target="_blank"
              rel="noreferrer"
              onClick={dismiss}
            >
              <span>
                <i>
                  {en ? "Love this invitation?" : "ఈ ఆహ్వానం నచ్చిందా?"}{" "}
                  <b>{en ? "Get yours" : "మీ కోసం అడగండి"}</b>
                </i>
              </span>
            </a>
          )}
        </div>
      </dialog>
    </>
  );
}
