import { useState } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, googleCalendar, occasions, time } from "@/lib/dates";
import { Icon } from "./shared";

// An iPhone or iPad shows a calendar page in its own calendar, ready to add.
// Everywhere else, and inside apps that show no calendar, Google's is opened.
const usesApple = () =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) &&
  !/Instagram|FBA[NV]/.test(navigator.userAgent);
const openApple = (l: Language, all: boolean) =>
  window.open("/wedding.ics?lang=" + l + (all ? "&all=1" : ""), "_self");

export function SaveTheDate({ l }: { l: Language }) {
  return (
    <a
      className="btn"
      href={googleCalendar(occasions(i, l).at(-1)!, i.zone)}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => {
        if (!usesApple()) return;
        event.preventDefault();
        openApple(l, false);
      }}
    >
      <Icon name="calendar" />
      {l === "en" ? "Save the date" : "క్యాలెండర్‌లో చేర్చండి"}
    </a>
  );
}

// Google takes one event at a time, so the celebrations stand in a list.
export function SaveAll({ l }: { l: Language }) {
  const en = l === "en";
  const [opened, setOpened] = useState<string[]>([]);
  return (
    <>
      <button
        className="save-all btn"
        popoverTarget="calendar"
        onClick={(event) => {
          if (!usesApple()) return;
          event.preventDefault();
          openApple(l, true);
        }}
      >
        <Icon name="calendar" />
        {en ? "Save all celebrations" : "అన్ని వేడుకలను క్యాలెండర్‌లో చేర్చండి"}
      </button>
      <div
        id="calendar"
        className="calendar-panel"
        popover="auto"
        role="dialog"
        aria-labelledby="calendar-title"
      >
        <button
          className="calendar-close"
          popoverTarget="calendar"
          popoverTargetAction="hide"
          aria-label={en ? "Close" : "మూసివేయండి"}
        >
          <Icon name="close" />
        </button>
        <h3 id="calendar-title">
          {en ? "Save the celebrations" : "వేడుకలను చేర్చండి"}
        </h3>
        <ul>
          {occasions(i, l, true).map((e) => {
            const start = new Date(e.from).toISOString();
            const done = opened.includes(e.id);
            return (
              <li key={e.id}>
                <p>
                  <b>{e.name}</b>
                  <time dateTime={start}>
                    {format(start, i.zone, l, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {time(start, i.zone, l)}
                  </time>
                </p>
                <a
                  href={googleCalendar(e, i.zone)}
                  target="_blank"
                  rel="noreferrer"
                  data-opened={done || undefined}
                  aria-label={
                    en
                      ? `Add ${e.name} to your calendar`
                      : `${e.name}: క్యాలెండర్‌లో చేర్చండి`
                  }
                  onClick={() =>
                    setOpened((all) => (done ? all : [...all, e.id]))
                  }
                >
                  <Icon name={done ? "check" : "plus"} />
                  {done ? (en ? "Opened" : "తెరిచారు") : en ? "Add" : "చేర్చండి"}
                </a>
              </li>
            );
          })}
        </ul>
        <p className="calendar-note">
          {en
            ? "Each one opens in Google Calendar, filled in. Just tap Save."
            : "ప్రతి వేడుక వివరాలతో గూగుల్ క్యాలెండర్‌లో తెరుచుకుంటుంది. సేవ్ నొక్కండి."}
        </p>
      </div>
    </>
  );
}
