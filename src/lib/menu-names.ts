// How the names in the menu follow its gold rim. Each one enters a little to
// the right as the rim passes, and settles behind it as if on a soft spring, so
// the list takes the curve of the circle before it straightens.
export type Circle = {
  // The middle of the circle and its full size, measured from the dialog.
  x: number;
  y: number;
  radius: number;
  time: number;
  curve: [number, number, number, number];
};
const step = 16;
// The last names come to rest this long after the circle has opened.
const after = 200;

// Progress of a cubic-bezier() curve at a moment from 0 to 1.
function progress([a, b, c, d]: Circle["curve"], at: number) {
  const point = (p: number, q: number, s: number) =>
    3 * p * s * (1 - s) ** 2 + 3 * q * s * s * (1 - s) + s ** 3;
  let low = 0,
    high = 1;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (point(a, c, middle) < at) low = middle;
    else high = middle;
  }
  return point(b, d, low);
}
// A spring that settles without swinging past. Strength is per millisecond.
function spring(place: number, strength: number) {
  let pace = 0;
  return (target: number) => {
    for (let i = 0; i < step; i++) {
      pace += strength ** 2 * (target - place) - 2 * strength * pace;
      place += pace;
    }
    return place;
  };
}
const between = (low: number, value: number, high: number) =>
  Math.max(low, Math.min(high, value));

export function followRim(dialog: HTMLElement, circle: Circle, stay?: Element) {
  const box = dialog.getBoundingClientRect();
  const total = circle.time + after;
  const radii: number[] = [];
  for (let ms = 0; ms <= total; ms += step)
    radii.push(
      circle.radius * progress(circle.curve, Math.min(1, ms / circle.time)),
    );
  const links = [...dialog.querySelectorAll("nav a")].filter(
    // The name a guest has chosen keeps its place while the others leave.
    (link) => link !== stay,
  );
  // All are measured before any moves.
  const rows = links.map((link) => ({
    link,
    place: link.getBoundingClientRect(),
  }));
  return rows.flatMap(({ link, place }) => {
    const left = place.left - box.left,
      right = place.right - box.left,
      reach = Math.min(130, place.width * 0.32);
    // Names below the edge of a short screen arrive with the last visible one.
    const drop = Math.min(
      Math.abs((place.top + place.bottom) / 2 - box.top - circle.y),
      box.height - circle.y,
    );
    const name = spring(left + reach, 0.0135),
      line = spring(right, 0.024);
    let seen = 0;
    const names: Keyframe[] = [],
      lines: Keyframe[] = [];
    radii.forEach((radius, i) => {
      const rim =
        radius > drop
          ? circle.x - Math.sqrt(radius ** 2 - drop ** 2)
          : Infinity;
      if (rim < left + reach + 40) seen = Math.min(1, seen + step / 190);
      // What is left of the movement fades out, so nothing jumps at the end.
      const rest = Math.min(1, ((radii.length - 1 - i) * step) / after);
      const shift = name(between(left, rim + 16, left + reach)) - left,
        gap = line(between(left, rim, right)) - left;
      names.push({
        opacity: seen,
        transform: `translateX(${(shift * rest).toFixed(2)}px)`,
      });
      lines.push({
        transform: `scaleX(${(1 - (gap * rest) / place.width).toFixed(4)})`,
      });
    });
    const timing: KeyframeAnimationOptions = { duration: total, fill: "both" };
    return [
      link.firstElementChild!.animate(names, timing),
      link.animate(lines, { ...timing, pseudoElement: "::after" }),
    ];
  });
}

// The name under a tap. While the circle is still growing, browsers can take a
// name that already shows for the page behind the menu.
export function nameAt(dialog: HTMLElement, x: number, y: number) {
  return [...dialog.querySelectorAll<HTMLElement>("nav a")].find((link) => {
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
