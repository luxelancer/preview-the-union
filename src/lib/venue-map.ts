/* The map that stands in for the venue's photograph. Its roads run in from every
   side to one place, a pin lands there, and the signal it sends out passes over
   the map and fills it in. The streets are made up: they belong to no city. */
import { afterwards } from "./text-motion";

type Point = [x: number, y: number];

// The two directions of the streets, 30 degrees and 115 degrees, as in a grid
// that has been leant over. The pin stands where both are zero.
const along = [0.866, 0.5],
  across = [0.423, -0.906];
// How far the streets go from the pin, beyond the edge of any screen.
const far = 860;

// A street: its distance from the pin, its width and, if short, its two ends.
type Street = [at: number, width: number, from?: number, to?: number];
const rows: Street[] = [
  [-742, 6],
  [-618, 9],
  [-486, 6],
  [-372, 6],
  [-252, 10],
  [-128, 6],
  [0, 15],
  [136, 6],
  [248, 9],
  [388, 6],
  [496, 6],
  [634, 10],
  [748, 6],
];
const columns: Street[] = [
  [-760, 6],
  [-634, 9],
  [-498, 6],
  [-392, 6],
  [-262, 9],
  [-140, 6],
  [0, 13],
  [122, 6],
  [266, 9],
  [378, 6],
  [512, 6],
  [640, 9],
  [764, 6],
];
// Lanes within the blocks.
const rowLanes: Street[] = [
  [-190, 2.6, -262, 0],
  [-66, 2.6, 122, 378],
  [-312, 2.6, 0, 266],
  [-430, 2.6, -392, -140],
  [66, 2.6, -392, -140],
  [192, 2.6, 0, 122],
  [192, 2.6, 266, 512],
  [318, 2.6, -262, 0],
  [318, 2.6, 122, 266],
  [442, 2.6, -498, -262],
  [442, 2.6, 0, 266],
  [-550, 2.6, 122, 512],
  [-66, 2.6, -634, -392],
  [566, 2.6, -262, 122],
  [-680, 2.6, -262, 0],
  [192, 2.6, -634, -498],
];
const columnLanes: Street[] = [
  [62, 2.6, -128, 0],
  [62, 2.6, 248, 388],
  [-70, 2.6, 136, 248],
  [-200, 2.6, -128, 0],
  [-326, 2.6, 0, 136],
  [-326, 2.6, -252, -128],
  [194, 2.6, 0, 136],
  [194, 2.6, -252, -128],
  [322, 2.6, 0, 136],
  [322, 2.6, -372, -252],
  [-70, 2.6, -372, -252],
  [-445, 2.6, 136, 388],
  [445, 2.6, -128, 136],
  [-200, 2.6, 388, 634],
  [-70, 2.6, -618, -486],
  [445, 2.6, 388, 496],
  [194, 2.6, 496, 634],
];
// Blocks by their sides: gardens, and quarters in a deeper tone.
type Block = [left: number, right: number, low: number, high: number];
const gardens: Block[] = [
  [-140, 0, 0, 136],
  [122, 266, -372, -252],
  [-498, -262, -128, 0],
  [266, 378, 248, 388],
  [-262, -140, 388, 496],
  [378, 512, -618, -486],
];
const quarters: Block[] = [
  [0, 122, -128, 0],
  [-262, 0, -252, -128],
  [122, 266, 0, 136],
  [266, 378, -252, 0],
  [0, 122, 136, 248],
  [-392, -262, 0, 248],
  [-140, 0, 248, 388],
  [-140, 122, -486, -372],
  [-498, -392, -372, -252],
  [378, 512, 0, 248],
  [0, 266, 496, 634],
];
// The river winds past below the pin. The streets cross it on bridges.
const river: Point[] = Array.from({ length: 80 }, (_, k) => {
  const x = k * 22 - far;
  return [x, 176 + 46 * Math.sin(x / 175 + 0.5) - 0.34 * x];
});

