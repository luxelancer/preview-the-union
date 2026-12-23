import type { Copy, Theme } from "./types";
import { invitation } from "./demo";

type Look = {
  name: Copy;
  // The two halves of its swatch: the deep tone, then the light one.
  swatch: [string, string];
  // Colours the browser's own bars on phones.
  bar: string;
  // Pictures to have ready before the page changes to this theme.
  materials: string[];
};
// The colours themselves are in src/app/themes.css, and the printing on each
// envelope is in src/components/stationery.tsx.
export const themes: Record<Theme, Look> = {
  olive: {
    name: { en: "Olive & Ivory", te: "ఆలివ్ & ఐవరీ" },
    swatch: ["#393d31", "#faf2e4"],
    bar: "#f5f3ee",
    materials: ["wax-olive", "satin"],
  },
  burgundy: {
    name: { en: "Burgundy & Champagne", te: "బర్గండీ & షాంపేన్" },
    swatch: ["#6d1a2b", "#e8d0a4"],
    bar: "#fbf5ec",
    materials: ["wax-burgundy", "emboss", "satin", "velvet"],
  },
  sand: {
    name: { en: "Editorial Sand", te: "ఎడిటోరియల్ శాండ్" },
    swatch: ["#2a2622", "#d3c7b5"],
    bar: "#f5f0e8",
    materials: ["wax-sand", "linen", "stone"],
  },
  midnight: {
    name: { en: "Midnight & Pearl", te: "మిడ్‌నైట్ & పెర్ల్" },
    swatch: ["#17223e", "#efedeb"],
    bar: "#f7f6f5",
    materials: ["wax-midnight", "satin"],
  },
};
export const themeNames = Object.keys(themes) as Theme[];

// Only a demo with the theme button follows a link or an earlier choice. A real
// wedding always shows the couple's own theme.
export function chooseTheme(asked?: string | null): Theme {
  return invitation.show.themes && themeNames.includes(asked as Theme)
    ? (asked as Theme)
    : invitation.theme;
}
