import { useState, useEffect } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";

export function useGuest() {
  const [guest, setGuest] = useState("");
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
    const init = setTimeout(greeting, 0);
    window.addEventListener("hashchange", greeting);
    return () => {
      clearTimeout(init);
      window.removeEventListener("hashchange", greeting);
    };
  }, []);
  return guest;
}

export function Travel({ l }: { l: Language }) {
  const en = l === "en";
  return (
    <div className="travel">
      {i.travel && (
        <>
          {/* The shared name closes one answer when the other opens. */}
          <details name="travel">
            <summary>{en ? "Getting there" : "ప్రయాణ వివరాలు"}</summary>
            <div className="answer">
              <p>{i.travel.arrival[l]}</p>
            </div>
          </details>
          <details name="travel">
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
