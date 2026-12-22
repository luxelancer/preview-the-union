import { useState, useEffect } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { isWeddingDay } from "@/lib/dates";

export function useGuest() {
  const [guest, setGuest] = useState("");
  const [today, setToday] = useState(false);
  useEffect(() => {
    function greeting() {
      const value = new URLSearchParams(location.hash.slice(1)).get("to");
      if (value)
        setGuest(
          Array.from(value.replace(/[\u0000-\u001f\u202a-\u202e]/g, "").trim())
            .slice(0, 48)
            .join(""),
        );
    }
    const tick = () => setToday(isWeddingDay(i, Date.now()));
    const timer = setInterval(tick, 30000);
    const init = setTimeout(() => {
      greeting();
      tick();
    }, 0);
    window.addEventListener("hashchange", greeting);
    return () => {
      clearInterval(timer);
      clearTimeout(init);
      window.removeEventListener("hashchange", greeting);
    };
  }, []);
  return { guest, today };
}
export function Travel({ l, first }: { l: Language; first: boolean }) {
  // In the default edition, opening one answer closes the other.
  const name = first ? "travel" : undefined;
  const en = l === "en";
  return (
    <div className="travel">
      {i.travel && (
        <>
          <details name={name}>
            <summary>{en ? "Getting there" : "ప్రయాణ వివరాలు"}</summary>
            <div className="answer">
              <p>{i.travel.arrival[l]}</p>
            </div>
          </details>
          <details name={name}>
            <summary>
              {en
                ? "Staying in " + i.venue.city.en
                : i.venue.city.te + "\u200cలో బస"}
            </summary>
            <div className="answer">
              <p>{i.travel.stay[l]}</p>
              {i.travel.hotel && (
                <a target="_blank" rel="noreferrer" href={i.travel.hotel}>
                  {en ? "Hotel information" : "హోటల్ వివరాలు"} ↗
                </a>
              )}
            </div>
          </details>
        </>
      )}
      {i.closing.contact && (
        <a href={i.closing.contact.href}>{i.closing.contact.label[l]}</a>
      )}
    </div>
  );
}
export function Voice({ l }: { l: Language }) {
  const [error, set] = useState(false);
  if (!i.voice) return null;
  return (
    <div className="voice">
      <p>{l === "en" ? "A few words from us" : "మా మాటల్లో"}</p>
      {!error && (
        <audio
          id="voice"
          src={i.voice.src}
          controls
          preload="none"
          onPlay={() =>
            document.querySelector<HTMLAudioElement>("header audio")?.pause()
          }
          onError={() => set(true)}
        />
      )}
      <details open={error}>
        <summary>{l === "en" ? "Read our message" : "మా సందేశం చదవండి"}</summary>
        {i.voice.transcript[l]}
      </details>
    </div>
  );
}
export function Keepsake({
  l,
  guest,
  print = false,
}: {
  l: Language;
  guest: string;
  print?: boolean;
}) {
  const en = l === "en";
  const [status, set] = useState<"ready" | "busy" | "error">("ready");
  return (
    <div className="keepsake">
      <button
        disabled={status === "busy"}
        onClick={async () => {
          set("busy");
          try {
            const { download } = await import("@/lib/keepsake");
            await download(l, guest, print);
            set("ready");
          } catch {
            set("error");
          }
        }}
      >
        {status === "busy"
          ? "…"
          : en
            ? print
              ? "Save your keepsake"
              : "Save invitation"
            : print
              ? "జ్ఞాపికను భద్రపరచండి"
              : "ఆహ్వానాన్ని భద్రపరచండి"}{" "}
        ↓
      </button>
      {print && (
        <p>
          {en
            ? "5 × 7 in · Printable JPEG"
            : "5 × 7 అంగుళాలు · ముద్రణకు అనువైన చిత్రం"}
        </p>
      )}
      {status === "error" && (
        <p role="alert">
          {en ? "Download unavailable. Please try again." : "మళ్లీ ప్రయత్నించండి."}
        </p>
      )}
    </div>
  );
}
