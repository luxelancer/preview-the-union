import Image from "next/image";
import type { CSSProperties } from "react";
import type { Language, Photo } from "@/config/types";

export function Picture({
  photo: p,
  l,
  sizes,
  hero = false,
  eager = hero,
}: {
  photo: Photo;
  l: Language;
  sizes: string;
  hero?: boolean;
  // Loads the picture now instead of when it is about to be seen.
  eager?: boolean;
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
  menu: "M1 6h22M1 12h22M1 18h22",
  close: "m5 5 14 14M19 5 5 19",
  down: "M12 3v17M5 13l7 7 7-7",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  external: "M5 19 19 5M6 5h13v13",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  phone:
    "M6 3h3.5L11 8 8.7 9.7a13 13 0 0 0 5.6 5.6L16 13l5 1.5V18a3 3 0 0 1-3.2 3A16 16 0 0 1 3 6.2 3 3 0 0 1 6 3Z",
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
