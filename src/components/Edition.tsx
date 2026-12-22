import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { Picture, Icon, Sprig } from "./shared";

export type Design = "letter" | "sunset" | "postcard";
export function Edition({
  design,
  l,
  guest,
  today,
}: {
  design: Design;
  l: Language;
  guest: string;
  today: boolean;
}) {
  const { bride, groom, venue, wedding, zone } = i;
  const en = l === "en";
  const date = format(wedding, zone, l),
    hour = time(wedding, zone, l);
  const place = (
    <>
      {venue.name[l]}, {venue.city[l]}
    </>
  );
  const actions = (
    <div className="edition-links">
      <a href="#wedding">
        {en ? "Wedding details" : "వివాహ వివరాలు"} <Icon name="down" />
      </a>
      {i.show.rsvp && i.rsvp && (
        <a href="#rsvp">
          {en ? "RSVP" : "మీ రాక"} <Icon name="arrow" />
        </a>
      )}
    </div>
  );
  const info = (
    <div className="when">
      <time dateTime={wedding}>
        {date} <span>·</span> {hour}
      </time>
      {venue.map ? (
        <a href={venue.map} target="_blank" rel="noreferrer">
          <Icon name="pin" />
          {place}
        </a>
      ) : (
        <p>{place}</p>
      )}
    </div>
  );
  if (design === "letter")
    return (
      <section id="home" className="edition paper">
        <div className="arch">
          <Picture
            l={l}
            photo={bride.photo}
            sizes="(max-width:680px) 38vw,25vw"
            hero
          />
        </div>
        <div className="vows">
          {guest ? (
            <p className="salute">
              {en ? "Dear " + guest + "," : "ప్రియమైన " + guest + " గారికి,"}
            </p>
          ) : (
            <Sprig />
          )}
          <p className="label">
            {en ? "Together with our families" : "మా కుటుంబాలతో కలిసి"}
          </p>
          <h1>
            {bride.name[l]} <i>&amp;</i> {groom.name[l]}
          </h1>
          <p className="request">
            {en
              ? "We invite you to our wedding. Come share our joy and bless our new beginning."
              : "మా వివాహానికి విచ్చేసి మా కొత్త జీవితాన్ని ఆశీర్వదించండి."}
          </p>
          {info}
          {today ? (
            <div className="day-note">
              <strong>{en ? "Today’s wedding" : "నేడే మా వివాహం"}</strong> ·{" "}
              {venue.space?.[l]}
              {i.arrival && (
                <p>
                  {en ? "Please be seated by " : "కూర్చోవలసిన సమయం "}
                  {time(i.arrival, zone, l)}
                </p>
              )}
              {venue.map && (
                <a
                  className="btn"
                  href={venue.map}
                  target="_blank"
                  rel="noreferrer"
                >
                  {en ? "Get directions" : "దారి చూడండి"}
                </a>
              )}
            </div>
          ) : (
            <>
              <a className="read-letter btn" href="#invitation">
                <Icon name="envelope" />
                {en ? "Read our letter" : "మా ఆహ్వానం చదవండి"}
              </a>
              {actions}
            </>
          )}
        </div>
        <div className="arch">
          <Picture
            l={l}
            photo={groom.photo}
            sizes="(max-width:680px) 38vw,25vw"
            hero
          />
        </div>
      </section>
    );
  if (design === "sunset")
    return (
      <section id="home" className="edition">
        <Picture l={l} photo={i.closing.photo} sizes="100vw" hero />
        <div className="vows">
          <p className="label">
            {en ? "An invitation to our wedding" : "మా వివాహ ఆహ్వానం"}
          </p>
          <h1>
            {bride.name[l]} <i>&amp;</i> {groom.name[l]}
          </h1>
          <p className="request">
            {en ? "We’d love to see you there." : "మా పెళ్లికి మీరు తప్పక రావాలి."}
          </p>
          {info}
          {actions}
        </div>
      </section>
    );
  return (
    <section id="home" className="edition">
      <div className="keepsakes">
        <div className="print">
          <Picture
            photo={i.story?.photo ?? i.hero}
            l={l}
            sizes="(max-width:680px) 78vw,42vw"
            hero
          />
        </div>
        <div className="snapshot">
          <Picture
            photo={i.gallery?.[2] ?? i.closing.photo}
            l={l}
            sizes="22vw"
            hero
          />
        </div>
        <div className="postmark" aria-hidden="true">
          <span>{venue.city[l]}</span>
          <i>♡</i>
          <span>
            {format(wedding, zone, l, { month: "short", year: "numeric" })}
          </span>
        </div>
      </div>
      <div className="vows">
        <p className="label">
          {en ? "A wedding invitation from" : "మా పెళ్లి పిలుపు"}
        </p>
        <h1>
          {bride.name[l]} <i>&amp;</i> {groom.name[l]}
        </h1>
        <p className="request">
          {en
            ? "We’re getting married! Please come with your family and spend the morning with us."
            : "మా పెళ్లికి మీరు సకుటుంబంగా వచ్చి మా ఆనందాన్ని పంచుకోండి."}
        </p>
        {info}
        {actions}
      </div>
    </section>
  );
}
