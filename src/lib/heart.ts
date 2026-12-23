// The heart on the menu button, one unit from its middle to its sides. This is
// the half on the left, from the dip at the top to the tip, as three curves.
type Point = [x: number, y: number];
const half: Point[] = [
  [0, -0.56],
  [-0.08, -0.8],
  [-0.27, -0.94],
  [-0.5, -0.94],
  [-0.78, -0.94],
  [-1.02, -0.72],
  [-1.02, -0.36],
  [-1.02, 0.3],
  [-0.2, 0.7],
  [0, 0.94],
];
const mirror = ([x, y]: Point): Point => [-x, y];
const whole = [...half, ...half.map(mirror).reverse().slice(1)];

const curves = ([start, ...rest]: Point[]) =>
  `M${start}C${rest.map(([x, y]) => `${x} ${y}`).join(" ")}`;

export const heart = (x: number, y: number, size: number) =>
  curves(
    whole.map(([u, v]) => [
      Number((x + u * size).toFixed(2)),
      Number((y + v * size).toFixed(2)),
    ]),
  ) + "Z";

// The button's own drawing, 24 units wide.
export const mark = { x: 12, y: 12.4, size: 10 };

// The two halves of that drawing on their way to a cross, from 0 to 1. Each half
// straightens into one of its bars.
export function crossing(progress: number) {
  const along = [0, 0.06, 0.13, 0.19, 0.28, 0.37, 0.45, 0.63, 0.82, 1];
  return [1, -1].map((side) =>
    curves(
      half.map(([u, v], i) => {
        const bar = 13.2 * along[i] - 6.6,
          from: Point = [mark.x + side * u * mark.size, mark.y + v * mark.size],
          to: Point = [12 + side * bar, 12 + bar];
        return [0, 1].map((axis) =>
          Number((from[axis] + (to[axis] - from[axis]) * progress).toFixed(3)),
        ) as Point;
      }),
    ),
  );
}

let tester: { pen: CanvasRenderingContext2D; path: Path2D } | undefined;
export function inHeart(x: number, y: number) {
  tester ??= {
    pen: document.createElement("canvas").getContext("2d")!,
    path: new Path2D(heart(0, 0, 1)),
  };
  return tester.pen.isPointInPath(tester.path, x, y);
}

// How large a heart around a point must be to leave none of a box uncovered.
export function covering(x: number, y: number, width: number, height: number) {
  const edge: Point[] = [];
  for (let i = 0; i <= 16; i++) {
    const across = (width * i) / 16,
      down = (height * i) / 16;
    edge.push([across, 0], [across, height], [0, down], [width, down]);
  }
  let low = 1,
    high = 20 * Math.max(width, height);
  while (high - low > 1) {
    const size = (low + high) / 2;
    if (edge.every(([u, v]) => inHeart((u - x) / size, (v - y) / size)))
      high = size;
    else low = size;
  }
  return high;
}
