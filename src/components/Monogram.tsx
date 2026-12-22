import type { CSSProperties } from "react";
import { preload } from "react-dom";
import type { Theme } from "@/config/types";
import { sealInitials } from "@/lib/initials";

// Stands in for the opening photograph when there is none: the couple's
// initials raised from the theme's paper, inside a wreath. See monogram.css.
export function Monogram({ theme }: { theme: Theme }) {
  const initials = sealInitials();
  const letters =
    initials && `/monogram/${theme === "sand" ? "plain" : "gilt"}?${initials}`;
  if (letters) preload(letters, { as: "image" });
  return (
    <div
      className="monogram"
      style={
        letters
          ? ({ "--initials": `url("${letters}")` } as CSSProperties)
          : undefined
      }
    />
  );
}
