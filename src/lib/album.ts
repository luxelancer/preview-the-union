import { expected, reached, rewound, type Arrival } from "./scenes";

// The album hangs as one wall of uncropped photographs. A view of the wall
// moves in on one of them, across to the next and back again.
type Box = { x: number; y: number; w: number; h: number };
type View = { x: number; y: number; z: number };
// -1 stands for the whole wall.
export const WHOLE = -1;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => t * t * (3 - 2 * t);
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

function curve(a: number, b: number, c: number, d: number) {
  const at = (p: number, q: number, t: number) =>
    3 * (1 - t) * (1 - t) * t * p + 3 * (1 - t) * t * t * q + t * t * t;
  return (x: number) => {
    let low = 0,
      high = 1;
    for (let i = 0; i < 20; i++) {
      const t = (low + high) / 2;
      if (at(a, c, t) < x) low = t;
      else high = t;
    }
    return x <= 0 ? 0 : x >= 1 ? 1 : at(b, d, (low + high) / 2);
  };
}
const drawBack = curve(0.6, 0.02, 0.1, 1),
  moveIn = curve(0.5, 0.02, 0.12, 1),
  moveAcross = curve(0.42, 0.03, 0.16, 1),
  settle = curve(0.2, 0.78, 0.2, 1);

// Splits the photographs, in their order, into rows of nearly equal length.
function rowsOf(ratios: number[], rows: number) {
  const n = ratios.length,
    share = sum(ratios) / rows;
  // cost[k][j] is the best way to hang the first j photographs in k rows.
  const cost = Array.from({ length: rows + 1 }, () =>
    Array<number>(n + 1).fill(Infinity),
  );
  const from = cost.map((row) => row.map(() => 0));
  cost[0][0] = 0;
  for (let k = 1; k <= rows; k++)
    for (let j = k; j <= n; j++)
      for (let i = k - 1; i < j; i++) {
        const c = cost[k - 1][i] + (sum(ratios.slice(i, j)) - share) ** 2;
        if (c < cost[k][j]) {
          cost[k][j] = c;
          from[k][j] = i;
        }
      }
  const out: [number, number][] = [];
  for (let k = rows, j = n; k > 0; j = from[k--][j])
    out.unshift([from[k][j], j]);
  return out;
}

// Finds the number of rows whose height comes closest to the goal. Too tall a
// wall is made smaller and centred, so that no photograph is ever cropped.
export function hang(ratios: number[], width: number, goal: number, gap = 10) {
  let best: { boxes: Box[]; height: number; cost: number } | undefined;
  for (let rows = 1; rows <= ratios.length; rows++) {
    let y = 0;
    const boxes: Box[] = [];
    for (const [i, j] of rowsOf(ratios, rows)) {
      const row = ratios.slice(i, j),
        h = (width - gap * (row.length - 1)) / sum(row);
      let x = 0;
      for (const ratio of row) {
        boxes.push({ x, y, w: h * ratio, h });
        x += h * ratio + gap;
      }
      y += h + gap;
    }
    const full = y - gap,
      fit = Math.min(1, (goal * 1.12) / full),
      height = full * fit;
    const cost = Math.abs(height - goal) / goal + (1 - fit) * 1.5;
    if (best && best.cost <= cost) continue;
    best = {
      cost,
      height,
      boxes: boxes.map((box) => ({
        x: box.x * fit + (width * (1 - fit)) / 2,
        y: box.y * fit,
        w: box.w * fit,
        h: box.h * fit,
      })),
    };
  }
  return best!;
}

