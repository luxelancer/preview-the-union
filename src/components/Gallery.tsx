import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { Photo, Language } from "@/config/types";
import { Album, WHOLE } from "@/lib/album";
import { Icon, Picture } from "./shared";

const unknown: number[] = [];

// The whole album at once. The view moves in on the photograph a guest chooses.
export function Gallery({
  photos,
  shapes = unknown,
  l,
}: {
  photos: Photo[];
  // The width of each photograph against its height. A shape that is missing
  // here is read from the photograph once it has loaded.
  shapes?: number[];
  l: Language;
}) {
  const wall = useRef<HTMLDivElement>(null),
    album = useRef<Album>(null);
  const [{ index, last }, setIndex] = useState<{
    index: number;
    last?: number;
  }>({ index: WHOLE });
  const [near, setNear] = useState(false),
    [arrived, setArrived] = useState(true);
  // Photographs seen close up, or about to be, need a larger file.
  const [large, setLarge] = useState<ReadonlySet<number>>(new Set([0]));
  const enlarge = (...list: number[]) =>
    setLarge((old) =>
      list.every((j) => old.has(j)) ? old : new Set([...old, ...list]),
    );

  useLayoutEffect(() => {
    const made = new Album(
      wall.current!,
      photos.map((_, j) => shapes[j] ?? 1.5),
      {
        change: (next) => {
          setIndex((now) => ({ index: next, last: now.index }));
          if (next !== WHOLE) enlarge(next - 1, next, next + 1);
        },
        near: () => setNear(true),
        arrive: setArrived,
      },
    );
    album.current = made;
    return () => {
      made.destroy();
      album.current = null;
      setIndex({ index: WHOLE });
    };
  }, [photos, shapes]);

  const en = l === "en",
    n = photos.length;
  const caption = (j: number) =>
    j === WHOLE
      ? en
        ? "All photos"
        : "అన్ని చిత్రాలు"
      : (photos[j].caption ?? photos[j].alt)[l];

  function press(e: KeyboardEvent) {
    const show = album.current!;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key] as 1 | -1 | undefined;
    const focused = [...wall.current!.children].indexOf(
      document.activeElement as Element,
    );
    if (e.key === "Escape" && index !== WHOLE) {
      show.go(WHOLE);
      show.focus(index);
    } else if (by) {
      e.preventDefault();
      // On the whole wall the arrow keys walk from one photograph to the next.
      if (index === WHOLE && focused >= 0) show.focus((focused + by + n) % n);
      else {
        show.step(by);
        if (focused >= 0)
          show.focus(show.index === WHOLE ? focused : show.index);
      }
    }
  }

  return (
    <section id="gallery" onKeyDown={press}>
      <h2 className="label">{en ? "Our photo album" : "మా చిత్రాలు"}</h2>
      <div
        className="album"
        ref={wall}
        data-close={index !== WHOLE || undefined}
      >
        {photos.map((photo, j) => (
          <button
            key={j}
            style={{ "--shape": shapes[j] ?? 1.5 } as CSSProperties}
            data-quiet={(index !== WHOLE && index !== j) || undefined}
            aria-expanded={n > 1 ? index === j : undefined}
            tabIndex={index === WHOLE || index === j ? 0 : -1}
            onPointerEnter={() => enlarge(j)}
            onFocus={() => enlarge(j)}
            onClick={() => album.current?.press(j)}
          >
            <Picture
              l={l}
              photo={photo}
              eager={near}
              whole
              sizes={
                large.has(j)
                  ? "(max-width:900px) 100vw, 65vw"
                  : "(max-width:900px) 66vw, 32vw"
              }
            />
          </button>
        ))}
      </div>
      {n > 1 && (
        <div className="album-foot" data-hidden={!arrived || undefined}>
          <button
            aria-label={en ? "Previous photo" : "మునుపటి చిత్రం"}
            onClick={() => album.current?.step(-1)}
          >
            <Icon name="arrow" />
          </button>
          <p
            aria-live="polite"
            data-back={index < (last ?? index) || undefined}
          >
            {last !== undefined && (
              <span key={"past" + last} className="past" aria-hidden="true">
                {caption(last)}
              </span>
            )}
            <span
              key={index}
              className={last === undefined ? undefined : "new"}
            >
              {caption(index)}
            </span>
          </p>
          <button
            aria-label={en ? "Next photo" : "తదుపరి చిత్రం"}
            onClick={() => album.current?.step(1)}
          >
            <Icon name="arrow" />
          </button>
          <small>{index === WHOLE ? n : `${index + 1} / ${n}`}</small>
        </div>
      )}
    </section>
  );
}
