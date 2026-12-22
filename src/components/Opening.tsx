import { useRef, useState } from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { flushSync } from "react-dom";
import { Picture, Icon } from "./shared";
import { Envelope } from "./Envelope";

export function Opening({
  l,
  cover,
  first,
  guest,
}: {
  first: boolean;
  guest: string;
  l: Language;
  cover: boolean;
}) {
  const [closed, setClosed] = useState(cover);
  const title = useRef<HTMLHeadingElement>(null);
  const en = l === "en";
  const { bride, groom, venue } = i;
  const longest = Math.max(bride.name.en.length, groom.name.en.length);
  const date = format(i.wedding, i.zone, l);
  const hour = time(i.wedding, i.zone, l);
  const location = (
    <>
      <Icon name="pin" />
      {venue.name[l]}, {venue.city[l]}
    </>
  );
  const photo = (
    <Picture
      l={l}
      photo={i.hero}
      sizes="(max-width: 680px) 125vh, 100vw"
      hero
    />
  );
  return (
    <section
      id="home"
      className={closed ? (first ? "sealed" : "front") : "inside"}
    >
      {first ? <div className="opening-photo">{photo}</div> : photo}
      {first && closed && (
        <Envelope
          l={l}
          guest={guest}
          onOpen={() => {
            // Rest on the opening photograph, even when the address names a
            // section, as it does after using the menu and reloading.
            const { hash, pathname, search } = window.location;
            if (!hash.includes("="))
              history.replaceState(history.state, "", pathname + search);
            flushSync(() => setClosed(false));
            window.scrollTo({ top: 0, behavior: "instant" });
            title.current?.focus({ preventScroll: true });
          }}
        />
      )}
      {!first && (
        <div className="cover paper" aria-hidden={!closed} inert={!closed}>
          <div className="letter">
            <OliveBranch />
            <p className="label">{i.coverLine[l]}</p>
            <h1 style={{ fontSize: Math.min(1, 7 / longest) + "em" }}>
              <span>{bride.name[l]}</span>
              <i>&amp;</i>
              <span>{groom.name[l]}</span>
            </h1>
            <time dateTime={i.wedding}>
              {date} <b aria-hidden="true" /> {hour}
            </time>
            {venue.map ? (
              <a
                className="location"
                target="_blank"
                rel="noreferrer"
                href={venue.map}
              >
                {location}
              </a>
            ) : (
              <p className="location">{location}</p>
            )}
            <a
              className="btn"
              href="#invitation"
              onClick={(event) => {
                event.preventDefault();
                setClosed(false);
                document
                  .getElementById("home")
                  ?.scrollIntoView({ block: "start" });
                requestAnimationFrame(() =>
                  title.current?.focus({ preventScroll: true }),
                );
              }}
            >
              <Icon name="envelope" />
              {en ? "Open invitation" : "ఆహ్వాన పత్రిక తెరవండి"}
            </a>
          </div>
        </div>
      )}
      {!closed && (
        <>
          <div className="headline">
            <h1
              ref={title}
              tabIndex={-1}
              style={{ fontSize: Math.min(1, 7 / longest) + "em" }}
            >
              <span>{bride.name[l]}</span>
              <i>&amp;</i>
              <span>{groom.name[l]}</span>
            </h1>
            <p className="label">
              {first
                ? i.first.tagline[l]
                : en
                  ? "Invite you to their wedding"
                  : "మా వివాహానికి సాదర ఆహ్వానం"}
            </p>
            <time dateTime={i.wedding}>
              {date}
              {!first && " · " + hour}
            </time>
            {first ? null : venue.map ? (
              <a
                className="location"
                target="_blank"
                rel="noreferrer"
                href={venue.map}
              >
                {location}
              </a>
            ) : (
              <p className="location">{location}</p>
            )}
          </div>
          <a className="scroll" href={first ? "#invitation" : "#wedding"}>
            <span>
              <Icon name="down" />
            </span>
            {first
              ? en
                ? "Scroll"
                : "కిందికి"
              : en
                ? "Wedding details"
                : "వివాహ వివరాలు"}
          </a>
        </>
      )}
    </section>
  );
}

// A single engraved stem, printed in the invitation's accent ink.
function OliveBranch() {
  return (
    <svg
      className="branch"
      viewBox="0 0 136 66"
      width="136"
      height="66"
      fill="currentColor"
      aria-hidden="true"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      >
        <path d="M15 55Q66 49 110 12M43 49Q54 43 60 27M55 45Q75 46 84 42M81 32L89 18M36 51L30 42M72 37L69 30" />
        <path d="M53 46L38 32M83 31L105 28M47 48Q56 54 68 55" />
      </g>
      <path d="M102 19Q106 7 128 3Q120 14 102 19M86 24Q82 13 97 1Q97 14 86 24M92 30Q108 17 131 26Q111 32 92 30M77 44Q95 34 116 42Q94 50 77 44M56 36Q51 18 67 6Q67 23 56 36M45 39Q29 36 22 21Q40 24 45 39M36 49Q17 51 6 38Q25 38 36 49M58 54Q77 51 92 61Q68 63 58 54" />
      <g transform="rotate(-25 70 30)">
        <ellipse cx="70" cy="29" rx="3.8" ry="6" />
        <ellipse cx="60" cy="30" rx="3" ry="4.8" />
      </g>
      <path
        stroke="#fbf5ea"
        strokeWidth=".65"
        fill="none"
        d="M37 49L16 42M47 41L30 28M55 40L63 15M53 53L80 58M78 44L104 42M85 25L94 9M92 30L121 25M100 21L119 8"
      />
    </svg>
  );
}
