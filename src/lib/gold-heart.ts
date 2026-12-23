/* Two gold lines set out from the sides of the story photograph, cross, and
   draw a heart together. The photograph opens inside it, and the heart grows
   with its gold edge until the whole picture is in view. One canvas lies over
   the photograph for this, and leaves the photograph itself behind. */
import type { Face } from "@/config/types";
import { afterwards } from "./text-motion";

export const heartTime = 3500;
// The picture nearly fills its place, and the words can come out beside it.
export const heartOpen = 2420;
// The heart starts to grow. Until then the edges of its place are empty.
export const heartGrows = 1850;
// When each part of the movement starts and ends.
const drawn = [0, 1400],
  gathered = [1000, 1800],
  filled = [950, 1950],
  grown = [heartGrows, heartTime],
  settled = [950, heartTime];

// The longest that the finished lines wait for a slow connection.
const patience = 2500;
// The melt from the canvas to the photograph.
const melt = 350;
// The size of the heart against the shorter side of the photograph.
const share = 0.33;

type Point = [x: number, y: number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* The same curves that a stylesheet names with cubic-bezier. */
function curve(x1: number, y1: number, x2: number, y2: number) {
  const along = (a: number, b: number, u: number) =>
    3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0,
      high = 1;
    for (let j = 0; j < 20; j++) {
      const middle = (low + high) / 2;
      if (along(x1, x2, middle) < x) low = middle;
      else high = middle;
    }
    return along(y1, y2, low);
  };
}
// The lines come in from outside the picture, already moving.
const pen = curve(0.3, 0.35, 0.3, 1),
  glide = curve(0.5, 0, 0.2, 1);

/* The heart, one unit from its middle to its sides. `side` is 1 for the half on
   the right. */
const half = (side: number, x: number, y: number, size: number) => {
  const p = (u: number, v: number) => `${x + side * u * size} ${y + v * size}`;
  return `C${p(0.2, 0.7)} ${p(1.02, 0.3)} ${p(1.02, -0.36)}C${p(1.02, -0.72)} ${p(0.78, -0.94)} ${p(0.5, -0.94)}C${p(0.27, -0.94)} ${p(0.08, -0.8)} ${p(0, -0.56)}`;
};
function heart(x: number, y: number, size: number) {
  const p = (u: number, v: number) => `${x + u * size} ${y + v * size}`;
  return new Path2D(
    `M${p(0, 0.94)}${half(1, x, y, size)}C${p(-0.08, -0.8)} ${p(-0.27, -0.94)} ${p(-0.5, -0.94)}C${p(-0.78, -0.94)} ${p(-1.02, -0.72)} ${p(-1.02, -0.36)}C${p(-1.02, 0.3)} ${p(-0.2, 0.7)} ${p(0, 0.94)}Z`,
  );
}

// How large the heart has to be to leave no part of the picture uncovered.
function covering(width: number, height: number) {
  const { ctx } = sheet(1, 1);
  const edge: Point[] = [];
  for (let j = 0; j <= 20; j++) {
    const u = j / 20;
    edge.push([width * u, 0], [width * u, height]);
    edge.push([0, height * u], [width, height * u]);
  }
  let low = 0,
    high = 20 * Math.max(width, height);
  while (high - low > 1) {
    const size = (low + high) / 2,
      path = heart(width / 2, height / 2, size);
    if (edge.every(([x, y]) => ctx.isPointInPath(path, x, y))) high = size;
    else low = size;
  }
  return high;
}

function sheet(width: number, height: number, density = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  return { canvas, ctx: canvas.getContext("2d")! };
}

// The line from one side of the picture: in along the foot of the heart, through
// its tip, and up around the half across from where it came.
function thread(side: number, width: number, height: number, size: number) {
  const x = width / 2,
    y = height / 2;
  const p = (u: number, v: number) => `${x + side * u * size} ${y + v * size}`;
  const far = width / 2 / size;
  const drop = Math.min(1.16, (height / 2 / size) * 0.92);
  const tail = `M${p(far + 0.05, drop - 0.42)}C${p(far * 0.62, drop - 0.5)} ${p(0.26, 1.25)} ${p(0, 0.94)}`;
  const whole = tail + half(-side, x, y, size);
  const measure = (d: string) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    return path.getTotalLength();
  };
  return {
    path: new Path2D(whole),
    length: measure(whole),
    tail: measure(tail),
  };
}

