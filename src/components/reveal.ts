import { gold } from "@/lib/theme";

// Opens the menu as a circle growing from its button, with a gold rim on the
// edge, and closes it by playing the same movement backwards.
const ease = "cubic-bezier(0.62, 0.04, 0.28, 1)";
const time = 800;
const rim = 4;
const running = new WeakMap<HTMLDialogElement, Animation[]>();

const tint = (backgroundColor?: string) =>
  backgroundColor ? { backgroundColor } : {};
function build(dialog: HTMLDialogElement) {
  const sheet = dialog.querySelector<HTMLElement>(".drawer-sheet")!,
    button = dialog.querySelector(".dismiss")!.getBoundingClientRect(),
    box = dialog.getBoundingClientRect();
  const x = button.left + button.width / 2 - box.left,
    y = button.top + button.height / 2 - box.top;
  const radius =
    Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 2;
  const circle = (r: number) => `circle(${r}px at ${x}px ${y}px)`;
  const grow = (element: Element, extra: number, color?: string) =>
    element.animate(
      [
        { clipPath: circle(extra), easing: ease, ...tint(color) },
        { clipPath: circle(radius + extra), ...tint(color) },
      ],
      { duration: time, fill: "both" },
    );
  return [
    grow(sheet, 0),
    // The dialog turns gold while it moves, and shows only beyond the paper.
    grow(dialog, rim, gold()),
    dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: time,
      easing: "ease-out",
      fill: "both",
      pseudoElement: "::backdrop",
    }),
    ...[...dialog.querySelectorAll("nav a")].map((link, i) =>
      link.animate(
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: time * 0.4,
          delay: time * (0.3 + i * 0.03),
          easing: "ease-out",
          fill: "both",
        },
      ),
    ),
  ];
}

// Resolves to false if another movement took over before this one ended.
async function run(dialog: HTMLDialogElement, forwards: boolean) {
  const moves = running.get(dialog) ?? build(dialog);
  const fresh = !running.has(dialog);
  running.set(dialog, moves);
  for (const move of moves) {
    // Without a shared length the links would lead when played backwards.
    const { endTime, activeDuration, delay } = move.effect!.getComputedTiming();
    if (fresh) {
      move.effect!.updateTiming({
        endDelay: time - Number(activeDuration) - Number(delay),
      });
      move.currentTime = forwards ? 0 : Math.max(time, Number(endTime));
    }
    move.playbackRate = forwards ? 1 : -1.15;
    move.play();
  }
  // A stalled animation must not leave the menu stuck.
  await Promise.race([
    Promise.all(moves.map((move) => move.finished)).catch(() => {}),
    new Promise((done) => setTimeout(done, time * 1.6)),
  ]);
  if (moves[0].playbackRate > 0 !== forwards || !running.has(dialog))
    return false;
  return true;
}
function clear(dialog: HTMLDialogElement) {
  running.get(dialog)?.forEach((move) => move.cancel());
  running.delete(dialog);
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function openMenu(dialog: HTMLDialogElement, from: Element) {
  const box = from.getBoundingClientRect();
  // The close button takes the place of the menu button.
  dialog.style.setProperty("--x", innerWidth - box.right + "px");
  dialog.style.setProperty("--y", Math.max(8, box.top) + "px");
  dialog.showModal();
  if (!still() && (await run(dialog, true))) clear(dialog);
}
export async function closeMenu(dialog: HTMLDialogElement) {
  if (!dialog.open) return;
  if (!still() && !(await run(dialog, false))) return;
  dialog.close();
  clear(dialog);
}
