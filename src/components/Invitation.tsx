"use client";
import { useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { invitation as i } from "@/config/demo";
import type { Language, Photo, Theme } from "@/config/types";
import { changeTheme } from "@/lib/theme";
import { format, time } from "@/lib/dates";
import { Picture, Icon, WhatsAppMark } from "./shared";
import { Controls } from "./Controls";
import { Opening } from "./Opening";
import { Wedding } from "./Wedding";
import { Reply } from "./Reply";
import { useGuest, Families, Travel } from "./Guest";
import { useShortAddress } from "./address";
import { useLayoutAhead } from "./ahead";
import { SaveAll } from "./Calendar";
import { Gallery } from "./Gallery";
import { FittedName, WholeWords } from "./FittedName";
import { fitNames, widestWord } from "@/lib/names";
import { whatsappEnquiry } from "@/lib/whatsapp";
import { Arrow } from "./Arrow";
import { VenueMap } from "./VenueMap";
import { ClosingStamp, useInvitationMotion } from "./InvitationMotion";

function FamilyPair({ l }: { l: Language }) {
  const en = l === "en";
  const fit = fitNames([i.bride.name[l], i.groom.name[l]], {
    room: 6.6,
    height: 9,
  });
  const people = [i.bride, i.groom].map((person, n) => {
    const lines = person.parents[l].split("\n");
    const relation =
      lines.length > 1 ? (en ? lines.shift() : lines.pop()) : null;
    const names = lines
      .join("\n")
      .replace(en ? " & " : ", ", en ? "\n& " : ",\n");
    return (
      <div key={person.name.en}>
        <h3>
          <FittedName lines={fit.lines[n]} wide={fit.wide} />
        </h3>
        <p>
          {en && relation && <em>{relation}</em>}
          {names}
          {!en && relation && <em>{relation}</em>}
        </p>
      </div>
    );
  });
  return (
    <div className="jasmine-pair">
      {people[0]}
      <svg
        className="gold-knot"
        aria-hidden="true"
        viewBox="0 0 240 150"
        fill="none"
      >
        <defs>
          <linearGradient id="knot-gold" x2="1" y2=".55">
            <stop style={{ stopColor: "var(--knot-dark)" }} />
            <stop offset=".46" style={{ stopColor: "var(--knot-light)" }} />
            <stop offset="1" style={{ stopColor: "var(--knot-dark)" }} />
          </linearGradient>
        </defs>
        <g stroke="url(#knot-gold)" strokeWidth="1.3" strokeLinecap="round">
          <path d="M10 90C-8 71 17 42 55 55S110 70 143 35C173 2 126 0 115 34C106 62 147 77 132 100C115 127 75 102 104 70C118 55 142 56 141 79C139 117 102 156 60 138" />
          <path d="M108 137C140 113 143 64 185 48C224 33 246 65 225 75" />
          <path
            fill="url(#knot-gold)"
            stroke="none"
            d="M126 16C86 52 153 74 127 105C148 85 97 52 126 16M110 64C70 97 108 125 128 104C107 121 83 98 110 64M118 129Q139 109 141 79Q135 108 118 129"
          />
        </g>
      </svg>
      {people[1]}
    </div>
  );
}

export function Invitation({
  initial,
  look,
  hero,
  shapes,
  cover,
  scenery = i.venue.photo,
}: {
  initial: Language;
  look: Theme;
  hero?: Photo;
  // The album photographs, width against height.
  shapes?: number[];
  cover: boolean;
  // The venue's photograph. Null shows the map that stands in for it.
  scenery?: Photo | null;
}) {
  const guest = useGuest();
  useShortAddress();
  useInvitationMotion();
  const [l, setLanguage] = useState(initial),
    [theme, setTheme] = useState(look);
  const page = useRef<HTMLDivElement>(null);
  // Hidden until the envelope opens. See ahead.ts.
  const ahead = cover ? "ahead behind" : "ahead";
  useLayoutAhead(page, l, theme, guest);
  const en = l === "en",
    t = (english: string, telugu: string) => (en ? english : telugu);
  const { bride, groom, story, venue, closing, show } = i;
  // Where the photograph fills a tall screen, its sides are trimmed.
  const storySizes =
    "(max-width:680px) and (orientation:portrait) 162vw,(max-width:680px) 100vw,(orientation:landscape) max(150vh, 56vw),130vw";
  const events = i.events.filter((e) => e.enabled !== false);
  const couple = i.first.coupleTitle[l].replaceAll("*", ""),
    ourStory = t("Our story", "మా కథ"),
    celebrations = t("Wedding celebrations", "పెళ్లి వేడుకలు"),
    wedding = t("The wedding Muhurtham", "వివాహ సుముహూర్తం"),
    place = t("The venue", "వివాహ వేదిక");
  const menu: [string, string][] = [
    ["home", t("Home", "ముఖపుట")],
    ["invitation", t("The invitation", "ఆహ్వానం")],
  ];
  if (show.couple) menu.push(["couple", couple]);
  if (show.story && story) menu.push(["story", ourStory]);
  if (show.events && events.length) menu.push(["events", celebrations]);
  menu.push(["wedding", wedding], ["venue", place]);
  if (show.gallery && i.gallery?.length)
    menu.push(["gallery", t("Photo album", "చిత్రాలు")]);
  if (show.reply && i.reply)
    menu.push(["reply", t("Confirm your presence", "మీ రాక")]);
  const portraits = (
    <>
      {show.couple && (
        <section id="couple">
          <h2>
            {i.first.coupleTitle[l]
              .split("*")
              .map((part, j) => (j % 2 ? <em key={j}>{part}</em> : part))}
          </h2>
          {[bride, groom].map((person, j) => (
            <figure key={j}>
              <div className="portrait">
                <Picture
                  photo={person.photo}
                  l={l}
                  sizes="(max-width:900px) 50vw, 26vw"
                />
              </div>
              <figcaption>
                <p className="label">
                  {j ? t("The groom", "వరుడు") : t("The bride", "వధువు")}
                </p>
                <h3>
                  <WholeWords
                    text={person.name[l]}
                    word={widestWord([bride.name[l], groom.name[l]])}
                  />
                </h3>
                <p>{person.bio[l]}</p>
              </figcaption>
            </figure>
          ))}
        </section>
      )}
      {show.story && story && (
        <section id="story" className="split paper">
          <div className="story-photo">
            <Picture l={l} photo={story.photo} sizes={storySizes} />
          </div>
          <article>
            <h2 className="label">{ourStory}</h2>
            <div className="words">
              <h3>{i.first.storyTitle[l]}</h3>
              <p>{i.first.storyIntro[l]}</p>
              {story.milestones?.length ? (
                <details
                  className="story-letter"
                  onToggle={({ currentTarget }) => {
                    if (currentTarget.open) {
                      currentTarget
                        .querySelector(".letter-copy")
                        ?.scrollTo(0, 0);
                      currentTarget
                        .querySelector("button")
                        ?.focus({ preventScroll: true });
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && event.currentTarget.open) {
                      event.currentTarget.open = false;
                      event.currentTarget
                        .querySelector("summary")
                        ?.focus({ preventScroll: true });
                    }
                  }}
                >
                  <summary className="btn">
                    <Icon name="envelope" />
                    {t("Read our story", "మా కథ చదవండి")}
                  </summary>
                  <div className="story-envelope">
                    <div className="story-sheet">
                      <button
                        type="button"
                        aria-label={t("Close our story", "మా కథ మూసివేయండి")}
                        onClick={(event) => {
                          const details =
                            event.currentTarget.closest("details");
                          if (!details) return;
                          details.open = false;
                          details
                            .querySelector("summary")
                            ?.focus({ preventScroll: true });
                        }}
                      >
                        <Icon name="close" />
                      </button>
                      <div
                        className="letter-copy"
                        tabIndex={0}
                        role="region"
                        aria-label={ourStory}
                      >
                        <h4 className="label">{ourStory}</h4>
                        {story.milestones.map((m, j) => (
                          <p key={j}>{m[l]}</p>
                        ))}
                        <div className="story-signature">
                          {bride.name[l]} &amp; {groom.name[l]}
                        </div>
                      </div>
                    </div>
                  </div>
                </details>
              ) : null}
            </div>
          </article>
        </section>
      )}
    </>
  );
  const mapLink = (className: string) => (
    <a className={className} target="_blank" rel="noreferrer" href={venue.map}>
      <Icon name="pin" />
      {t("Open in Maps", "మ్యాప్స్‌లో చూడండి")}
      <Arrow to="out" />
    </a>
  );
  const sharedVenue =
    venue.map && events.every((e) => e.venue.map === venue.map);
  const itinerary = show.events && events.length > 0 && (
    <section id="events">
      <h2 className="label">{celebrations}</h2>
      {sharedVenue && <p className="celebration-venue">{venue.name[l]}</p>}
      <div
        className="celebrations"
        style={{ "--n": events.length } as CSSProperties}
      >
        <ol>
          {events.map((e, j) => (
            <li key={j} id={"event-" + j}>
              {e.photo && (
                <div className="event-image">
                  <Picture
                    photo={e.photo}
                    l={l}
                    sizes="(max-width:680px) 42vw,24vw"
                  />
                </div>
              )}
              <div className="event-text">
                <h3>
                  <WholeWords
                    text={e.title[l]}
                    word={widestWord(events.map(({ title }) => title[l]))}
                  />
                </h3>
                <time dateTime={e.start}>
                  {format(e.start, i.zone, l, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  <br />
                  {time(e.start, i.zone, l)}
                </time>
                {e.note && <p>{e.note[l]}</p>}
                {!sharedVenue && e.venue.map ? (
                  <a
                    href={e.venue.map}
                    className="event-link"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {e.venue.name[l]}
                    <Arrow to="out" />
                  </a>
                ) : (
                  <p className="event-space">{e.venue.name[l]}</p>
                )}
                {(!sharedVenue || e.venue.address[l] !== venue.address[l]) && (
                  <p className="address">{e.venue.address[l]}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="celebration-actions">
        {sharedVenue && mapLink("celebration-map btn")}
        <SaveAll l={l} />
      </div>
    </section>
  );
  const ceremony = <Wedding l={l} title={wedding} />;
  const locationSection = (
    <section id="venue" className="split paper">
      {scenery ? (
        <div className="scene">
          <div className="strip">
            <Picture
              photo={scenery}
              l={l}
              sizes="(max-width:680px) 100vw,50vw"
            />
          </div>
        </div>
      ) : (
        <div className="scene mapped">
          <VenueMap />
        </div>
      )}
      <article>
        <h2 className="label">{place}</h2>
        <div className="words">
          <h3>{venue.name[l]}</h3>
          <div className="whereabouts">
            <p>{venue.address[l]}</p>
            {venue.map && mapLink("btn")}
          </div>
          <Travel l={l} />
          <Families l={l} />
        </div>
      </article>
    </section>
  );
  // Only the demo asks for new customers.
  const enquiry =
    i.mode === "demo" && closing.enquiry
      ? whatsappEnquiry(closing.enquiry, l)
      : undefined;
  const sample = i.mode === "demo" && show.sampleLabel && (
    <span className="label">{t("Sample invitation", "నమూనా ఆహ్వానం")}</span>
  );
  function switchLanguage() {
    const next = en ? "te" : "en";
    const section = Array.from(
      document.querySelectorAll("main section,footer"),
    ).find((s) => s.getBoundingClientRect().bottom > 90);
    const top = section?.getBoundingClientRect().top ?? 0;
    document.documentElement.lang = next;
    document.title = i.seo.title[next];
    flushSync(() => setLanguage(next));
    if (section)
      window.scrollBy({
        top: section.getBoundingClientRect().top - top,
        behavior: "instant",
      });
    const url = new URL(location.href);
    url.searchParams.set("lang", next);
    history.replaceState(null, "", url);
    document.cookie =
      "union-lang=" + next + "; Max-Age=31536000; Path=/; SameSite=Lax";
  }
  function switchTheme(next: Theme) {
    changeTheme(next, () => setTheme(next));
    const url = new URL(location.href);
    url.searchParams.set("theme", next);
    history.replaceState(null, "", url);
    document.cookie =
      "union-theme=" + next + "; Max-Age=31536000; Path=/; SameSite=Lax";
  }
  return (
    <div className="first-edition" ref={page}>
      <Controls
        l={l}
        switchLanguage={switchLanguage}
        theme={theme}
        switchTheme={switchTheme}
        menu={menu}
        enquiry={enquiry}
      />
      <main>
        <Opening l={l} photo={hero} cover={cover} guest={guest} theme={theme} />
        <div className={ahead}>
          <section className="paper" id="invitation">
            <div className="fold">
              <div className="salutation">
                <h2>{i.blessing[l]}</h2>
                {guest && (
                  <p className="recipient">
                    {en ? "Dear " + guest + "," : "ప్రియమైన " + guest + " గారికి,"}
                  </p>
                )}
                <p className="label original-welcome">{i.first.welcome[l]}</p>
              </div>
              <FamilyPair l={l} />
            </div>
          </section>
        </div>
        <div className={ahead}>
          {portraits}
          {itinerary}
        </div>
        <div className={ahead}>
          {ceremony}
          {locationSection}
          {show.gallery && !!i.gallery?.length && (
            <Gallery photos={i.gallery} shapes={shapes} l={l} />
          )}
          {show.reply && i.reply && (
            <Reply l={l} options={i.reply} demo={i.mode === "demo"} />
          )}
        </div>
      </main>
      <div className={ahead}>
        <footer id="keepsake">
          <div className="farewell">
            <Picture l={l} photo={closing.photo} sizes="100vw" />
            <div>
              <ClosingStamp l={l} />
              <h2>{i.first.closing[l]}</h2>
              <p className="label">
                {bride.name[l]} &amp; {groom.name[l]}
              </p>
              <p>{format(i.wedding, i.zone, l)}</p>
              {closing.contact && (
                <a href={closing.contact.href}>{closing.contact.label[l]}</a>
              )}
            </div>
          </div>
          {enquiry && (
            <div className="yours">
              {sample}
              <h2>
                {t(
                  "Would you like an invitation like this?",
                  "మీ పెళ్లికి కూడా ఇలాంటి ఆహ్వానం కావాలా?",
                )}
              </h2>
              <a
                className="btn"
                href={enquiry}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppMark />
                {t("Get yours on WhatsApp", "వాట్సాప్‌లో అడగండి")}
              </a>
            </div>
          )}
          <div className="colophon">
            {!enquiry && sample}
            {closing.credit && (
              <a href={closing.credit} target="_blank" rel="noreferrer">
                {t("Crafted by Luxelancer", "లక్సెలాన్సర్ రూపొందించినది")}
              </a>
            )}
            <a href="#home">
              {t("Back to top", "పైకి")}
              <Arrow to="up" />
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
