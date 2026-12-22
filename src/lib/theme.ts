import { flushSync } from "react-dom";
import { themes } from "@/config/themes";
import type { Theme } from "@/config/types";

// For the parts drawn on a canvas, which cannot use a CSS variable directly.
export const gold = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--gold").trim();
export function onThemeChange(redraw: () => void) {
  const watch = new MutationObserver(redraw);
  watch.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}

async function prepare(theme: Theme) {
  const ready = themes[theme].materials.map((name) => {
    const picture = new Image();
    picture.src = `/images/${name}.webp`;
    return picture.decode().catch(() => {});
  });
  // The list of themes finishes closing before the page starts to change.
  const closing = document
    .getElementById("themes")
    ?.getAnimations()
    .map((fade) => fade.finished.catch(() => {}));
  // A slow connection should delay the change only briefly.
  await Promise.race([
    Promise.all([...ready, ...(closing ?? [])]),
    new Promise((done) => setTimeout(done, 2500)),
  ]);
}

let latest = 0;
// Fades the whole page from one theme to the next. The page itself stays as it
// is, so the guest keeps their place and the music plays on.
export async function changeTheme(theme: Theme, render: () => void) {
  const turn = ++latest;
  await prepare(theme);
  if (turn !== latest || document.documentElement.dataset.theme === theme)
    return;
  const apply = () => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", themes[theme].bar);
    flushSync(render);
  };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !document.startViewTransition) apply();
  else {
    const root = document.documentElement;
    root.dataset.changing = "";
    const change = document.startViewTransition(apply);
    // Another choice may cut a fade short. The colours still change.
    change.ready.catch(() => {});
    await change.finished.catch(() => {});
    if (turn === latest) delete root.dataset.changing;
  }
}
