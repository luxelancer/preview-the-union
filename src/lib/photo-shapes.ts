import { join } from "node:path";
import sharp from "sharp";
import type { Photo } from "@/config/types";

const known = new Map<string, Promise<number>>();

// Width against height, turned the way the camera held it. The page corrects
// the guess for a file that can't be read once the picture has loaded.
async function measure(src: string) {
  try {
    const { autoOrient } = await sharp(
      join(process.cwd(), "public", src),
    ).metadata();
    return autoOrient.width / autoOrient.height;
  } catch {
    return 3 / 2;
  }
}
export function photoShapes(photos: Photo[] = []) {
  return Promise.all(
    photos.map(({ src }) => {
      if (!known.has(src)) known.set(src, measure(src));
      return known.get(src)!;
    }),
  );
}
