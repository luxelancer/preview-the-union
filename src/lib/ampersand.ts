/* Draws the gold "&" between the families, with one line from each side. The
   long line sets out from the first name and writes the letter. The short one
   sets out from the second name, meets it at the last stroke, and the two run
   down side by side. The thick strokes open just behind the pen. */
import { afterwards } from "./text-motion";

const duration = 2900;
const hand = "cubic-bezier(0.34, 0.08, 0.3, 1)";

// These follow the drawing in Invitation.tsx, in its own units along each line.
// Where the last stroke begins on the long line, and beside it on the short one.
const join = 462,
  beside = 58;
// The part of the long line that each thick stroke lies on.
const stretches = [
  [230, 352],
  [330, 417],
  [455, 516],
];
// How far behind the pen a thick stroke has its full width.
const nib = 20;
// How hard the short line sets out.
const push = 110;

interface Point {
  x: number;
  y: number;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Point, b: Point, t: number): Point => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
});
const clamp = (value: number, from: number, to: number) =>
  Math.min(to, Math.max(from, value));

/* Points one unit apart along an outline made of the commands M, C, S and Q. The
   browser can measure a path too, but takes a visible pause for this many. */
function measure(outline: string) {
  const points: Point[] = [];
  let length = 0,
    pen: Point = { x: 0, y: 0 },
    handle = pen;
  for (const [, command, numbers] of outline.matchAll(/([MCSQ])([^A-Z]*)/g)) {
    const values = numbers.match(/-?[\d.]+/g)!.map(Number);
    const given: Point[] = [];
    for (let j = 0; j < values.length; j += 2)
      given.push({ x: values[j], y: values[j + 1] });
    if (command === "M") {
      pen = handle = given[0];
      points.push(pen);
      continue;
    }
    // A smooth curve leaves in the direction that the last one arrived.
    if (command === "S")
      given.unshift({ x: 2 * pen.x - handle.x, y: 2 * pen.y - handle.y });
    const curve = [pen, ...given];
    for (let k = 1, before = pen; k <= 200; k++) {
      let rest = curve;
      while (rest.length > 1)
        rest = rest.slice(1).map((next, j) => between(rest[j], next, k / 200));
      const [place] = rest,
        step = Math.hypot(place.x - before.x, place.y - before.y);
      while (points.length <= length + step)
        points.push(between(before, place, (points.length - length) / step));
      length += step;
      before = place;
    }
    [handle, pen] = curve.slice(-2);
  }
  points.push(pen);
  const last = points.length - 1;
  // The end lies less than one unit after the point before it.
  const point = (s: number) => {
    const j = clamp(Math.floor(s), 0, last - 1);
    const step = j === last - 1 ? length - j : 1;
    return between(points[j], points[j + 1], clamp((s - j) / step, 0, 1));
  };
  return { length, points, point };
}

/* A hand slows down in tight curves: its speed follows the cube root of their
   radius. Returns the place that a pen has reached after a share of its time,
   and the share at which it reaches a place. */
function pace({ length, points }: ReturnType<typeof measure>) {
  const last = points.length - 1,
    reach = 8,
    even = 23;
  const turns = points.map((_, j) => {
    const middle = clamp(j, reach, last - reach);
    const a = points[middle - reach],
      b = points[middle],
      c = points[middle + reach];
    const turn =
      Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  });
  let total = 0;
  const times = turns.map((_, j) => {
    const near = turns.slice(Math.max(0, j - even), j + even + 1);
    const turn = near.reduce((sum, value) => sum + value, 0) / near.length;
    const before = total;
    total += Math.cbrt(Math.max(0.04, turn));
    return before;
  });
  const end = times[last];
  return {
    at(share: number) {
      const time = share * end;
      let j = times.findIndex((value) => value > time) - 1;
      if (j < 0) j = last - 1;
      const part = (time - times[j]) / (times[j + 1] - times[j]);
      return Math.min(length, j + part);
    },
    when: (s: number) => times[Math.round(s)] / end,
  };
}

// Shows a line from one place on it to another.
function show(line: SVGPathElement, from: number, to: number) {
  const gap = 2000;
  line.style.visibility = to - from < 0.05 ? "hidden" : "";
  line.style.strokeDasharray = `${to - from} ${gap}`;
  // Counted from the end of the gap, because Safari has no negative offsets.
  line.style.strokeDashoffset = String(gap + to - 2 * from);
}

export function drawTogether(knot: SVGSVGElement, delay: number) {
  const [long, short, thick] = knot.querySelectorAll<SVGPathElement>("g path");
  const line = measure(long.getAttribute("d")!),
    pen = pace(line),
    whole = measure(short.getAttribute("d")!).length;
  const meet = pen.when(join);
  // How fast the long line runs into the last stroke, for the short one to match.
  const speed = (pen.at(meet + 0.01) - pen.at(meet - 0.01)) / 0.02;

  // The outline of each thick stroke, with the nearest place on the long line.
  const drawn = thick.getAttribute("d")!;
  const strokes = drawn.split(/(?=M)/).map((d, k) => {
    const [from, to] = stretches[k];
    const edge = measure(d).points.map(({ x, y }) => {
      let place = from,
        least = Infinity;
      for (let s = from; s <= to; s++) {
        const near = line.point(s),
          far = (near.x - x) ** 2 + (near.y - y) ** 2;
        if (far < least) [least, place] = [far, s];
      }
      return { x, y, place, rest: line.point(place) };
    });
    return { d, from, to, edge };
  });
  // Two empty corners keep the gold spread over the same box as at rest.
  const { x, y, width, height } = thick.getBBox();
  const corners = `M${x} ${y}h0M${x + width} ${y + height}h0`;

  function pose(share: number) {
    const reached = pen.at(share);
    show(long, 0, reached);

    const u = share / meet;
    const start =
      reached < join
        ? whole * (2 * u ** 3 - 3 * u ** 2 + 1) +
          beside * (3 * u ** 2 - 2 * u ** 3) -
          push * (u ** 3 - 2 * u ** 2 + u) -
          speed * meet * (u ** 3 - u ** 2)
        : beside - (reached - join);
    show(short, clamp(start, 0, whole), whole);

    const shapes = strokes
      .filter(({ from }) => reached > from)
      .map(({ d, to, edge }) => {
        if (reached >= to + nib) return d;
        const tip = line.point(reached);
        const outline = edge.map(({ x, y, place, rest }) => {
          const behind = clamp((reached - place) / nib, 0, 1),
            weight = behind * behind * (3 - 2 * behind);
          const base = place < reached ? rest : tip;
          return `${mix(base.x, x, weight).toFixed(2)} ${mix(base.y, y, weight).toFixed(2)}`;
        });
        return `M${outline.join("L")}Z`;
      });
    thick.setAttribute("d", corners + shapes.join(""));
  }

  // It changes nothing itself. The drawing follows its clock, and so keeps pace
  // with the names and comes to rest with them.
  const clock = knot.animate(null, {
    duration,
    delay,
    easing: hand,
    fill: "backwards",
  });
  let frame = 0;
  function draw() {
    pose(clock.effect?.getComputedTiming().progress ?? 1);
    frame = requestAnimationFrame(draw);
  }
  draw();
  afterwards([clock], delay + duration, () => {
    cancelAnimationFrame(frame);
    for (const path of [long, short]) path.removeAttribute("style");
    thick.setAttribute("d", drawn);
  });
  return [clock];
}
