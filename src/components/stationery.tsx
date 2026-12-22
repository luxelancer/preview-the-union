import type { ReactNode } from "react";
import type { Theme } from "@/config/types";

type Stop = [offset: number, colour: string, opacity: number];
type Stationery = {
  // The surface of the paper, repeated across it.
  grain: string;
  linen?: string;
  // How light falls down a fold, and across a side panel.
  fold: Stop[];
  side: Stop[];
  // One tile of the lining's pattern, 24 units square.
  lining?: ReactNode;
  // What is printed on the flap. `line` draws the flap's own outline, brought in
  // from its edge by a distance.
  flap: (
    line: (distance: number, top?: number) => string,
    foil: string,
  ) => ReactNode;
};
const paperLight = (dark: string): Pick<Stationery, "fold" | "side"> => ({
  fold: [
    [0, "#fff", 0.5],
    [0.45, "#fff", 0],
    [1, dark, 0.15],
  ],
  side: [
    [0, "#fff", 0.28],
    [0.5, dark, 0.13],
    [1, dark, 0.02],
  ],
});

// The envelope's paper and printing in each theme. Its colours are in themes.css.
export const stationery: Record<Theme, Stationery> = {
  olive: {
    grain: "/images/paper-grain.webp",
    fold: [
      [0, "#fff", 0.5],
      [0.45, "#fff", 0],
      [1, "#7a5a34", 0.13],
    ],
    side: [
      [0, "#fff", 0.28],
      [0.5, "#6b4c2a", 0.12],
      [1, "#6b4c2a", 0.02],
    ],
    // Olive sprigs, every other one a half step down.
    lining: (
      <>
        {[
          [6, 0],
          [18, 12],
          [18, -12],
        ].map(([x, y]) => (
          <g key={y} transform={`translate(${x} ${y + 2}) scale(.8)`}>
            <path
              d="M0 21.5C-.7 16 .7 9 0 3.5"
              fill="none"
              stroke="#77784e"
              strokeWidth=".45"
            />
            <path
              d="M0 5.5C-1.5 4-1.3 2 0 .5C1.3 2 1.5 4 0 5.5M0 10.5C-2.5 10.3-4 8.7-4.3 6.3C-2 6.7-.4 8 0 10.5M.2 13C2.7 12.8 4.2 11.2 4.5 8.8C2.2 9.2.6 10.5.2 13M0 17.2C-2.5 17-4 15.400-4.3 13C-2 13.400-.4 14.7 0 17.2"
              fill="#77784e"
            />
            <path
              d="M.1 18.5 2.3 16.600"
              fill="none"
              stroke="#77784e"
              strokeWidth=".4"
            />
            <circle cx="3" cy="15.9" r="1.25" fill="#a9803f" />
          </g>
        ))}
      </>
    ),
    flap: (line) => <path className="rule" d={line(7)} stroke="#b8965a" />,
  },
  // Embossed wine paper with a double line of champagne foil.
  burgundy: {
    grain: "/images/emboss.webp",
    fold: [
      [0, "#fff", 0.13],
      [0.45, "#fff", 0],
      [1, "#1d0208", 0.34],
    ],
    side: [
      [0, "#fff", 0.07],
      [0.3, "#1d0208", 0.07],
      [0.5, "#1d0208", 0.15],
      [0.7, "#1d0208", 0.09],
      [1, "#1d0208", 0.02],
    ],
    lining: (
      <>
        <path
          d="M12 2 22 12 12 22 2 12Z"
          fill="none"
          stroke="#7a2434"
          strokeWidth=".5"
        />
        <path d="M12 7.5q3 4.5 0 9q-3-4.5 0-9Z" fill="#7a2434" />
      </>
    ),
    flap: (line, foil) => (
      <>
        <path className="rule" d={line(7)} stroke={foil} strokeWidth="1.8" />
        <path className="rule" d={line(10.5)} stroke={foil} strokeWidth=".7" />
      </>
    ),
  },
  // Linen stock with a line pressed in blind, without ink.
  sand: {
    grain: "/images/paper-grain.webp",
    linen: "/images/linen.webp",
    ...paperLight("#4a3b2b"),
    lining: <path d="M6 0V24M18 0V24" stroke="#cdb799" strokeWidth=".35" />,
    flap: (line) => (
      <>
        <path className="rule" d={line(7)} stroke="#8d7c6680" />
        <path
          className="rule"
          d={line(7)}
          stroke="#fffaf0"
          transform="translate(0 .7)"
        />
      </>
    ),
  },
  // Pearl paper with a navy border and a gold line inside it.
  midnight: {
    grain: "/images/paper-grain.webp",
    ...paperLight("#33415f"),
    lining: (
      <g fill="none" stroke="#c9a76c" strokeWidth=".45">
        <circle cx="12" cy="24" r="12" />
        <circle cx="12" cy="24" r="8" />
        <circle cx="12" cy="24" r="4" />
        <circle cx="0" cy="12" r="12" />
        <circle cx="24" cy="12" r="12" />
      </g>
    ),
    flap: (line, foil) => (
      <>
        <path d={line(0) + line(5, 0)} fill="#17223e" fillRule="evenodd" />
        <path className="rule" d={line(7.6)} stroke={foil} strokeWidth="1.1" />
      </>
    ),
  },
};
