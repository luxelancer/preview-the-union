import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { SaveTheDate } from "./Calendar";
import { Countdown } from "./Countdown";

export function Wedding({ l, title }: { l: Language; title: string }) {
  const en = l === "en";
  const { venue, arrival, wedding, zone } = i;
  return (
    <section id="wedding">
      <div className="moment">
        <div className="announcement">
          <h2 className="label">{title}</h2>
          <time dateTime={wedding}>{format(wedding, zone, l)}</time>
          <p className="hour">
            <b>{format(wedding, zone, l, { weekday: "long" })}</b> ·{" "}
            <b>{time(wedding, zone, l)}</b> · {venue.name[l]}
          </p>
          {arrival && (
            <p className="arrival">
              {en ? "Please be seated by " : "దయచేసి "}
              <time dateTime={arrival}>{time(arrival, zone, l)}</time>
              {en ? "." : " కల్లా మీ స్థానాల్లో కూర్చోండి."}
            </p>
          )}
          <div className="actions">
            <SaveTheDate l={l} />
          </div>
        </div>
        {i.show.countdown && <Countdown l={l} />}
      </div>
    </section>
  );
}
