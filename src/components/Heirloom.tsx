import { useEffect, useState } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { Picture, Icon } from "./shared";
import { Voice } from "./Guest";

const key = "union-plan-" + i.id;
export function usePlan(enabled: boolean) {
  const [returning, seen] = useState(false);
  const [saved, set] = useState<string[]>([]);
  const [temporary, warn] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const task = setTimeout(() => {
      try {
        const plan = localStorage.getItem(key);
        if (plan !== null) {
          seen(true);
          const list = JSON.parse(plan);
          if (Array.isArray(list))
            set(
              i.events
                .filter((e) => e.enabled !== false && list.includes(e.start))
                .map((e) => e.start),
            );
        } else localStorage.setItem(key, "[]");
      } catch {
        warn(true);
      }
    }, 0);
    return () => clearTimeout(task);
  }, [enabled]);
  function toggle(start: string) {
    const next = saved.includes(start)
      ? saved.filter((v) => v !== start)
      : [...saved, start];
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  return { saved, returning, toggle, temporary };
}

type Props = { guest: string; l: Language };
export function Crest() {
  return (
    <span className="wax" aria-hidden="true">
      {i.bride.name.en.startsWith("A") && i.groom.name.en.startsWith("R") ? (
        <span className="cypher" />
      ) : (
        i.bride.name.en[0] + i.groom.name.en[0]
      )}
    </span>
  );
}
export function Frontispiece({
  guest,
  l,
  today,
  returning,
  saved,
}: { today: boolean; returning: boolean; saved: string[] } & Props) {
  const en = l === "en",
    { bride, groom, wedding, zone, venue } = i;
  const quick = returning || today;
  const schedule = i.show.events && i.events.some((e) => e.enabled !== false);
  return (
    <section id="home" className="frontispiece">
      <div className="exposure">
        <Picture
          l={l}
          photo={i.hero}
          hero
          sizes="(max-width: 759px) 132vh, 100vw"
        />
      </div>
      <div className="stationery">
        <div className="titleplate">
          <p className="label">{en ? "The wedding of" : "వివాహ మహోత్సవం"}</p>
          <h1>
            {bride.name[l]} <em>&amp;</em> {groom.name[l]}
          </h1>
        </div>
        <div className="vellum">
          <a className="read-letter" href="#invitation">
            <Crest />
            <span className="salute">
              {guest
                ? en
                  ? "Dear " + guest + ","
                  : "ప్రియమైన " + guest + " గారికి,"
                : en
                  ? "With love, we invite you"
                  : "మా పెళ్లికి మీరు రావాలి"}
            </span>
            <span className="label">
              {en ? "Open our letter" : "మా లేఖ చదవండి"} <Icon name="down" />
            </span>
          </a>
          <div className="dateline">
            <a href="#wedding">
              <time dateTime={wedding}>
                {format(wedding, zone, l)} <b>·</b> {time(wedding, zone, l)}
              </time>
            </a>
            <p>
              {venue.name[l]}, {venue.city[l]}
            </p>
            {today && i.arrival && (
              <p className="day-note">
                {en ? "Please be seated by " : "ఆసీనులు కావలసిన సమయం "}
                {time(i.arrival, zone, l)}
              </p>
            )}
          </div>
          {quick && (
            <nav className="quick">
              {venue.map && (
                <a target="_blank" rel="noreferrer" href={venue.map}>
                  <Icon name="pin" />
                  {en ? "Directions" : "దారి చూడండి"}
                </a>
              )}
              {schedule && (
                <a href={saved.length ? "#plan" : "#events"}>
                  {saved.length
                    ? en
                      ? "My plans"
                      : "నా వేడుకలు"
                    : en
                      ? "Schedule"
                      : "వేడుకలు"}
                </a>
              )}
              {i.show.rsvp && i.rsvp && (
                <a href="#rsvp">{en ? "RSVP" : "మీ రాక"}</a>
              )}
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}

export function Letter({ l, guest }: Props) {
  const en = l === "en";
  return (
    <article className="personal">
      <h2>
        {guest
          ? en
            ? "Dear " + guest + ","
            : "ప్రియమైన " + guest + " గారికి,"
          : en
            ? "To our favourite people,"
            : "మా ఆత్మీయులకు,"}
      </h2>
      {i.letter?.map((line, k) => (
        <p key={k}>{line[l]}</p>
      ))}
      <p className="autograph">
        {i.bride.name[l]} &amp; {i.groom.name[l]}
      </p>
      <Voice l={l} />
    </article>
  );
}
