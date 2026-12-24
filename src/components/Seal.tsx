import type { CSSProperties } from "react";
import { preload } from "react-dom";
import type { Theme } from "@/config/types";
import { sealInitials } from "@/lib/initials";

// The theme's plain wax, with the couple's initials raised from it.
export function Seal({ theme }: { theme: Theme }) {
  const initials = sealInitials();
  // The letters are in the address so that new names are never served old wax.
  const letters = initials && "/seal?" + initials;
  // The seal is what a guest taps, so it comes before the page's scripts.
  for (const part of [`/images/wax-${theme}.webp`, letters])
    if (part) preload(part, { as: "image", fetchPriority: "high" });
  return (
    <span
      className="wax"
      style={
        letters
          ? ({ "--letters": `url("${letters}")` } as CSSProperties)
          : undefined
      }
      aria-hidden="true"
    />
  );
}
