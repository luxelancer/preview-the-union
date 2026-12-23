import { useRef, useState, type CSSProperties } from "react";
import { invitation as i } from "@/config/demo";
import type { Language, Photo, Theme } from "@/config/types";
import { format } from "@/lib/dates";
import { flushSync } from "react-dom";
import { Picture, Icon } from "./shared";
import { Envelope } from "./Envelope";
import { Monogram } from "./Monogram";
import { FittedName } from "./FittedName";
import { fitNames } from "@/lib/names";
import { OpeningGlass, type GlassHandle } from "./OpeningGlass";

export function Opening({
  l,
  photo,
  cover,
  guest,
  theme,
}: {
  guest: string;
  theme: Theme;
  l: Language;
  photo?: Photo;
  cover: boolean;
}) {
  const [closed, setClosed] = useState(cover);
  const title = useRef<HTMLHeadingElement>(null),
    glass = useRef<GlassHandle>(null);
  const en = l === "en";
  const { bride, groom } = i;
  const names = fitNames([bride.name[l], groom.name[l]], {
    room: 5.5,
    height: 3.2,
  });
  return (
    <section
      id="home"
      className={(closed ? "sealed" : "inside") + (photo ? "" : " engraved")}
      style={
        {
          "--wide": names.wide.toFixed(2),
          "--rows": names.lines.flat().length,
        } as CSSProperties
      }
    >
      <div className="opening-photo">
        {photo ? (
          <>
            <picture>
              {photo.portraitSrc && (
                <source
                  media="(orientation: portrait) and (max-width: 1024px)"
                  srcSet={photo.portraitSrc}
                />
              )}
              <Picture
                l={l}
                photo={photo}
                sizes="(max-width: 680px) 125vh, 100vw"
                hero
              />
            </picture>
            <OpeningGlass ref={glass} photo={photo} sealed={cover} />
          </>
        ) : (
          <Monogram theme={theme} />
        )}
      </div>
      {closed && (
        <Envelope
          l={l}
          guest={guest}
          theme={theme}
          onRise={() => glass.current?.rise()}
          onOpen={() => {
            // Rest on the opening screen, even when the address names a
            // section, as it does after using the menu and reloading.
            const { hash, pathname, search } = window.location;
            if (!hash.includes("="))
              history.replaceState(history.state, "", pathname + search);
            flushSync(() => setClosed(false));
            window.scrollTo({ top: 0, behavior: "instant" });
            title.current?.focus({ preventScroll: true });
            glass.current?.clear();
          }}
        />
      )}
      {!closed && (
        <>
          <div className="headline">
            <h1 ref={title} tabIndex={-1}>
              <FittedName lines={names.lines[0]} />
              <i>&amp;</i>
              <FittedName lines={names.lines[1]} />
            </h1>
            <p className="label">{i.first.tagline[l]}</p>
            <time dateTime={i.wedding}>{format(i.wedding, i.zone, l)}</time>
          </div>
          <a className="scroll" href="#invitation">
            <span>
              <Icon name="down" />
            </span>
            {en ? "Scroll" : "కిందికి"}
          </a>
        </>
      )}
    </section>
  );
}
