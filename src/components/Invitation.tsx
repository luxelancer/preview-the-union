"use client";
import { useState } from "react";
import { flushSync } from "react-dom";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "@/lib/dates";
import { Picture, Icon, Sprig } from "./shared";
import { Controls } from "./Controls";
import { Opening } from "./Opening";
import { Edition, type Design } from "./Edition";
import { Wedding } from "./Wedding";
import { RSVP } from "./RSVP";
import { useGuest, Travel, Voice, Keepsake } from "./Guest";
import { Frontispiece, Letter, usePlan } from "./Heirloom";
import { Gallery } from "./Gallery";
import { OrbitMonogram, useInvitationMotion } from "./InvitationMotion";

function FamilyPair({ l }: { l: Language }) {
  const en = l === "en";
  const people = [i.bride, i.groom].map((person) => {
    const lines = person.parents[l].split("\n");
    const relation =
      lines.length > 1 ? (en ? lines.shift() : lines.pop()) : null;
    const names = lines
      .join("\n")
      .replace(en ? " & " : ", ", en ? "\n& " : ",\n");
    return (
      <div key={person.name.en}>
        <h3>{person.name[l]}</h3>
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
            <stop stopColor="#8d632d" />
            <stop offset=".46" stopColor="#bd8c3d" />
            <stop offset="1" stopColor="#916122" />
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
  first,
  heirloom,
  design,
  cover,
}: {
  initial: Language;
  first: boolean;
  heirloom: boolean;
  design?: Design;
  cover: boolean;
}) {
  const { guest, today } = useGuest();
  useInvitationMotion(first);
  const plan = usePlan(heirloom);
  const [l, setLanguage] = useState(initial);
  const en = l === "en",
    t = (english: string, telugu: string) => (en ? english : telugu);
  const { bride, groom, story, venue, closing, show } = i;
  const events = i.events.filter((e) => e.enabled !== false);
  const storyExtras =
    first && show.gallery && i.gallery && i.gallery.length >= 2
      ? i.gallery.slice(0, 2).reverse()
      : [];
  const menu: [string, string][] = [
    ["home", t("Home", "ముఖపుట")],
    ["invitation", t("The invitation", "ఆహ్వానం")],
  ];
  const couple = first
      ? t("Two sides of us", "ఒకరి గురించి మరొకరం")
      : t("Meet the couple", "వధూవరులు"),
    ourStory = t("Our story", "మా కథ"),
    celebrations = t("Wedding celebrations", "పెళ్లి వేడుకలు"),
    wedding = t("The wedding Muhurtham", "వివాహ సుముహూర్తం"),
    place = t("The venue", "వివాహ వేదిక");
  menu.push(["wedding", wedding]);
  if (!heirloom) menu.push(["venue", place]);
  if (show.events && events.length) menu.push(["events", celebrations]);
  if (show.couple) menu.push(["couple", couple]);
  if (show.story && story) menu.push(["story", ourStory]);
  if (show.gallery && i.gallery?.length)
    menu.push(["gallery", t("Photo album", "చిత్రాలు")]);
  if (heirloom) menu.push(["venue", place]);
  if (show.rsvp && i.rsvp) menu.push(["rsvp", t("RSVP", "మీ రాక")]);
  if (heirloom) menu.push(["keepsake", t("Keepsake", "జ్ఞాపిక")]);
  if (first) {
    const order = [
      "home",
      "invitation",
      "couple",
      "story",
      "events",
      "wedding",
      "venue",
      "gallery",
      "rsvp",
    ];
    menu.sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  }
  const portraits = (
    <>
      {show.couple && (
        <section id="couple">
          <h2>
            {first ? (
              en ? (
                <>
                  Two sides <em>of us</em>
                </>
              ) : (
                couple
              )
            ) : (
              <>
                {t("Meet", "వధూ")}
                <br />
                {t("the Couple", "వరులు")}
              </>
            )}
          </h2>
          {[bride, groom].map((person, j) => (
            <figure key={j}>
              {(heirloom || design !== "letter") && (
                <div className="portrait">
                  <Picture
                    photo={person.photo}
                    l={l}
                    sizes={
                      first
                        ? "(max-width:900px) 45vw, 26vw"
                        : "(max-width:680px) 70vw,32vw"
                    }
                  />
                </div>
              )}
              <figcaption>
                {first && (
                  <p className="label">
                    {j ? t("The groom", "వరుడు") : t("The bride", "వధువు")}
                  </p>
                )}
                <h3>{person.name[l]}</h3>
                <p>{person.bio[l]}</p>
              </figcaption>
            </figure>
          ))}
        </section>
      )}
      {show.story && story && (
        <section id="story" className="split paper">
          {storyExtras.length ? (
            <div className="story-grid">
              {[story.photo, ...storyExtras].map((photo, index) => (
                <div className="scene" key={photo.src}>
                  <Picture
                    l={l}
                    photo={photo}
                    sizes={
                      index
                        ? "(max-width:900px) 50vw,25vw"
                        : "(max-width:900px) 100vw,50vw"
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="scene">
              <Picture
                l={l}
                photo={story.photo}
                sizes="(max-width:680px) 100vw,50vw"
              />
            </div>
          )}
          <article>
            <h2 className="label">{ourStory}</h2>
            <h3>
              {first
                ? t(
                    "Two lives.\nOne beautiful beginning.",
                    "రెండు జీవితాలు.\nఒక అందమైన ఆరంభం.",
                  )
                : story.title[l]}
            </h3>
            <p>
              {first && en
                ? "Our families introduced us over coffee. We were both a little nervous, so we talked about the best place for dosa in Hyderabad. By the time the cups were empty, we’d made plans for breakfast."
                : story.body[l]}
            </p>
            {story.milestones?.length && first ? (
              <details
                className="story-letter"
                onToggle={({ currentTarget }) => {
                  if (currentTarget.open) {
                    currentTarget.querySelector(".letter-copy")?.scrollTo(0, 0);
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
                        const details = event.currentTarget.closest("details");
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
            ) : story.milestones?.length ? (
              <details>
                <summary className="label">
                  {t("The proposal", "పెళ్లి ప్రతిపాదన")} <Icon name="arrow" />
                </summary>
                {story.milestones.map((m, j) => (
                  <p key={j}>{m[l]}</p>
                ))}
              </details>
            ) : null}
          </article>
        </section>
      )}
    </>
  );
  const venueMap = venue.map && (
    <a className="btn" target="_blank" rel="noreferrer" href={venue.map}>
      <Icon name="pin" />
      {t("Open in Maps", "మ్యాప్స్‌లో చూడండి")}
      <Icon name="external" />
    </a>
  );
  const sharedVenue =
    first && venue.map && events.every((e) => e.venue.map === venue.map);
  const itinerary = show.events && events.length > 0 && (
    <section id="events">
      <h2 className="label">{celebrations}</h2>
      {sharedVenue && (
        <div className="celebration-venue">
          <p>{venue.name[l]}</p>
          {venueMap}
        </div>
      )}
      {!first && <p className="event-intro">{i.celebrationInvite[l]}</p>}
      {heirloom && (
        <>
          <p className="plan-note">
            {plan.temporary
              ? t(
                  "Plans are available until you leave this page.",
                  "ఈ పేజీ మూసే వరకు మాత్రమే మీ ఎంపికలు ఉంటాయి.",
                )
              : t(
                  "Save events on this device to plan your visit. Please RSVP separately.",
                  "మీకు నచ్చిన వేడుకలను ఈ పరికరంలో గుర్తుపెట్టుకోండి. మీ రాకను విడిగా తెలియజేయండి.",
                )}
          </p>
          <div id="plan" aria-live="polite">
            {plan.saved.length > 0 && (
              <>
                <h3>{t("My plans", "నా వేడుకలు")}</h3>
                {events
                  .filter((e) => plan.saved.includes(e.start))
                  .map((e) => (
                    <a key={e.start} href={"#event-" + events.indexOf(e)}>
                      {e.title[l]} ·{" "}
                      {format(e.start, i.zone, l, {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      · {time(e.start, i.zone, l)} ↓
                    </a>
                  ))}
              </>
            )}
          </div>
        </>
      )}
      <ol>
        {events.map((e, j) => (
          <li key={j} id={"event-" + j}>
            {e.photo && (
              <div className="event-image">
                <Picture
                  photo={e.photo}
                  l={l}
                  sizes="(max-width:680px) 35vw,23vw"
                />
              </div>
            )}
            <div>
              <h3 id={"event-name-" + j}>{e.title[l]}</h3>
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
                  <Icon name="external" />
                </a>
              ) : (
                <p className="event-space">{e.venue.name[l]}</p>
              )}
              {heirloom && (
                <button
                  className="pin-event"
                  aria-describedby={"event-name-" + j}
                  aria-pressed={plan.saved.includes(e.start)}
                  onClick={() => plan.toggle(e.start)}
                >
                  {plan.saved.includes(e.start)
                    ? t("✓ Saved", "✓ గుర్తుపెట్టుకున్నాం")
                    : t("+ Save event", "+ గుర్తుపెట్టుకోండి")}
                </button>
              )}
              {((first && !sharedVenue) ||
                e.venue.address[l] !== venue.address[l]) && (
                <p className="address">{e.venue.address[l]}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {!first && (
        <a
          className="save-all btn"
          href={"/wedding.ics?all=1&lang=" + l}
          download
        >
          <Icon name="calendar" />
          {en ? "Save all celebrations" : "అన్ని వేడుకలను క్యాలెండర్‌లో చేర్చండి"}
        </a>
      )}
    </section>
  );
  const ceremony = <Wedding first={first} l={l} title={wedding} />;
  const locationSection = (
    <section id="venue" className="split paper">
      <div className="scene">
        <Picture
          photo={venue.photo}
          l={l}
          sizes="(max-width:680px) 100vw,50vw"
        />
      </div>
      <article>
        <h2 className="label">{place}</h2>
        <h3>{venue.name[l]}</h3>
        <p>{venue.address[l]}</p>
        {!first && <Travel l={l} />}
        {venueMap}
      </article>
    </section>
  );
  function switchLanguage() {
    const next = en ? "te" : "en";
    const section = Array.from(
      document.querySelectorAll("main > section,footer"),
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
  return (
    <div
      className={
        first
          ? "first-edition " + i.accent
          : heirloom
            ? "heirloom legacy"
            : design === "letter"
              ? "heirloom"
              : (design ?? i.accent)
      }
    >
      <Controls
        first={first}
        l={l}
        switchLanguage={switchLanguage}
        menu={menu}
      />
      <main>
        {heirloom ? (
          <Frontispiece
            guest={guest}
            l={l}
            today={today}
            returning={plan.returning}
            saved={plan.saved}
          />
        ) : design ? (
          <Edition l={l} design={design} guest={guest} today={today} />
        ) : (
          <Opening l={l} first={first} cover={!first && cover} />
        )}
        <section className="paper" id="invitation">
          {heirloom ? (
            <Letter l={l} guest={guest} />
          ) : (
            design === "letter" && (
              <div className="panorama">
                <Picture l={l} photo={i.hero} sizes="100vw" />
              </div>
            )
          )}
          <div className="fold">
            {!first && i.invocation && (
              <p className="prayer">{i.invocation[l]}</p>
            )}
            <h2>{i.blessing[l]}</h2>
            {!heirloom && guest && (
              <p className="recipient">
                {en ? "Dear " + guest + "," : "ప్రియమైన " + guest + " గారికి,"}
              </p>
            )}
            <p className={first ? "label original-welcome" : "welcome"}>
              {first
                ? t(
                    "We cordially invite you to\ncelebrate our wedding",
                    "మా వివాహ మహోత్సవానికి మిమ్మల్ని\nసాదరంగా ఆహ్వానిస్తున్నాము",
                  )
                : i.invitation[l]}
            </p>
            {first ? (
              <FamilyPair l={l} />
            ) : (
              <>
                <Sprig />
                <div className="families">
                  {[bride, groom].map((person, j) => (
                    <div key={j}>
                      <p className="label">
                        {j ? t("Groom", "వరుడు") : t("Bride", "వధువు")}
                      </p>
                      <h3>{person.name[l]}</h3>
                      <p>{person.parents[l]}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
            {!first && !heirloom && (
              <>
                <Voice l={l} />
                <Keepsake l={l} guest={guest} />
              </>
            )}
          </div>
        </section>
        {first ? (
          <>
            {portraits}
            {itinerary}
            {ceremony}
            {locationSection}
          </>
        ) : (
          <>
            {ceremony}
            {!heirloom && locationSection}
            {itinerary}
            {portraits}
          </>
        )}
        {show.gallery && !!i.gallery?.length && (
          <Gallery photos={i.gallery} l={l} />
        )}
        {heirloom && locationSection}
        {show.rsvp && i.rsvp && (
          <RSVP first={first} l={l} options={i.rsvp} demo={i.mode === "demo"} />
        )}
      </main>
      <footer id="keepsake">
        <div className="farewell">
          <Picture l={l} photo={closing.photo} sizes="100vw" />
          <div>
            {first ? (
              <>
                <OrbitMonogram />
                <h2>
                  {t(
                    "Together,\nwith you beside us.",
                    "మీ అందరి సమక్షంలో,\nమేమిద్దరం ఒక్కటవుతున్నాం.",
                  )}
                </h2>
                <p className="label">
                  {bride.name[l]} &amp; {groom.name[l]}
                </p>
                <p>{format(i.wedding, i.zone, l)}</p>
              </>
            ) : (
              <>
                <h2>{closing.text[l]}</h2>
                <p className="thanks">
                  {heirloom
                    ? (closing.heirloomThanks?.[l] ?? closing.thanks[l])
                    : closing.thanks[l]}
                </p>
                <p className="signature">
                  {bride.name[l]} &amp; {groom.name[l]}
                </p>
                <p>{closing.signature[l]}</p>
              </>
            )}
            {heirloom && <Keepsake l={l} guest={guest} print />}
            {closing.contact && (
              <a href={closing.contact.href}>{closing.contact.label[l]}</a>
            )}
          </div>
        </div>
        <div className="colophon">
          {i.mode === "demo" && show.sampleLabel && (
            <span>{t("Sample invitation", "నమూనా ఆహ్వానం")}</span>
          )}
          {closing.credit && (
            <a href={closing.credit}>
              {t("Crafted by Luxelancer", "లక్సెలాన్సర్ రూపొందించినది")}
            </a>
          )}
          <a href="#home">{t("Back to top", "పైకి")} ↑</a>
        </div>
      </footer>
    </div>
  );
}
