import Image from "next/image";
import type { CSSProperties } from "react";
import type { Language, Photo } from "@/config/types";

export function Picture({
  photo: p,
  l,
  sizes,
  hero = false,
  eager = hero,
  whole = false,
}: {
  photo: Photo;
  l: Language;
  sizes: string;
  hero?: boolean;
  // Loads the picture now instead of when it is about to be seen.
  eager?: boolean;
  // For a picture whose file changes while it shows: the old one stays until the
  // new one is ready, where a browser may otherwise leave the place empty a moment.
  whole?: boolean;
}) {
  return (
    <Image
      className="photo"
      alt={p.alt[l]}
      src={p.src}
      fill
      sizes={sizes}
      quality={hero ? 85 : 75}
      fetchPriority={hero ? "high" : "auto"}
      loading={eager ? "eager" : "lazy"}
      decoding={whole ? "sync" : "async"}
      style={
        {
          "--pos": p.position,
          "--mobile": p.mobile ?? p.position,
        } as CSSProperties
      }
    />
  );
}
const icons = {
  envelope: "M2 5h20v14H2zM2 5l10 8 10-8",
  music:
    "M9 17V5l11-2v12M9 17a3.5 2.6 -20 1 1-7 2 3.5 2.6 -20 1 1 7-2M20 15a3.5 2.6 -20 1 1-7 2 3.5 2.6 -20 1 1 7-2M9 8l11-2",
  pause: "M8 5v14M16 5v14",
  play: "M8 5l11 7-11 7z",
  close: "m5 5 14 14M19 5 5 19",
  down: "M12 3v17M5 13l7 7 7-7",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  external: "M5 19 19 5M6 5h13v13",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  phone:
    "M6 3h3.5L11 8 8.7 9.7a13 13 0 0 0 5.6 5.6L16 13l5 1.5V18a3 3 0 0 1-3.2 3A16 16 0 0 1 3 6.2 3 3 0 0 1 6 3Z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  minus: "M6 12h12",
  plus: "M6 12h12M12 6v12",
  calendar: "M3 5h18v16H3zM7 3v4M17 3v4M3 10h18m-12 5 2 2 4-4",
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "pause" ? 3 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
// WhatsApp's own mark, from Simple Icons (CC0).
export function WhatsAppMark() {
  return (
    <svg
      aria-hidden="true"
      className="whatsapp"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}