// On an upright phone or tablet the rows would be small, so two wide photographs
// may also stand one above the other beside a third. This fills as much of the
// height as it can and keeps the photographs close to one size.
export function pack(
  ratios: number[],
  width: number,
  limit: number,
  gap: number,
) {
  // A row of photographs. The two from `pair` on stand one above the other.
  const row = (from: number, to: number, pair = -1) => {
    const columns: number[][] = [];
    for (let i = from; i < to; i++) columns.push(i === pair ? [i, ++i] : [i]);
    // How much wider each column gets as the row gets taller.
    const grows = columns.map(
      (list) => 1 / sum(list.map((i) => 1 / ratios[i])),
    );
    const lost = sum(columns.map((list, c) => (list.length - 1) * grows[c]));
    const h = (width - gap * (columns.length - 1 - lost)) / sum(grows);
    const boxes: Box[] = [];
    let x = 0;
    columns.forEach((list, c) => {
      const w = (h - gap * (list.length - 1)) * grows[c];
      let y = 0;
      for (const i of list) {
        boxes.push({ x, y, w, h: w / ratios[i] });
        y += w / ratios[i] + gap;
      }
      x += w + gap;
    });
    return { boxes, h };
  };
  const n = ratios.length;
  const rows = ratios.map((_, from) => {
    const list: { to: number; boxes: Box[]; h: number }[] = [];
    for (let to = from + 1; to <= Math.min(n, from + 4); to++) {
      list.push({ to, ...row(from, to) });
      if (to - from > 2)
        for (let pair = from; pair < to - 1; pair++)
          if (ratios[pair] >= 1 && ratios[pair + 1] >= 1)
            list.push({ to, ...row(from, to, pair) });
    }
    return list;
  });
  // ways[i] holds the best way to hang the photographs from i on, for each
  // height in hundredths of the limit.
  type Way = { cost: number; height: number; boxes?: Box[]; next?: Way };
  const size = (width * limit) / n;
  const ways: Way[][] = [];
  ways[n] = [{ cost: 0, height: -gap }];
  for (let i = n - 1; i >= 0; i--) {
    ways[i] = [];
    for (const { to, boxes, h } of rows[i]) {
      const uneven = sum(
        boxes.map((box) => Math.log((box.w * box.h) / size) ** 2),
      );
      ways[to].forEach((next) => {
        const height = h + gap + next.height,
          cost = uneven + next.cost,
          at = Math.round((height / limit) * 100);
        if (height <= limit * 1.12 && !(ways[i][at]?.cost <= cost))
          ways[i][at] = { cost, height, boxes, next };
      });
    }
  }
  let best: Way | undefined,
    least = Infinity;
  ways[0].forEach((way) => {
    const cost = way.cost / n + Math.abs(1 - way.height / limit);
    if (cost < least) [best, least] = [way, cost];
  });
  if (best) {
    // A wall that is a little too tall is made smaller and centred.
    const fit = Math.min(1, limit / best.height),
      side = (width * (1 - fit)) / 2;
    const hung: Box[] = [];
    let top = 0;
    for (let way = best; way.next; way = way.next) {
      for (const { x, y, w, h } of way.boxes!)
        hung.push({
          x: side + x * fit,
          y: (top + y) * fit,
          w: w * fit,
          h: h * fit,
        });
      top += way.height - way.next.height;
    }
    return { boxes: hung, height: best.height * fit };
  }
  return hang(ratios, width, limit / 1.12, gap);
}

// Steps back a little on a long way across, as the eye does.
function between(a: View, b: View, t: number, width: number): View {
  const near = a.z > 1.01 && b.z > 1.01;
  const far = (Math.hypot(a.x - b.x, a.y - b.y) * Math.min(a.z, b.z)) / width;
  const back = near ? Math.min(0.5, far * 0.34) : 0;
  const z = Math.exp(
    mix(Math.log(a.z), Math.log(b.z), t) - back * Math.sin(Math.PI * t),
  );
  // Moving in, the photograph keeps to a straight path on the screen.
  const zooms = !near && Math.abs(b.z - a.z) > 0.02 * b.z;
  const q = zooms ? (1 / z - 1 / a.z) / (1 / b.z - 1 / a.z) : t;
  return { x: mix(a.x, b.x, q), y: mix(a.y, b.y, q), z };
}

export class Album {
  index = WHOLE;
  private buttons: HTMLButtonElement[];
  private boxes: Box[] = [];
  private zooms: number[] = [];
  private light: number[];
  private view: View = { x: 0, y: 0, z: 1 };
  private width = 0;
  private height = 0;
  // How far down the wall a close photograph is centred.
  private level = 0;
  private frame = 0;
  private phase: "waiting" | "arriving" | "ready" = "ready";
  private dragged = false;
  private reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  private listeners = new AbortController();
  private size: ResizeObserver;
  private nearby?: IntersectionObserver;
  private seen?: IntersectionObserver;

