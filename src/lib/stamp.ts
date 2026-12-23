/* The closing stamp strikes the page once, like a signature under the words.
   Everything made here is temporary: at the end only the artwork is left, as
   the page set it, and the ring of letters then eases into its slow turn.

   .stamp         keeps the place in the layout
   .stamp-impact  takes the short knock
   .stamp-motion  takes the size, angle and opacity
   .orbit         the artwork, never changed */

const css = (...points: number[]) => `cubic-bezier(${points})`;
const fall = css(0.755, 0.05, 0.855, 0.06),
  gather = css(0.895, 0.03, 0.685, 0.22),
  slam = css(0.23, 1, 0.32, 1),
  release = css(0.165, 0.84, 0.44, 1),
  ease = css(0.215, 0.61, 0.355, 1);

// In milliseconds. The page holds its breath, the stamp falls, and `hit` is the
// moment it meets the paper. All that follows is counted from there.
const falls = 230;
export const hit = 560;
const pressed = hit + 42,
  // It stays down for a moment. This is where its weight is felt.
  held = hit + 95,
  released = hit + 300,
  // The dent in the paper has eased.
  end = 1300;

// One moment of a movement: when, how it looks, and the curve that leads on.
type Moment = [time: number, look: Keyframe, easing?: string];

// Holds the ring of letters, or lets it ease into its turn (stamp.css).
export function ring(stamp: HTMLElement, state: "still" | "turning") {
  stamp.dataset.ring = state;
}

/* Brings the stamp down after `delay`. `words` are the lines under it, which
   take the knock. The function it returns ends everything at once. */
export function strike(
  stamp: HTMLElement,
  words: HTMLElement[],
  delay: number,
) {
  const impact = stamp.querySelector<HTMLElement>(".stamp-impact")!,
    motion = stamp.querySelector<HTMLElement>(".stamp-motion")!,
    art = motion.querySelector(".orbit")!;
  const phone = window.innerWidth < 700;
  const movements: Animation[] = [],
    layers: Element[] = [];

  function run(
    target: Element,
    moments: Moment[],
    options: KeyframeAnimationOptions = {},
    late = 0,
  ) {
    const from = moments[0][0],
      duration = moments[moments.length - 1][0] - from;
    movements.push(
      target.animate(
        moments.map(([time, look, easing = "linear"]) => ({
          ...look,
          easing,
          offset: (time - from) / duration,
        })),
        { duration, delay: delay + from + late, ...options },
      ),
    );
  }
  // A passing copy of the artwork, or an empty layer, exactly over it.
  function layer(name: string, copy = true) {
    const box = document.createElement("div");
    box.className = "stamp-layer " + name;
    if (copy) {
      const twin = art.cloneNode(true) as Element;
      // It follows the same circle, whose name stays unique on the page.
      twin.querySelector("defs")?.remove();
      box.append(twin);
    }
    layers.push(box);
    return box;
  }

  // A little tilted, so that one edge meets the paper before the rest.
  const pose = (size: number, turn = 0, tilt = 0) =>
    `perspective(700px) rotateX(${20 * tilt}deg) rotateY(${-12 * tilt}deg) scale(${size}) rotate(${turn}deg)`;
  const high = { transform: pose(phone ? 3.4 : 4.2, -7, 1) };
  const path: Moment[] = [
    [falls, high, fall],
    [hit, { transform: pose(1, 0, 0.3) }, slam],
  ];
  const near = falls + (hit - falls) * 0.55;
  run(
    motion,
    [
      [0, high],
      ...path,
      [pressed, { transform: pose(0.955) }],
      [held, { transform: pose(0.955) }, release],
      [released, { transform: pose(1) }],
    ],
    { fill: "backwards" },
  );
  run(
    motion,
    [
      [0, { opacity: 0 }],
      [falls, { opacity: 0 }, "ease-in"],
      [near, { opacity: 0.24 }],
      [hit - 40, { opacity: 0.5 }],
      [hit, { opacity: 1 }],
    ],
    { fill: "backwards" },
  );
  // The smear a camera would record: the artwork a few milliseconds late.
  for (let i = 1; i <= 6; i++) {
    const smear = layer("stamp-smear");
    impact.append(smear);
    run(smear, path, {}, i * 3.5);
    run(smear, [
      [falls, { opacity: 0 }, "ease-in"],
      [near, { opacity: 0.13 }],
      [hit - 12, { opacity: 0.2 }],
      [hit + 14, { opacity: 0 }],
    ]);
  }
  // Its shadow gathers under it as it nears.
  const at = (x: number, y: number, size: number) => ({
    transform: `translate(${x}px, ${y}px) scale(${size})`,
  });
  const shade = layer("stamp-shade", false),
    dent = layer("stamp-dent");
  impact.prepend(shade, dent);
  run(shade, [
    [40, { opacity: 0, ...at(34, 62, 2.3) }, "ease-out"],
    [falls, { opacity: 0.13, ...at(30, 54, 2.1) }, gather],
    [hit, { opacity: 0.24, ...at(0, 2, 1.04) }, ease],
    [hit + 60, { opacity: 0.13, ...at(0, 2, 1) }],
    [held, { opacity: 0.12, ...at(0, 2, 1) }, ease],
    [hit + 260, { opacity: 0, ...at(0, 3, 1.04) }],
  ]);
  // Pressed into the paper: a pale lower edge, as on letterpress.
  run(dent, [
    [hit, { opacity: 1, ...at(0, 1.5, 0.955) }],
    [held, { opacity: 1, ...at(0, 1.5, 0.955) }, release],
    [released, { opacity: 0.9, ...at(0, 1.1, 1) }, "ease-in-out"],
    [end, { opacity: 0, ...at(0, 0.6, 1) }],
  ]);
  // The knock, in the stamp and then in the lines, weaker further away.
  const soft = phone ? 0.5 : 1;
  const push = (x: number, y: number) => ({
    transform: `translate(${x * soft}px, ${y * soft}px)`,
  });
  run(impact, [
    [hit, push(1.4, 2.1), ease],
    [hit + 45, push(-1, -0.7), ease],
    [hit + 100, push(0.5, 0.4), ease],
    [hit + 160, push(0, 0)],
  ]);
  words.forEach((word, i) => {
    const strength = [4, 2.6, 1.6, 1][Math.min(i, 3)],
      from = hit + 8 + i * 14;
    run(
      word,
      [
        [from, push(0, strength), ease],
        [from + 60, push(0, strength * -0.35), ease],
        [from + 190, push(0, 0)],
      ],
      { composite: "add" },
    );
  });

  stamp.dataset.striking = "";
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    movements.forEach((movement) => movement.cancel());
    layers.forEach((extra) => extra.remove());
    delete stamp.dataset.striking;
    ring(stamp, "turning");
  }
  void Promise.allSettled(movements.map(({ finished }) => finished)).then(
    finish,
  );
  // Even if the browser stalls, the stamp comes to rest.
  setTimeout(finish, delay + end + 1000);
  return finish;
}
