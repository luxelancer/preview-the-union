import { useEffect, useId } from "react";
import { invitation } from "@/config/demo";
import type { Language } from "@/config/types";
import { format } from "@/lib/dates";
import { playScenes } from "@/lib/scenes";

// Content is visible by default, including without JS and with reduced motion.
export function useInvitationMotion() {
  useEffect(() => {
    const page = document.querySelector(".first-edition");
    if (!page) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let stop: (() => void) | undefined;
    function sync() {
      stop?.();
      stop = motion.matches ? playScenes(page!) : undefined;
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      stop?.();
    };
  }, []);
}

// The monogram that src/lib/stamp.ts strikes onto the closing page. Each box
// has one part of the movement, so the artwork inside is never changed.
export function ClosingStamp({ l }: { l: Language }) {
  return (
    <div className="stamp">
      <div className="stamp-impact">
        <div className="stamp-motion">
          <OrbitMonogram l={l} />
        </div>
      </div>
    </div>
  );
}

export function OrbitMonogram({ l }: { l: Language }) {
  const id = useId();
  const { bride, groom, wedding, zone, first } = invitation;
  return (
    <svg className="orbit" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <path id={id} d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" />
      </defs>
      <text className="orbit-ring">
        <textPath href={`#${id}`} textLength="284">
          {format(wedding, zone, l).toUpperCase()} ·{" "}
          {first.ring[l].toUpperCase()} ·
        </textPath>
      </text>
      <text x="60" y="71" textAnchor="middle" className="orbit-initials">
        {bride.name.en[0]}&amp;{groom.name.en[0]}
      </text>
    </svg>
  );
}
