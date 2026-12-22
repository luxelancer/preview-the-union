import type { CSSProperties } from "react";
import { preload } from "react-dom";
import { sealInitials } from "@/lib/initials";

// The theme's plain wax, with the couple's initials raised from it.
export function Seal() {
  const initials = sealInitials();
  // The letters are in the address so that new names are never served old wax.
  const letters = initials && "/seal?" + initials;
  if (letters) preload(letters, { as: "image" });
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