export interface Wave {
  // How far it has come, and how strongly it lifts the streets it passes.
  radius: number;
  lift: number;
}
const place = (u: number, v: number): Point => [
  u * along[0] + v * across[0],
  u * along[1] + v * across[1],
];
// A wave pushes what lies under its crest away from the pin.
function moved([x, y]: Point, waves: Wave[]): Point {
  const r = Math.hypot(x, y);
  let push = 0;
  for (const { radius, lift } of waves) {
    const off = (r - radius) / 34;
    if (lift && Math.abs(off) < 3) push += lift * Math.exp(-off * off);
  }
  return push && r ? [x + (x / r) * push, y + (y / r) * push] : [x, y];
}
function line(points: Point[]) {
  return (
    "M" + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")
  );
}
// A straight side, with points between only where a wave bends it.
function side(from: Point, to: Point, waves: Wave[]) {
  const steps = waves.length
    ? Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 22)
    : 1;
  const points: Point[] = [];
  let still = false;
  for (let k = 0; k <= steps; k++) {
    const flat: Point = [
      from[0] + ((to[0] - from[0]) * k) / steps,
      from[1] + ((to[1] - from[1]) * k) / steps,
    ];
    const point = moved(flat, waves);
    const rests = Math.hypot(point[0] - flat[0], point[1] - flat[1]) < 0.05;
    // Of a stretch that rests, the two ends are enough.
    if (rests && still && points.length > 1) points.pop();
    points.push(point);
    still = rests;
  }
  return points;
}

/* The map as outlines, one for each kind of line or ground. `open` is how far
   from the middle the streets have yet to come. */
export function outlines(waves: Wave[] = [], open = 0) {
  const street = (
    list: Street[],
    point: (s: number, at: number) => Point,
    chosen: (width: number) => boolean,
  ) =>
    list
      .filter(([, width]) => chosen(width))
      .flatMap(([at, , from = -far, to = far], k) => {
        if (!open) return line(side(point(from, at), point(to, at), waves));
        // They come from both ends, and not all at one pace.
        const late = 1 + 0.45 * Math.abs(Math.sin(at * 7 + k));
        const gap = Math.min(far, open * late);
        return [
          line([point(from, at), point(-gap, at)]),
          line([point(gap, at), point(to, at)]),
        ];
      })
      .join("");
  const row = (s: number, at: number) => place(s, at),
    column = (s: number, at: number) => place(at, s);
  const streets = (chosen: (width: number) => boolean) =>
    street(rows, row, chosen) + street(columns, column, chosen);
  const ground = (blocks: Block[]) =>
    blocks
      .map(([left, right, low, high]) => {
        const corners = [
          place(left, low),
          place(right, low),
          place(right, high),
          place(left, high),
        ];
        return (
          line(
            corners.flatMap((corner, k) =>
              side(corner, corners[(k + 1) % 4], waves),
            ),
          ) + "Z"
        );
      })
      .join("");
  return {
    quarters: ground(quarters),
    gardens: ground(gardens),
    river: line(river.map((point) => moved(point, waves))),
    lanes:
      street(rowLanes, row, Boolean) + street(columnLanes, column, Boolean),
    streets: streets((width) => width < 8),
    roads: streets((width) => width >= 8 && width < 12),
    avenues: streets((width) => width >= 12),
  };
}

const duration = 3400;
// When the pin touches the map and sends its signal.
const landing = 960;
const wave = 2050;

const share = (time: number, from: number, length: number) =>
  Math.min(1, Math.max(0, (time - from) / length));
const settle = (x: number) => 1 - (1 - x) ** 3;
const glide = (x: number) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2);

