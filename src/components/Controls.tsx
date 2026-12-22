import { useEffect, useRef, useState } from "react";
import type { Language } from "@/config/types";
import { invitation as i } from "@/config/demo";
import { Icon } from "./shared";
import { RecordPlate } from "./RecordPlate";
import { closeMenu, openMenu } from "./reveal";
import { envelopeOpened } from "./Envelope";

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
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function fade(start: boolean, duration: number) {
    const player = audio.current!;
    const then = performance.now();
    const step = () => {
      const v = Math.min(1, (performance.now() - then) / duration);
      player.volume = 0.62 * (start ? v : 1 - v);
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
    await player.play();
    fade(true, duration);
  }
  function toggle() {
    cancelAnimationFrame(frame.current);
    setError(false);
    if (audio.current!.paused) start(400).catch(() => setError(true));
    else fade(false, 400);
  }
  useEffect(() => {
    // The song rises while the envelope opens, unless the guest has already
    // used the record. If it cannot play, the page simply opens in silence.
    const opened = () => {
      const player = audio.current!;
      if (player.paused && !player.currentTime) start(2600).catch(() => {});
    };
    window.addEventListener(envelopeOpened, opened);
    return () => window.removeEventListener(envelopeOpened, opened);
  });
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
    // The default edition leaves its header at the top of the page.
    if (first) return;
    const scroll = () =>
      setRaised(
        window.scrollY >
          (document.getElementById("home")?.offsetHeight ?? 600) - 72,
      );
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, [first]);
  const close = en ? "Close" : "మూసివేయండి";
  const dismiss = () =>
    first ? closeMenu(nav.current!) : nav.current?.close();
  const list = (
    <nav>
      <button className="dismiss" onClick={dismiss} aria-label={close}>
        <Icon name="close" />
      </button>
      {menu.map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          onClick={async (event) => {
            if (!first) return nav.current?.close();
            // Let the circle close, then follow the link.
            if (!nav.current?.open || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            const link = event.currentTarget;
            await closeMenu(nav.current);
            if (!nav.current?.open) link.click();
          }}
        >
          {label}
        </a>
      ))}
    </nav>
  );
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
          {i.show.music && i.music && (
            <Music
              src={i.music.src}
              label={first ? i.music.label : undefined}
              l={l}
            />
          )}
          <button
            className="hamburger"
            aria-label={en ? "Open menu" : "మెనూ తెరవండి"}
            aria-haspopup="dialog"
            onClick={(event) => {
              if (first) openMenu(nav.current!, event.currentTarget);
              else nav.current?.showModal();
            }}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>
      <dialog
        className={first ? "drawer" : "drawer paper"}
        ref={nav}
        aria-label={en ? "Menu" : "మెనూ"}
        onClick={(e) => {
          if (e.target === nav.current) dismiss();
        }}
        onCancel={(event) => {
          if (!first) return;
          event.preventDefault();
          dismiss();
        }}
      >
        {first ? <div className="drawer-sheet paper">{list}</div> : list}
      </dialog>
    </>
  );
}