  constructor(
    private wall: HTMLElement,
    private ratios: number[],
    private on: {
      change: (index: number) => void;
      near: () => void;
      arrive: (done: boolean) => void;
    },
  ) {
    this.buttons = [...wall.querySelectorAll("button")];
    this.light = this.buttons.map(() => 1);
    this.lay();
    if (!this.reduced.matches && "IntersectionObserver" in window) this.wait();
    this.size = new ResizeObserver(() => {
      if (wall.clientWidth !== this.width) this.refit();
    });
    this.size.observe(wall);
    this.correctShapes();
    this.followTouch();
    const { signal } = this.listeners;
    // A guest who reaches it with the keyboard needs the whole wall at once.
    wall.addEventListener(
      "focusin",
      () => {
        if (this.phase === "waiting") {
          this.arrived();
          this.rest();
        }
      },
      { signal },
    );
    // For a guest who comes back to the whole wall, it plays once more.
    wall.addEventListener(
      rewound,
      () => {
        if (this.phase === "ready" && this.index === WHOLE) this.wait();
      },
      { signal },
    );
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.listeners.abort();
    this.size.disconnect();
    this.nearby?.disconnect();
    this.seen?.disconnect();
    delete this.wall.dataset.ready;
    this.wall.removeAttribute("style");
    this.buttons.forEach((button) => button.removeAttribute("style"));
  }

  // The wall fills the section from edge to edge, so photographs can pass out
  // of it, and keeps one height whatever it shows.
  private lay() {
    const { wall } = this;
    wall.dataset.ready = "";
    const width = (this.width = wall.clientWidth);
    const edge = parseFloat(getComputedStyle(wall).paddingLeft);
    const inner = Math.min(width - 2 * edge, 1800);
    const gap = Math.min(12, Math.max(5, width * 0.007));
    const upright = width <= 900 && window.innerHeight > width;
    let hung: { boxes: Box[]; height: number }, least: number;
    if (upright) {
      // The whole wall still fits on the screen.
      const limit = Math.min(width * 1.8, window.innerHeight * 0.84);
      hung = pack(this.ratios, inner, limit, gap);
      least = Math.min(width * (width <= 680 ? 1.1 : 0.8), limit);
    } else {
      const goal = Math.min(
        width <= 680
          ? width * (this.ratios.length > 12 ? 1.2 : 1.1)
          : Math.min(width * (width <= 1024 ? 0.68 : 0.42), 860),
        // Leaves room for the heading and the caption on a low screen.
        Math.max(window.innerHeight * 0.74, 230),
      );
      hung = hang(this.ratios, inner, goal, gap);
      least = goal * 0.86;
    }
    const { boxes, height } = hung;
    // A close photograph needs some height even if the wall is low.
    this.height = Math.max(height, least);
    this.level = this.height / 2;
    this.boxes = boxes.map((box) => ({
      ...box,
      x: box.x + (width - inner) / 2,
      y: box.y + (this.height - height) / 2,
    }));
    wall.style.height = this.height + "px";
    this.zooms = this.boxes.map(({ w, h }) =>
      Math.min(width / w, this.height / h),
    );
    // Each photograph is laid out at its largest and made smaller from there,
    // so it stays sharp when the view comes close.
    this.boxes.forEach(({ w, h }, i) => {
      const { style } = this.buttons[i];
      style.width = w * this.zooms[i] + "px";
      style.height = h * this.zooms[i] + "px";
    });
    this.rest();
  }
  private refit() {
    cancelAnimationFrame(this.frame);
    if (this.phase === "arriving") this.arrived();
    this.lay();
    if (this.phase === "waiting") this.look(this.first());
  }
  private correctShapes() {
    this.wall.querySelectorAll("img").forEach((img, i) => {
      const check = () => {
        const ratio = img.naturalWidth / img.naturalHeight;
        if (!ratio || Math.abs(ratio / this.ratios[i] - 1) < 0.03) return;
        this.ratios = this.ratios.map((r, j) => (j === i ? ratio : r));
        this.refit();
      };
      if (img.complete) check();
      img.addEventListener("load", check, { signal: this.listeners.signal });
    });
  }

