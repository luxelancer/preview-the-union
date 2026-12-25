import { covering, crossing, heart, inHeart, mark } from "@/lib/heart";

/* The menu opens out of the heart on its button. The heart beats once and sends
   out a small heart in the theme's colour, with the paper of the menu inside it.
   That heart floats to the middle of the screen, beats once there, and spreads
   until the paper covers everything. All of it is drawn from one number, the
   time, so the movement can turn back at any moment, and closing is the same
   movement backwards. */
const beat = [0, 330],
  travel = [90, 670],
  // The second beat, in the middle of the screen.
  pause = [590, 840],
  spread = [750, 1410],
  // The paper follows the colour by this much, which leaves an even band.
  after = 80,
  straighten = [650, 1160],
  arrive = 420,
  // How long after its start the name of the current section turns to gold.
  gild = [260, 860];
// A guest wants to get somewhere: it opens at this pace, and closes more
// quickly still.
const out = 1.5,
  back = 2.4;

const between = (low: number, value: number, high: number) =>
  Math.max(low, Math.min(high, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const part = (time: number, [from, to]: number[]) =>
  between(0, (time - from) / (to - from), 1);

// The same curves that a stylesheet names with cubic-bezier.
function curve(x1: number, y1: number, x2: number, y2: number) {
  const along = (a: number, b: number, u: number) =>
    3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (x: number) => {
    if (x <= 0 || x >= 1) return between(0, x, 1);
    let low = 0,
      high = 1;
    for (let i = 0; i < 16; i++) {
      const middle = (low + high) / 2;
      if (along(x1, x2, middle) < x) low = middle;
      else high = middle;
    }
    return along(y1, y2, low);
  };
}
const glide = curve(0.5, 0, 0.18, 1),
  even = curve(0.45, 0, 0.35, 1),
  // Sideways first, then down: together they bend the way to the middle.
  aside = curve(0.36, 0, 0.3, 1),
  fall = curve(0.58, 0, 0.36, 1),
  settle = curve(0.2, 0.76, 0.22, 1);

// The names of the sections, and the line under them in the demo.
const links = "nav a, .drawer-yours";

type Film = { time: number; pose: (time: number) => void };

function film(
  dialog: HTMLDialogElement,
  button: HTMLElement,
  chosen?: Element,
): Film {
  const sheet = dialog.querySelector<HTMLElement>(".drawer-sheet")!,
    wave = dialog.querySelector<SVGPathElement>(".drawer-wave path")!,
    dismiss = dialog.querySelector<HTMLElement>(".dismiss")!,
    icon = dismiss.querySelector("svg")!,
    bars = dismiss.querySelectorAll("path");
  const box = sheet.getBoundingClientRect(),
    symbol = button.querySelector("svg")!,
    place = symbol.getBoundingClientRect(),
    look = getComputedStyle(button),
    shadow = getComputedStyle(symbol).filter;

  // Measured from the corner of the sheet, as are the shapes below.
  const unit = Math.min(place.width, place.height) / 24;
  const home = {
    x: place.left + place.width / 2 + (mark.x - 12) * unit - box.left,
    y: place.top + place.height / 2 + (mark.y - 12) * unit - box.top,
    size: mark.size * unit,
  };
  const middle = { x: box.width / 2, y: box.height / 2 };
  const small = between(46, Math.min(box.width, box.height) * 0.15, 104),
    full = covering(middle.x, middle.y, box.width, box.height) * 1.06;
  // Each moment enlarges it by the same share, which looks even.
  const at = (time: number, late: number, start: number, rest: number) => {
    const way = part(time, travel);
    return {
      x: mix(home.x, middle.x, aside(way)),
      y: mix(home.y, middle.y, fall(way)),
      size:
        start *
        (rest / start) ** even(way) *
        (1 + 0.13 * Math.sin(Math.PI * even(part(time, pause)))) *
        (full / rest) ** glide(part(time - late, spread)),
    };
  };
  const colourAt = (time: number) => at(time, 0, home.size * 0.96, small),
    paperAt = (time: number) => at(time, after, home.size * 0.55, small * 0.64);

  // From when on a heart lies under all of these points.
  const covered = (points: number[][], shape = paperAt) => {
    for (let time = spread[1] + after; time > 0; time -= 16) {
      const { x, y, size } = shape(time);
      if (!points.every(([u, v]) => inHeart((u - x) / size, (v - y) / size)))
        return time;
    }
    return 0;
  };
  const icons = [-7, 7].flatMap((u) =>
    [-7, 7].map((v) => [home.x + u, home.y + v]),
  );
  const onColour = covered(icons, colourAt),
    onPaper = covered(icons);
  const words = document.createRange();
  const names = [...dialog.querySelectorAll<HTMLElement>(links)].map((link) => {
    const name = link.firstElementChild as HTMLElement;
    words.selectNodeContents(name.firstElementChild!);
    const { left, right, top, bottom } = words.getBoundingClientRect();
    // Names below the edge of a short screen arrive with the last visible one.
    const y = Math.min((top + bottom) / 2 - box.top, box.height - 4);
    const start = covered(
      [left, (left + right) / 2, right].map((x) => [x - box.left, y]),
    );
    const current = link.hasAttribute("aria-current");
    return { link, name, current, start: start - 40 };
  });

  return {
    time: Math.max(
      spread[1] + after,
      ...names.map(
        ({ start, current }) => start + (current ? gild[1] : arrive),
      ),
    ),
    pose(time) {
      const outer = colourAt(time),
        inner = paperAt(time);
      wave.setAttribute("d", heart(outer.x, outer.y, outer.size));
      wave.style.opacity = String(part(time, [60, 150]));
      sheet.style.clipPath = `path("${heart(inner.x, inner.y, inner.size)}")`;
      sheet.style.opacity = String(part(time, [170, 290]));
      dialog.style.backgroundColor = `rgb(var(--shade, 24 22 8) / ${(54.9 * even(part(time, [120, 800]))).toFixed(1)}%)`;

      // It draws in, and swells as the heart leaves it.
      const pulse = part(time, beat) * beat[1];
      icon.style.scale = String(
        1 -
          0.16 * Math.sin(Math.PI * part(pulse, [0, 130])) +
          0.2 * Math.sin(Math.PI * part(pulse, [110, 330])),
      );
      crossing(even(part(time, straighten))).forEach((d, i) =>
        bars[i].setAttribute("d", d),
      );
      // It stays clear over the page, then the colour, then the paper.
      dismiss.style.color =
        time < onColour ? look.color : time < onPaper ? "#fffdf6" : "";
      icon.style.filter = time < onColour ? shadow : "";

      for (const { link, name, start, current } of names) {
        // The name a guest has chosen keeps its place while the others leave.
        if (link === chosen) continue;
        const progress = settle(part(time, [start, start + arrive]));
        name.style.opacity = String(part(time, [start, start + arrive * 0.45]));
        name.style.transform = `translateY(${(16 * (1 - progress)).toFixed(2)}px)`;
        if (!current) continue;
        // It arrives like the others, and turns to gold once it is there.
        link.style.transition = "none";
        link.style.setProperty(
          "--gilt",
          even(part(time - start, gild)).toFixed(4),
        );
      }
    },
  };
}

// Leaves the menu as the stylesheet has it.
function clear(dialog: HTMLDialogElement) {
  dialog.style.backgroundColor = "";
  dialog.querySelector(".drawer-wave path")!.removeAttribute("d");
  const moved = [
    "clip-path",
    "opacity",
    "transform",
    "scale",
    "color",
    "filter",
    "transition",
    "--gilt",
  ];
  for (const part of dialog.querySelectorAll<HTMLElement | SVGElement>(
    ".drawer-sheet, .dismiss, .dismiss svg, nav a, nav a span, .drawer-yours span",
  ))
    for (const name of moved) part.style.removeProperty(name);
}

type Run = { film: Film; time: number; frame: number; stop?: () => void };
const running = new WeakMap<HTMLDialogElement, Run>();

// Resolves to false if another movement took over before this one ended.
function play(dialog: HTMLDialogElement, run: Run, pace: number) {
  run.stop?.();
  cancelAnimationFrame(run.frame);
  running.set(dialog, run);
  return new Promise<boolean>((done) => {
    run.stop = () => done(false);
    let last: number | undefined;
    const step = (now: number) => {
      // After a stall it carries on from where it was, without a leap.
      run.time += Math.min(50, now - (last ?? now)) * pace;
      last = now;
      run.time = between(0, run.time, run.film.time);
      run.film.pose(run.time);
      if (pace > 0 ? run.time < run.film.time : run.time > 0)
        run.frame = requestAnimationFrame(step);
      else {
        running.delete(dialog);
        done(true);
      }
    };
    run.film.pose(run.time);
    run.frame = requestAnimationFrame(step);
  });
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A short wait in which a guest sees the chosen name turn to gold.
export const turned = () =>
  still()
    ? Promise.resolve()
    : new Promise<void>((done) => setTimeout(done, 200));

// The close button takes the place of the menu button.
function align(dialog: HTMLDialogElement, button: HTMLElement) {
  const box = button.getBoundingClientRect();
  dialog.style.setProperty("--x", innerWidth - box.right + "px");
  dialog.style.setProperty("--y", Math.max(8, box.top) + "px");
}

export async function openMenu(dialog: HTMLDialogElement, button: HTMLElement) {
  align(dialog, button);
  dialog.showModal();
  if (still()) return;
  const run = { film: film(dialog, button), time: 0, frame: 0 };
  if (await play(dialog, run, out)) clear(dialog);
}
export async function closeMenu(
  dialog: HTMLDialogElement,
  button: HTMLElement,
  chosen?: Element,
) {
  if (!dialog.open) return;
  if (!still()) {
    let run = running.get(dialog);
    if (!run) {
      // The screen may have been turned since the menu opened.
      align(dialog, button);
      const closing = film(dialog, button, chosen);
      run = { film: closing, time: closing.time, frame: 0 };
    }
    if (!(await play(dialog, run, -back))) return;
  }
  dialog.close();
  clear(dialog);
}

// The name under a tap. While the paper is still growing, browsers can take a
// name that already shows for the page behind the menu.
export function nameAt(dialog: HTMLElement, x: number, y: number) {
  return [...dialog.querySelectorAll<HTMLElement>(links)].find((link) => {
    const box = link.getBoundingClientRect();
    return (
      x >= box.left &&
      x <= box.right &&
      y >= box.top &&
      y <= box.bottom &&
      Number(getComputedStyle(link.firstElementChild!).opacity) > 0
    );
  });
}
