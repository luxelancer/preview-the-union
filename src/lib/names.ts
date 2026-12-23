// Fits the couple's names to their place, however long they are. A long name
// breaks between its words, and both names share the largest size that fits.

// Widths of the letters in ems. The two typefaces are close enough to share
// one list, taken from the wider of them.
const widths: Record<string, number> = {
  A: 0.77,
  B: 0.66,
  C: 0.72,
  D: 0.73,
  E: 0.62,
  F: 0.6,
  G: 0.74,
  H: 0.76,
  I: 0.39,
  J: 0.45,
  K: 0.7,
  L: 0.6,
  M: 0.87,
  N: 0.77,
  O: 0.77,
  P: 0.64,
  Q: 0.77,
  R: 0.72,
  S: 0.58,
  T: 0.67,
  U: 0.73,
  V: 0.77,
  W: 1,
  X: 0.77,
  Y: 0.73,
  Z: 0.59,
  a: 0.52,
  b: 0.61,
  c: 0.51,
  d: 0.61,
  e: 0.52,
  f: 0.4,
  g: 0.6,
  h: 0.6,
  i: 0.3,
  j: 0.3,
  k: 0.6,
  l: 0.33,
  m: 0.86,
  n: 0.6,
  o: 0.56,
  p: 0.61,
  q: 0.61,
  r: 0.44,
  s: 0.44,
  t: 0.34,
  u: 0.6,
  v: 0.54,
  w: 0.76,
  x: 0.58,
  y: 0.55,
  z: 0.47,
  " ": 0.25,
  ".": 0.2,
  "&": 0.8,
  "-": 0.36,
};
const spacing = -0.035;

export const width = (text: string) =>
  [...text].reduce(
    (sum, letter) => sum + (widths[letter] ?? 0.75) + spacing,
    0,
  );

// Every way to set a name on one to `most` lines, narrowest first for each.
function breaks(name: string, most: number) {
  const words = name.trim().split(/\s+/);
  const best: string[][] = [];
  for (let cuts = 0; cuts < 2 ** (words.length - 1); cuts++) {
    const lines = [words[0]];
    words.slice(1).forEach((word, n) => {
      if (cuts & (1 << n)) lines.push(word);
      else lines[lines.length - 1] += " " + word;
    });
    const n = lines.length - 1;
    if (n < most && (!best[n] || widest(lines) < widest(best[n])))
      best[n] = lines;
  }
  return best.filter(Boolean);
}
const widest = (lines: string[]) =>
  Math.max(...lines.map((line) => width(line.toUpperCase())));

/** `room` and `height` are in ems of the size that short names have. */
export function fitNames(
  names: [string, string],
  {
    room,
    height,
    lines = 2,
    line = 0.86,
    between = 0.76,
  }: {
    room: number;
    height: number;
    lines?: number;
    line?: number;
    between?: number;
  },
) {
  let best: { lines: [string[], string[]]; wide: number } | undefined;
  let score = 0;
  for (const a of breaks(names[0], lines))
    for (const b of breaks(names[1], lines)) {
      const wide = Math.max(widest(a), widest(b));
      const rows = a.length + b.length;
      const size = Math.min(1, room / wide, height / (rows * line + between));
      // Another line has to earn its place with clearly larger letters.
      const worth = size * 0.93 ** rows;
      if (worth > score) {
        score = worth;
        best = { lines: [a, b], wide };
      }
    }
  return best!;
}

// A Telugu syllable is drawn as one shape, whatever signs it is written with.
// This is the widest of them, in ems.
const syllable = 1.13;
const signs = /\p{M}/gu;

/** The widest single word in these texts, in ems. Text that is set no larger
    than its place divided by this never has to break inside a word. */
export const widestWord = (texts: string[]) =>
  Math.max(
    ...texts
      .flatMap((text) => text.trim().split(/\s+/))
      .map((word) => {
        if (!/[\u0c00-\u0c7f]/.test(word)) return width(word);
        const joined = word.split("\u0c4d").length - 1;
        return ([...word.replace(signs, "")].length - joined) * syllable;
      }),
  );
