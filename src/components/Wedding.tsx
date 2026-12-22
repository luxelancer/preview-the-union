import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { Icon } from "./shared";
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
          <p>
            {format(wedding, zone, l, { weekday: "long" })} ·{" "}
            {time(wedding, zone, l)} · {venue.name[l]}
          </p>
          {arrival && (
            <p className="arrival">
              {en ? "Please be seated by " : "దయచేసి "}
              <time dateTime={arrival}>{time(arrival, zone, l)}</time>
              {en ? "." : " కల్లా మీ స్థానాల్లో కూర్చోండి."}
            </p>
          )}
          <div className="actions">
            <a className="btn" href={"/wedding.ics?lang=" + l} download>
              <Icon name="calendar" />
              {en ? "Save the date" : "క్యాలెండర్‌లో చేర్చండి"}
            </a>
          </div>
        </div>
        {i.show.countdown && <Countdown l={l} />}
      </div>
    </section>
  );
}
