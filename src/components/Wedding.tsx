import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { Icon, Picture } from "./shared";
import { Countdown } from "./Countdown";

export function Wedding({
  l,
  title,
  first,
}: {
  first: boolean;
  l: Language;
  title: string;
}) {
  const en = l === "en";
  const { venue, arrival, wedding, zone } = i;
  return (
    <section id="wedding">
      {!first && i.ritual && (
        <figure className="ritual">
          <Picture
            l={l}
            photo={i.ritual}
            sizes="(max-width:680px) 100vw,44vw"
          />
          <figcaption>{en ? "Talambralu" : "తలంబ్రాలు"}</figcaption>
        </figure>
      )}
      <div className="moment">
        <h2 className="label">{title}</h2>
        <time dateTime={wedding}>
          {format(wedding, zone, l)}
          {!first && (
            <span>
              {format(wedding, zone, l, { weekday: "long" })} ·{" "}
              {time(wedding, zone, l)}
            </span>
          )}
        </time>
        <p>
          {first
            ? format(wedding, zone, l, { weekday: "long" }) +
              " · " +
              time(wedding, zone, l) +
              " · "
            : venue.space && venue.space[l] + ", "}
          {venue.name[l]}
        </p>
        {!first && arrival && (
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
          {!first && venue.map && (
            <a
              className="btn directions"
              target="_blank"
              href={venue.map}
              rel="noreferrer"
            >
              <Icon name="pin" />
              {en ? "Get directions" : "దారి చూడండి"}
            </a>
          )}
        </div>
        {i.show.countdown && <Countdown l={l} letterpress={first} />}
      </div>
    </section>
  );
}
