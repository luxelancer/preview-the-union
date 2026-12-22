import { useEffect, useRef, useState } from "react";
import type { Language } from "@/config/types";
import { invitation as i } from "@/config/demo";
import { Icon } from "./shared";

function Music({ src, l }: { src: string; l: Language }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [error, setError] = useState(false);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  async function toggle() {
    const player = audio.current!;
    cancelAnimationFrame(frame.current);
    const start = player.paused;
    setError(false);
    if (start) {
      try {
        player.volume = 0;
        await player.play();
      } catch {
        setError(true);
        return;
      }
    }
    const then = performance.now();
    const fade = () => {
      const v = Math.min(1, (performance.now() - then) / 400);
      player.volume = 0.62 * (start ? v : 1 - v);
      if (v < 1) frame.current = requestAnimationFrame(fade);
      else if (!start) player.pause();
    };
    fade();
  }
  return (
    <>
      <audio
        ref={audio}
        loop
        preload="none"
        src={src}
        onPlaying={() => {
          document.querySelector<HTMLAudioElement>("#voice")?.pause();
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          setError(true);
          setPlaying(false);
        }}
      />
      <button
        className="music"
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
        <Icon name={playing ? "pause" : "music"} />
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
export function Controls({
  l,
  switchLanguage,
  first,
  menu,
}: {
  l: Language;
  first: boolean;
  switchLanguage: () => void;
  menu: [string, string][];
}) {
  const nav = useRef<HTMLDialogElement>(null);
  const [raised, setRaised] = useState(false);
  const en = l === "en";
  useEffect(() => {
    const scroll = () =>
      setRaised(
        window.scrollY >
          (document.getElementById("home")?.offsetHeight ?? 600) - 72,
      );
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  const close = en ? "Close" : "మూసివేయండి";
  return (
    <>
      <header className={raised ? "raised" : ""}>
        {!first && (
          <a
            className="wordmark"
            href="#home"
            lang="en"
            title={en ? "Back to the invitation" : "ఆహ్వానానికి తిరిగి వెళ్లండి"}
          >
            <span className="initial">{i.bride.name.en[0]}</span>
            <i>&amp;</i>
            <span className="initial">{i.groom.name.en[0]}</span>
          </a>
        )}
        <div className="utilities">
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
          {i.show.music && i.music && <Music src={i.music.src} l={l} />}
          <button
            className="hamburger"
            aria-label={en ? "Open menu" : "మెనూ తెరవండి"}
            aria-haspopup="dialog"
            onClick={() => nav.current?.showModal()}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>
      <dialog
        className="drawer paper"
        ref={nav}
        aria-label={en ? "Menu" : "మెనూ"}
        onClick={(e) => {
          if (e.target === nav.current) nav.current.close();
        }}
      >
        <nav>
          <button
            className="dismiss"
            onClick={() => nav.current?.close()}
            aria-label={close}
          >
            <Icon name="close" />
          </button>
          {menu.map(([id, label]) => (
            <a key={id} href={"#" + id} onClick={() => nav.current?.close()}>
              {label}
            </a>
          ))}
        </nav>
      </dialog>
    </>
  );
}
