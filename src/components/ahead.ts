import { useEffect, type RefObject } from "react";

/* Behind the sealed envelope the rest of the page is hidden, in blocks with the
   classes "ahead" and "behind". Laid out all at once when the photograph fills
   the screen, it would hold that moment up. So it is laid out beforehand, a
   section at a time, whenever the browser has nothing else to do. The browser
   keeps the result (content-visibility in envelope.css), and draws, loads and
   announces none of it until the envelope has opened. */
const blocks = (page: ParentNode) => [
  ...page.querySelectorAll<HTMLElement>(".ahead.behind"),
];

// Runs when there is a moment to spare. Older Safari cannot tell.
function spare(run: () => void) {
  if (!window.requestIdleCallback) {
    const id = setTimeout(run, 60);
    return () => clearTimeout(id);
  }
  const id = requestIdleCallback(run);
  return () => cancelIdleCallback(id);
}

export function useLayoutAhead(
  page: RefObject<HTMLElement | null>,
  // What changes the layout, so that it has to be done again.
  ...changes: string[]
) {
  useEffect(() => {
    if (!CSS.supports("content-visibility", "hidden")) return;
    let stop = () => {};
    function next(index: number) {
      stop = spare(() => {
        const part = blocks(page.current!).flatMap(({ children }) => [
          ...children,
        ])[index];
        if (!part) return;
        for (const shown of [part.parentElement!, part])
          shown.setAttribute("data-laid", "");
        // Asking for its place makes the browser work it out now.
        part.getBoundingClientRect();
        next(index + 1);
      });
    }
    const again = () => {
      stop();
      next(0);
    };
    // The envelope, its photograph and the page's scripts come first.
    let begin: ReturnType<typeof setTimeout>;
    const loaded = () => {
      begin = setTimeout(again, 400);
      // Letters that come later change the lines.
      document.fonts.addEventListener("loadingdone", again);
    };
    if (document.readyState === "complete") loaded();
    else window.addEventListener("load", loaded);
    return () => {
      stop();
      clearTimeout(begin);
      window.removeEventListener("load", loaded);
      document.fonts.removeEventListener("loadingdone", again);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, ...changes]);
}

/* Brings the rest of the page back once the envelope has opened, one block a
   frame, so that a guest can scroll on at once. The photograph fills the screen
   meanwhile, and nothing of this shows. */
export function bringBack() {
  const [block] = blocks(document);
  block?.classList.remove("behind");
  if (block) requestAnimationFrame(bringBack);
}
