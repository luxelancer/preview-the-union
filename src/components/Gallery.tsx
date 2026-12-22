import { useRef, useState } from "react";
import type { Photo, Language } from "@/config/types";
import { Icon, Picture } from "./shared";
export function Gallery({ photos, l }: { photos: Photo[]; l: Language }) {
  const [index, setIndex] = useState(0);
  const modal = useRef<HTMLDialogElement>(null),
    touch = useRef(0);
  const move = (step: number) =>
    setIndex((n) => (n + step + photos.length) % photos.length);
  const en = l === "en";
  return (
    <section id="gallery">
      <h2 className="label">{en ? "Our photo album" : "మా చిత్రాలు"}</h2>
      <div className="album">
        {photos.map((photo, j) => (
          <button
            key={j}
            onClick={() => {
              setIndex(j);
              modal.current?.showModal();
            }}
          >
            <Picture l={l} photo={photo} sizes="(max-width:680px) 90vw,40vw" />
          </button>
        ))}
      </div>
      <dialog
        ref={modal}
        aria-label={en ? "Photo viewer" : "చిత్ర వీక్షణం"}
        className="lightbox"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 50) move(dx > 0 ? -1 : 1);
        }}
      >
        <button
          className="dismiss"
          aria-label={en ? "Close" : "మూసివేయండి"}
          onClick={() => modal.current?.close()}
        >
          <Icon name="close" />
        </button>
        <div className="viewer" key={index}>
          <Picture photo={photos[index]} sizes="100vw" l={l} />
        </div>
        {photos.length > 1 && (
          <div className="paging">
            <small>{photos[index].alt[l]}</small>
            <button
              aria-label={en ? "Previous" : "మునుపటి చిత్రం"}
              onClick={() => move(-1)}
            >
              <Icon name="arrow" />
            </button>
            <span aria-live="polite">
              {index + 1} / {photos.length}
            </span>
            <button
              aria-label={en ? "Next" : "తదుపరి చిత్రం"}
              onClick={() => move(1)}
            >
              <Icon name="arrow" />
            </button>
          </div>
        )}
      </dialog>
    </section>
  );
}
