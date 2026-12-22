import { useEffect, useState } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { remaining } from "@/lib/dates";

type Reading = ReturnType<typeof remaining> | null;
const digits = (n: number) => String(n).padStart(2, "0");

export function Countdown({
  l,
  letterpress,
}: {
  l: Language;
  letterpress: boolean;
}) {
  const [{ value, previous }, set] = useState<{
    value: Reading;
    previous: Reading;
  }>({ value: null, previous: null });
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(id);
      if (document.hidden) return;
      const now = Date.now();
      const value = remaining(i.wedding, i.zone, now);
      set((last) => ({ value, previous: last.value }));
      id = setTimeout(tick, 1000 - (now % 1000));
    };
    document.addEventListener("visibilitychange", tick);
    const initial = setTimeout(tick, 0);
    return () => {
      document.removeEventListener("visibilitychange", tick);
      clearTimeout(id);
      clearTimeout(initial);
    };
  }, []);
  const en = l === "en";
  return (
    <div className="count" role="timer">
      {typeof value === "string" ? (
        <p>
          {value === "today"
            ? en
              ? "Today is our wedding day!"
              : "నేడే మా వివాహం!"
            : en
              ? "Just married. Thank you for your blessings."
              : "మా వివాహం జరిగింది. మీ ఆశీస్సులకు ధన్యవాదాలు."}
        </p>
      ) : (
        (en
          ? ["Days", "Hours", "Minutes", "Seconds"]
          : ["రోజులు", "గంటలు", "నిమిషాలు", "క్షణాలు"]
        ).map((name, j) => {
          const current = value ? digits(value[j]) : "– –";
          const old = Array.isArray(previous) ? digits(previous[j]) : null;
          return (
            <div key={j}>
              {letterpress ? (
                <span className="press-card" data-length={current.length}>
                  {current}
                  {old && old !== current && (
                    <i className="press-turn" key={current} aria-hidden="true">
                      <i className="press-lower" data-number={old} />
                      <i className="press-front" data-number={old} />
                      <i className="press-back" data-number={current} />
                    </i>
                  )}
                </span>
              ) : (
                <span>{current}</span>
              )}
              <small className="label">{name}</small>
            </div>
          );
        })
      )}
    </div>
  );
}