  private target(index: number): View {
    if (index === WHOLE) return { x: this.width / 2, y: this.height / 2, z: 1 };
    const { x, y, w, h } = this.boxes[index],
      z = this.zooms[index],
      half = (h * z) / 2;
    const level = Math.max(half, Math.min(this.height - half, this.level));
    return {
      x: x + w / 2,
      y: y + h / 2 - (level - this.height / 2) / z,
      z,
    };
  }
  // With the wall partly off the screen, a photograph opens in the part a
  // guest can see.
  private aim() {
    const { top } = this.wall.getBoundingClientRect(),
      from = Math.max(0, -top),
      to = Math.min(this.height, window.innerHeight - top);
    this.level = to > from ? (from + to) / 2 : this.height / 2;
  }
  // Close enough to the first photograph for it to fill the wall.
  private first(): View {
    const { w, h } = this.boxes[0];
    const z = Math.max(this.width / w, this.height / h) * 1.02;
    return { ...this.target(0), z };
  }
  private lit(index: number) {
    return this.boxes.map((_, i) =>
      index === WHOLE || i === index ? 1 : 0.16,
    );
  }
  private look(view: View) {
    this.view = view;
    this.boxes.forEach((box, i) => {
      const { style } = this.buttons[i];
      const x = this.width / 2 + (box.x - view.x) * view.z,
        y = this.height / 2 + (box.y - view.y) * view.z;
      const shows =
        x < this.width &&
        y < this.height &&
        x + box.w * view.z > 0 &&
        y + box.h * view.z > 0;
      // The chosen photograph may take the focus before it comes into view.
      style.visibility = shows || i === this.index ? "visible" : "hidden";
      if (!shows) return;
      const scale = view.z / this.zooms[i];
      style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      style.opacity = String(this.light[i]);
    });
  }
  private rest() {
    this.light = this.lit(this.index);
    this.look(this.target(this.index));
    delete this.wall.dataset.moving;
    this.boxes.forEach((_, i) =>
      this.buttons[i].style.setProperty(
        "--scale",
        String(this.view.z / this.zooms[i]),
      ),
    );
    this.report();
  }
  // The menu button may lie over the wall and takes its colour from it.
  private report() {
    document.dispatchEvent(new Event("viewchange"));
  }

  private animate(
    ms: number,
    draw: (progress: number) => void,
    done = () => this.rest(),
  ) {
    cancelAnimationFrame(this.frame);
    this.wall.dataset.moving = "";
    let elapsed = 0,
      last = 0;
    const step = (now: number) => {
      // A slow frame holds the movement back instead of making it jump.
      elapsed += last ? Math.min(now - last, 100) : 0;
      last = now;
      const progress = Math.min(1, elapsed / ms);
      draw(progress);
      if (progress < 1) this.frame = requestAnimationFrame(step);
      else done();
    };
    this.frame = requestAnimationFrame(step);
  }

  private choose(index: number) {
    if (index === this.index) return;
    this.index = index;
    this.on.change(index);
  }
  go(index: number) {
    const from = this.index;
    if (index === from || this.buttons.length < 2) return;
    if (this.phase !== "ready") this.arrived();
    this.choose(index);
    this.aim();
    if (this.reduced.matches) return this.rest();
    const start = this.view,
      end = this.target(index),
      light = this.light,
      lit = this.lit(index);
    const across = from !== WHOLE && index !== WHOLE;
    const far = Math.hypot(start.x - end.x, start.y - end.y);
    this.animate(
      across ? Math.min(1150, Math.max(800, 760 + far * 0.35)) : 1050,
      (p) => {
        const t = (across ? moveAcross : moveIn)(p);
        const shade = smooth(clamp(t * 1.15));
        this.light = light.map((v, i) => mix(v, lit[i], shade));
        this.look(between(start, end, t, this.width));
      },
    );
  }
  // From the last photograph the way on leads back to the whole wall.
  step(by: 1 | -1) {
    const n = this.buttons.length + 1;
    this.go(((this.index + 1 + by + n) % n) - 1);
  }
  press(index: number) {
    if (this.dragged) return;
    this.go(index === this.index ? WHOLE : index);
  }
  focus(index: number) {
    const button = this.buttons[index];
    button.style.visibility = "visible";
    button.focus({ preventScroll: true });
  }

