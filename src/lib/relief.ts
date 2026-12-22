import sharp from "sharp";
import { capitals } from "./capitals";

// Draws two initials as raised wax, on a clear ground, to lie over the plain
// seal of any theme. The letters become a height map, which is then lit from
// the upper left like the seals. It is worked out at twice the final size.
export const size = 960;
export const cells = size * size;
const capHeight = 625;

// Sets two capitals close together. The space between them is judged over the
// whole height, so an A tucks in beside an R while two stems keep apart.
export function pair(first: string, second: string) {
  const [width, drop, , right] = capitals[first];
  const [next, fall, inset] = capitals[second];
  const gaps = right.map((gap, band) => gap + inset[band]);
  const even = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const start = width + Math.max(45 - even, -0.4 * Math.min(width, next));
  const total = start + next;
  // A J or a Q hangs below the line.
  const depth = Math.max(drop, fall);
  // Inside the ring pressed around them, however wide the pair is.
  const scale =
    (size / 100) *
    Math.min(33 / capHeight, 61 / Math.hypot(total, capHeight + depth * 1.2));
  const x = size / 2 - (total * scale) / 2,
    y = size / 2 + ((capHeight - depth * 0.7) * scale) / 2;
  return [
    fill(capitals[first][4], x, y, scale),
    fill(capitals[second][4], x + start * scale, y, scale),
  ];
}

// How much of each cell an outline covers, from 0 to 1.
async function fill(path: string, x: number, y: number, scale: number) {
  const { data } = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><path d="${path}" transform="translate(${x} ${y}) scale(${scale})" stroke="#000" stroke-width="17"/></svg>`,
    ),
  )
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Float32Array.from(data, (value) => value / 255);
}

// Three passes of a moving average come close to a Gaussian blur.
export function blur(source: Float32Array, spread: number) {
  const reach = Math.max(
    1,
    Math.round((Math.sqrt(4 * spread * spread + 1) - 1) / 2),
  );
  let input = source;
  for (let pass = 0; pass < 6; pass++) {
    const output = new Float32Array(cells);
    const [along, across] = pass % 2 ? [size, 1] : [1, size];
    for (let lane = 0; lane < size; lane++) {
      let sum = 0;
      const start = lane * across;
      for (let k = -reach; k < size; k++) {
        if (k + reach < size) sum += input[start + (k + reach) * along];
        if (k - reach > 0) sum -= input[start + (k - reach - 1) * along];
        if (k >= 0) output[start + k * along] = sum / (2 * reach + 1);
      }
    }
    input = output;
  }
  return input;
}

export const step = (value: number, low: number, high: number) => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

// Rounded, and higher along the thicker strokes.
function round(cover: Float32Array) {
  const near = blur(cover, 1.9),
    middle = blur(cover, 5),
    far = blur(cover, 10),
    edge = blur(cover, 2.7);
  return near.map(
    (value, k) =>
      (0.34 * step(value, 0.12, 0.9) + 0.4 * middle[k] + 0.45 * far[k]) *
      step(edge[k], 0.02, 0.55),
  );
}

function light(first: Float32Array, second: Float32Array) {
  // The first letter passes under the second.
  const around = blur(second, 7),
    [a, b] = [round(first), round(second)];
  const height = blur(
    a.map((value, k) =>
      Math.max(value * (1 - step(around[k], 0.04, 0.3)), b[k]),
    ),
    1.2,
  ).map((value) => value * 0.074);
  const hollow = blur(height, 14),
    crease = blur(height, 4.3);
  const shadow = blur(
    height.map((value, k) => {
      let above = 0;
      for (let d = 3; d < 34; d += 3) {
        const from = k - Math.round(d * 0.78) * size - Math.round(d * 0.63);
        if (from >= 0)
          above = Math.max(
            above,
            height[from] - value - (d / (size / 2)) * 0.75,
          );
      }
      return step(above, 0, 0.02);
    }),
    2.6,
  );
  const pixels = Buffer.alloc((size / 2) ** 2 * 4);
  const [lx, ly, lz] = [-0.466, -0.577, 0.671];
  // Halfway between the light and the eye.
  const [hx, hy, hz] = [-0.255, -0.316, 0.914];
  for (let row = 0; row < size / 2; row++)
    for (let column = 0; column < size / 2; column++) {
      let shade = 0,
        gleam = 0;
      for (const k of [0, 1, size, size + 1].map(
        (corner) => (row * size + column) * 2 + corner,
      )) {
        const sx = (-(height[k + 1] - height[k - 1]) * size) / 4,
          sy = (-(height[k + size] - height[k - size]) * size) / 4,
          length = Math.hypot(sx, sy, 1);
        const facing = (sx * lx + sy * ly + lz) / length,
          shine = Math.max(0, (sx * hx + sy * hy + hz) / length);
        const open = Math.max(
          0.45,
          1 -
            7 * Math.max(0, hollow[k] - height[k]) -
            8.8 * Math.max(0, crease[k] - height[k]),
        );
        const lit =
          ((0.3 + 0.784 * Math.max(0, facing + 0.25)) *
            open *
            (1 - 0.34 * shadow[k])) /
          (0.3 + 0.784 * (lz + 0.25));
        const glow =
          (0.1 * (shine ** 16 - hz ** 16) +
            0.4 * (shine ** 46 - hz ** 46) +
            0.75 * shine ** 200) *
          (1 - 0.6 * shadow[k]);
        shade += Math.max(0, 1 - lit) / 4;
        gleam += (Math.max(0, lit - 1) * 0.3 + Math.max(0, glow)) / 4;
      }
      const dark = Math.min(0.85, shade),
        bright = Math.min(0.85, gleam);
      const alpha = bright + dark * (1 - bright);
      [255, 232, 214, alpha * 255].forEach((value, channel) => {
        pixels[(row * (size / 2) + column) * 4 + channel] =
          channel < 3 ? (alpha ? (value * bright) / alpha : 0) : value;
      });
    }
  return pixels;
}

export async function raisedInitials(first: string, second: string) {
  const [under, over] = await Promise.all(pair(first, second));
  const width = size / 2;
  return sharp(light(under, over), {
    raw: { width, height: width, channels: 4 },
  })
    .webp({ quality: 88, alphaQuality: 95 })
    .toBuffer();
}
