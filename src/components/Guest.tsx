import {
  Fragment,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { Arrow } from "./Arrow";
import { Icon } from "./shared";

export function useGuest() {
  const [guest, setGuest] = useState("");
  useEffect(() => {
    function greeting() {
      const value = new URLSearchParams(location.hash.slice(1)).get("to");
      if (value)
        setGuest(
          Array.from(value.replace(/[\u0000-\u001f\u202a-\u202e]/g, "").trim())
            .slice(0, 48)
            .join(""),
        );
    }
    const init = setTimeout(greeting, 0);
    window.addEventListener("hashchange", greeting);
    return () => {
      clearTimeout(init);
      window.removeEventListener("hashchange", greeting);
    };
  }, []);
  return guest;
}

const roomy = "(min-width: 681px)";
function watchRoom(update: () => void) {
  const query = matchMedia(roomy);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

/* On phones each answer unrolls under its question. With more room the
   questions share one row and one answer is always showing, so the section
   keeps its height whichever is chosen. */
export function Travel({ l }: { l: Language }) {
  const en = l === "en";
  const id = useId();
  const wide = useSyncExternalStore(
    watchRoom,
    () => matchMedia(roomy).matches,
    () => false,
  );
  const [chosen, choose] = useState(-1);
  const open = wide && chosen < 0 ? 0 : chosen;
  const notes = i.travel && [
    {
      title: en ? "Getting there" : "ప్రయాణ వివరాలు",
      text: i.travel.arrival[l],
    },
    {
      title: en
        ? "Staying in " + i.venue.city.en
        : i.venue.city.te + "\u200cలో బస",
      text: i.travel.stay[l],
      link: i.travel.hotel,
    },
  ];
  return (
    <div className="travel">
      {notes?.map(({ title, text, link }, n) => (
        <Fragment key={n}>
          <button
            type="button"
            aria-expanded={open === n}
            aria-controls={id + n}
            onClick={() => choose(open === n && !wide ? -1 : n)}
          >
            {title}
          </button>
          <div id={id + n} className="answer" data-open={open === n}>
            <div>
              <p>{text}</p>
              {link && (
                <a target="_blank" rel="noreferrer" href={link}>
                  {en ? "Hotel information" : "హోటల్ వివరాలు"}
                  <Arrow to="out" />
                </a>
              )}
            </div>
          </div>
        </Fragment>
      ))}
      {i.closing.contact && (
        <a className="contact" href={i.closing.contact.href}>
          {i.closing.contact.label[l]}
        </a>
      )}
    </div>
  );
}

export function Families({ l }: { l: Language }) {
  if (!i.families?.length) return null;
  return (
    <ul className="families">
      {i.families.map(({ side, name, phone }) => (
        <li key={side.en}>
          <a href={"tel:" + phone.replaceAll(" ", "")}>
            <Icon name="phone" />
            <span>{side[l]}</span>
            <span className="caller">
              <b>{name[l]}</b> <span>{phone}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