  // The first look: close to one photograph, then back until all are in view.
  private wait() {
    this.phase = "waiting";
    this.on.arrive(false);
    this.look(this.first());
    const { signal } = this.listeners;
    const near = () => {
      this.nearby?.disconnect();
      this.on.near();
    };
    this.nearby = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && near(),
      { rootMargin: "120% 0px" },
    );
    this.nearby.observe(this.wall);
    this.seen = new IntersectionObserver(
      (entries) => {
        // A busy page hands over several looks at once.
        const enough = entries.some(
          ({ intersectionRect, boundingClientRect }) =>
            intersectionRect.height >=
            Math.min(boundingClientRect.height, window.innerHeight) * 0.45,
        );
        // Its section says when, so that it follows the title.
        if (!enough || expected(this.wall)) return;
        this.seen?.disconnect();
        near();
        this.arrive();
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    this.seen.observe(this.wall);
    this.wall.addEventListener(
      reached,
      (event) => {
        this.seen?.disconnect();
        near();
        const { delay, still } = (event as CustomEvent<Arrival>).detail;
        if (!still) void this.arrive(delay);
        else if (this.phase === "waiting") {
          this.arrived();
          this.rest();
        }
      },
      { signal, once: true },
    );
  }
  private async arrive(delay = 0) {
    const due = performance.now();
    const loaded = [...this.wall.querySelectorAll("img")].map((img) =>
      img.decode().catch(() => {}),
    );
    // A slow connection doesn't hold it back for long.
    await Promise.race([
      Promise.all(loaded),
      new Promise((done) => setTimeout(done, 1500)),
    ]);
    await new Promise((done) =>
      setTimeout(done, due + delay - performance.now()),
    );
    if (this.phase !== "waiting" || this.listeners.signal.aborted) return;
    this.phase = "arriving";
    const start = this.first(),
      end = this.target(WHOLE);
    this.animate(
      2300,
      (p) => {
        this.look(between(start, end, drawBack(p), this.width));
        if (p > 0.66) this.on.arrive(true);
      },
      () => {
        this.arrived();
        this.rest();
      },
    );
  }
  private arrived() {
    this.phase = "ready";
    this.nearby?.disconnect();
    this.seen?.disconnect();
    this.on.near();
    this.on.arrive(true);
  }

  // Close up, a sideways swipe carries the view to the next photograph.
  private followTouch() {
    const { wall } = this,
      { signal } = this.listeners;
    let drag:
      | { x: number; last: number; time: number; speed: number; to?: number }
      | undefined;
    let pulling = false,
      home: View;
    wall.addEventListener(
      "pointerdown",
      (e) => {
        this.dragged = false;
        if (e.button || !e.isPrimary || this.index === WHOLE) return;
        drag = { x: e.clientX, last: e.clientX, time: e.timeStamp, speed: 0 };
        pulling = false;
      },
      { signal },
    );
    wall.addEventListener(
      "pointermove",
      (e) => {
        if (!drag || !e.isPrimary) return;
        const dx = e.clientX - drag.x;
        if (!pulling) {
          if (Math.abs(dx) < 7) return;
          pulling = this.dragged = true;
          cancelAnimationFrame(this.frame);
          wall.dataset.moving = "";
          wall.setPointerCapture(e.pointerId);
          home = this.target(this.index);
        }
        const time = e.timeStamp - drag.time;
        if (time > 0) {
          drag.speed = mix(drag.speed, (e.clientX - drag.last) / time, 0.5);
          drag.last = e.clientX;
          drag.time = e.timeStamp;
        }
        const next = this.index + (dx < 0 ? 1 : -1),
          exists = next in this.boxes;
        drag.to = exists ? next : undefined;
        // Past either end the view gives a little and comes back.
        const t =
          clamp(Math.abs(dx) / (this.width * 0.9)) * (exists ? 1 : 0.12);
        const end = exists
          ? this.target(next)
          : { ...home, x: home.x - (Math.sign(dx) * this.width) / home.z };
        if (exists) {
          const from = this.lit(this.index),
            to = this.lit(next);
          this.light = from.map((v, i) => mix(v, to[i], smooth(t)));
        }
        this.look(between(home, end, t, this.width));
      },
      { signal },
    );
    const release = (e: PointerEvent) => {
      if (!drag || !e.isPrimary) return;
      const { x, time, speed, to } = drag;
      drag = undefined;
      if (!pulling) return;
      pulling = false;
      const dx = e.clientX - x;
      const quick =
        e.timeStamp - time < 90 &&
        Math.abs(speed) > 0.4 &&
        Math.sign(speed) === Math.sign(dx);
      const goes =
        e.type === "pointerup" &&
        to !== undefined &&
        (quick || Math.abs(dx) > this.width * 0.28);
      if (goes) this.choose(to);
      if (this.reduced.matches) return this.rest();
      const start = this.view,
        end = this.target(this.index),
        light = this.light,
        lit = this.lit(this.index);
      this.animate(620, (p) => {
        const t = settle(p);
        this.light = light.map((v, i) => mix(v, lit[i], t));
        this.look({
          x: mix(start.x, end.x, t),
          y: mix(start.y, end.y, t),
          z: Math.exp(mix(Math.log(start.z), Math.log(end.z), t)),
        });
      });
    };
    wall.addEventListener("pointerup", release, { signal });
    wall.addEventListener("pointercancel", release, { signal });
  }
}
