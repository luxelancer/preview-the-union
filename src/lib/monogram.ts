import sharp from "sharp";
import { blur, cells, pair, size, step } from "./relief";

// The couple's initials for an opening without a photograph: pressed up from
// the paper, and either gilded or left plain. Unlike the letters on the wax,
// these carry their own shadow. Lit from the upper left, like the seal.
export type Finish = "gilt" | "plain";

const light = [-0.47, -0.6, 0.65];
// Halfway between the light and the eye.
const gleam = [-0.26, -0.33, 0.908];
// From the shaded side of the gold to its brightest edge.
const gold = [
  [84, 54, 22],
  [185, 138, 78],
  [234, 207, 150],
  [255, 245, 220],
];
const cream = [255, 243, 222];
// How far a stroke is rounded, and how tall it stands, in cells.
const unit = 3.2;

const swell = (cover: Float32Array) => {
  const edge = blur(cover, 0.7 * unit),
    middle = blur(cover, 2.2 * unit),
    far = blur(cover, 4.5 * unit);
  return edge.map(
    (value, k) =>
      unit * (2 * step(value, 0.1, 0.9) + 3.2 * middle[k] + 3.4 * far[k]),
  );
};

function shadowOf(height: Float32Array) {
  const shadow = new Float32Array(cells);
  for (let near = 2; near < 13; near++) {
    const reach = near * 1.1 * unit;
    const back = Math.floor(reach * 0.8) * size + Math.floor(reach * 0.63);
    for (let k = back; k < cells; k++)
      shadow[k] = Math.max(
        shadow[k],
        height[k - back] - height[k] - reach * 0.72,
      );
  }
  return blur(
    shadow.map((value) => step(value, 0, 2.2 * unit)),
    1.3 * unit,
  );
}

export async function monogram(first: string, second: string, finish: Finish) {
  const [a, b] = await Promise.all(pair(first, second));
  // The first letter passes under the second.
  const around = blur(b, 1.8 * unit);
  const clear = around.map((value) => 1 - step(value, 0.03, 0.35));
  const [under, over] = [swell(a), swell(b)];
  const height = blur(
    under.map((value, k) => Math.max(value * clear[k], over[k])),
    0.5 * unit,
  );
  const shadow = shadowOf(height),
    hollow = blur(height, 5 * unit);
  const pixels = Buffer.alloc(cells * 4);
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const k = y * size + x;
      const dx = (height[k - 1] - height[k + 1]) / 2,
        dy = (height[k - size] - height[k + size]) / 2,
        length = Math.hypot(dx, dy, 1);
      const [nx, ny, nz] = [dx / length, dy / length, 1 / length];
      const facing = nx * light[0] + ny * light[1] + nz * light[2],
        shine = Math.max(0, nx * gleam[0] + ny * gleam[1] + nz * gleam[2]);
      const crease = Math.min(
        1,
        Math.max(0, (hollow[k] - height[k]) / (5 * unit)),
      );
      const lit =
        ((0.42 + 0.9 * Math.max(0, facing)) / (0.42 + 0.9 * light[2])) *
        (1 - 0.5 * shadow[k]) *
        (1 - 0.55 * crease);
      // The paper's own light and shade, as cream or black over it.
      const dark = 0.95 * Math.max(0, 1 - lit);
      const raised = height[k] > 0.4 * unit ? 1 - shadow[k] : 0;
      const bright = Math.min(
        0.9,
        Math.max(0, lit - 1) * (finish === "plain" ? 1.3 : 0.42) +
          0.16 * shine ** 40 * raised,
      );
      const paper = 1 - (1 - dark) * (1 - bright);
      // Gold covers the letters alone.
      const letter =
        finish === "gilt"
          ? step(Math.max(a[k] * clear[k], b[k]), 0.25, 0.75)
          : 0;
      const tone =
        3 *
        Math.min(
          0.999,
          Math.max(
            0,
            0.52 +
              0.72 * (nx * light[0] + ny * light[1]) +
              0.13 * Math.sin((x * 0.7 + y) / (38 * unit)),
          ),
        );
      const from = Math.floor(tone);
      const alpha = letter + paper * (1 - letter);
      if (alpha < 0.006) continue;
      for (let channel = 0; channel < 3; channel++) {
        const metal =
          (gold[from][channel] +
            (gold[from + 1][channel] - gold[from][channel]) * (tone - from)) *
          (1 - 0.35 * shadow[k]);
        pixels[k * 4 + channel] =
          (metal * letter + cream[channel] * bright * (1 - letter)) / alpha;
      }
      pixels[k * 4 + 3] = alpha * 255;
    }
  return sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 88, alphaQuality: 95 })
    .toBuffer();
}