export function drawHeart(
  photo: HTMLImageElement,
  delay: number,
  faces: Face[] = [],
) {
  const { width, height } = photo.getBoundingClientRect();
  const density = Math.min(2, Math.max(1, window.devicePixelRatio));
  const { canvas, ctx } = sheet(width, height, density);
  canvas.className = "gold-heart";
  canvas.ariaHidden = "true";

  const x = width / 2,
    y = height / 2;
  const size = Math.min(width, height) * share;
  const enough = covering(width, height),
    // It leaves at speed, and slows down once its edge is out of sight.
    full = enough * 1.15;
  const threads = [-1, 1].map((side) => thread(side, width, height, size));

  const theme = getComputedStyle(photo);
  const gold = ctx.createLinearGradient(x - size, y - size, x + size, y + size);
  gold.addColorStop(0, theme.getPropertyValue("--knot-dark"));
  gold.addColorStop(0.5, theme.getPropertyValue("--knot-light"));
  gold.addColorStop(1, theme.getPropertyValue("--knot-dark"));
  const weight = Math.max(1.6, size / 120);

  // The middle of the couple, which the heart holds first. Without marked faces
  // it is a little above the middle of the picture.
  const middle: Point = faces.length
    ? [
        faces.reduce((sum, [across]) => sum + across, 0) / faces.length,
        faces.reduce((sum, [, down]) => sum + down, 0) / faces.length,
      ]
    : [0.5, 0.36];
  const spread =
    Math.max(...faces.map(([across]) => across)) -
    Math.min(...faces.map(([across]) => across));
  const [atX, atY] = theme.objectPosition.split(" ").map(parseFloat);

  // The picture as the page frames it, once `rest` is 1.
  function shoot(rest: number) {
    const { naturalWidth, naturalHeight } = photo;
    if (!naturalWidth) return;
    const scale = Math.max(width / naturalWidth, height / naturalHeight);
    const w = naturalWidth * scale,
      h = naturalHeight * scale;
    const left = ((width - w) * atX) / 100,
      top = ((height - h) * atY) / 100;
    // Close enough for the faces to fill the heart, side by side.
    const close =
      faces.length > 1
        ? Math.min(1.35, Math.max(1.05, (1.23 * size) / (spread * w)))
        : 1.2;
    const zoom = mix(close, 1, rest);
    const place = (
      start: number,
      end: number,
      part: number,
      own: number,
      room: number,
    ) => {
      const from = mix(start, end + part * own, rest) - part * own * zoom;
      return Math.min(0, Math.max(room - own * zoom, from));
    };
    ctx.drawImage(
      photo,
      place(x, left, middle[0], w, width),
      place(y - size * 0.24, top, middle[1], h, height),
      w * zoom,
      h * zoom,
    );
  }

  let covered = false;
  function pose(share: number) {
    const time = share * heartTime;
    const part = ([from, to]: number[], ease = glide) =>
      ease((time - from) / (to - from));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.imageSmoothingQuality = "high";
    ctx.lineWidth = weight;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = gold;

    const growth = part(grown),
      // Each moment enlarges it by the same share, which looks even.
      now = size * (full / size) ** growth;
    const inside = now * part(filled);
    if (inside > 0.5) {
      ctx.save();
      if (now < enough) ctx.clip(heart(x, y, inside));
      shoot(part(settled));
      ctx.restore();
    }
    if (growth > 0) {
      if (now < enough) ctx.stroke(heart(x, y, now));
    } else
      for (const { path, length, tail } of threads) {
        const from = tail * part(gathered),
          to = length * part(drawn, pen);
        if (to - from < 0.5) continue;
        ctx.setLineDash([to - from, length * 2]);
        // Counted from the end of the gap, because Safari has no negative
        // offsets.
        ctx.lineDashOffset = to - from + length * 2 - from;
        ctx.stroke(path);
        ctx.setLineDash([]);
      }
    // From here the menu button lies over a photograph.
    if (!covered && now >= enough) {
      covered = true;
      canvas.dataset.covers = "";
      document.dispatchEvent(new Event("viewchange"));
    }
  }

  photo.after(canvas);
  const timing = { duration: heartTime, delay, fill: "backwards" as const };
  // It changes nothing itself. The drawing follows its clock, and so keeps pace
  // with the words.
  const clock = canvas.animate(null, timing);
  const movements = [clock, photo.animate({ opacity: [0, 0] }, timing)];
  // The lines need no picture. Without it they stop just before it would open.
  let ready = photo.complete,
    held = false;
  let frame = 0;
  function draw() {
    if (
      !ready &&
      !held &&
      clock.playState === "running" &&
      Number(clock.currentTime) >= delay + filled[0]
    ) {
      held = true;
      movements.forEach((movement) => movement.pause());
    }
    pose(clock.effect?.getComputedTiming().progress ?? 1);
    frame = requestAnimationFrame(draw);
  }
  draw();

  const loaded = photo.complete;
  photo.loading = "eager";
  // Unpacked ahead of time, it does not hold up the frame that first shows it.
  const unpacked = photo.decode().then(
    () => true,
    () => false,
  );
  if (!loaded)
    void Promise.race([
      unpacked,
      new Promise<boolean>((done) =>
        setTimeout(done, delay + filled[0] + patience, false),
      ),
    ]).then((shows) => {
      ready = true;
      for (const movement of movements)
        // Without a picture, the section simply shows what it has.
        if (!shows) movement.finish();
        else if (movement.playState === "paused") movement.play();
    });
  afterwards(movements, delay + heartTime + (loaded ? 0 : patience), () => {
    cancelAnimationFrame(frame);
    const gone = () => {
      canvas.remove();
      document.dispatchEvent(new Event("viewchange"));
    };
    // After a turn of the screen it no longer fits.
    if (Math.abs(photo.clientWidth - width) > 1) gone();
    else
      canvas
        .animate({ opacity: [1, 0] }, { duration: melt, fill: "forwards" })
        .finished.then(gone, gone);
  });
  return movements;
}

// The time until the picture nearly fills its place.
export function untilOpen([clock]: Animation[]) {
  if (!clock || clock.playState === "finished") return 0;
  const { delay = 0 } = clock.effect!.getTiming();
  return Math.max(0, delay + heartOpen - Number(clock.currentTime ?? 0));
}