export function signal(map: SVGSVGElement, delay: number) {
  const one = <T extends SVGElement>(selector: string) =>
    map.querySelector<T>(selector)!;
  const all = (selector: string) => [
    ...map.querySelectorAll<SVGElement>(selector),
  ];
  const drawn = outlines();
  const paths = all("[data-part]").map(
    (path) => [path, path.dataset.part as keyof typeof drawn] as const,
  );
  const filled = one(".filled"),
    edge = one("clipPath circle"),
    middle = one(".place"),
    pin = one(".pin"),
    shadow = one(".shadow"),
    halos = all(".halo").map(
      (halo) => [halo, halo.getAttribute("r")!] as const,
    ),
    fronts = all(".signal");
  // The furthest corner in view, in units of the map.
  const view = map.parentElement!.getBoundingClientRect();
  const reach =
    (Math.hypot(view.width, view.height) / 2 / map.clientWidth) * 1000 + 30;

  function pose(time: number) {
    const open = reach * (1 - glide(share(time, 0, landing)));
    const waves = fronts.map((_, k) => {
      const gone = share(time, landing + k * 400, wave);
      return {
        gone,
        radius: reach * (1 - (1 - gone) ** 2.4),
        lift: gone && (k ? 5 : 11) * (1 - gone) * Math.min(1, gone * 9),
      };
    });
    const lines = outlines(
      waves.filter(({ lift }) => lift > 0.05),
      open,
    );
    for (const [path, part] of paths) path.setAttribute("d", lines[part]);
    edge.setAttribute("r", waves[0].radius.toFixed(1));
    fronts.forEach((front, k) => {
      const { gone, radius } = waves[k];
      front.setAttribute("r", radius.toFixed(1));
      front.style.opacity = gone
        ? ((1 - gone) * (k ? 0.5 : 0.9)).toFixed(3)
        : "0";
    });
    // The rings that stay come to rest one after the other.
    halos.forEach(([halo, r], k) => {
      const grown = settle(share(time, landing + 560 + k * 130, 1300));
      halo.setAttribute("r", (Number(r) * grown).toFixed(1));
      halo.style.setProperty("--shown", grown.toFixed(3));
    });
    middle.setAttribute(
      "r",
      (30 * settle(share(time, landing - 260, 420))).toFixed(1),
    );
    // The pin falls faster and faster, gives a little, and stands.
    const fall = share(time, landing - 480, 480),
      rest = share(time, landing, 460);
    const give = rest < 1 ? 0.1 * Math.sin(rest * Math.PI * 2) * (1 - rest) : 0;
    pin.setAttribute(
      "transform",
      `translate(0 ${(-190 * (1 - fall ** 2.2)).toFixed(1)}) scale(${(1 + give / 2).toFixed(3)} ${(1 - give).toFixed(3)})`,
    );
    pin.style.opacity = share(fall, 0, 0.45).toFixed(3);
    shadow.setAttribute("transform", `scale(${(2.2 - 1.2 * fall).toFixed(3)})`);
    shadow.style.opacity = (0.22 * fall ** 3).toFixed(3);
  }

  // As with the "&", the drawing follows a clock that the scene can speed up.
  const clock = map.animate(null, { duration, delay, fill: "backwards" });
  filled.setAttribute("clip-path", "url(#signal-reach)");
  let frame = 0;
  function draw() {
    pose((clock.effect?.getComputedTiming().progress ?? 1) * duration);
    frame = requestAnimationFrame(draw);
  }
  draw();
  afterwards([clock], delay + duration, () => {
    cancelAnimationFrame(frame);
    for (const [path, part] of paths) path.setAttribute("d", drawn[part]);
    for (const [halo, r] of halos) halo.setAttribute("r", r);
    middle.setAttribute("r", "30");
    filled.removeAttribute("clip-path");
    for (const part of [pin, shadow]) part.removeAttribute("transform");
    for (const part of [edge, ...fronts]) part.removeAttribute("r");
    for (const part of [pin, shadow, ...fronts, ...halos.map(([halo]) => halo)])
      part.removeAttribute("style");
  });
  return [clock];
}
