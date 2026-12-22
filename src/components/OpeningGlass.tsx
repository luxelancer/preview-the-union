import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Photo } from "@/config/types";
import type { Glass } from "@/lib/glass";

export type GlassHandle = {
  // The photograph is about to come out of the envelope.
  rise: () => void;
  // It has filled the screen, so the mist may clear.
  clear: () => void;
};

// Misted glass over the opening photograph, then water that answers a touch.
// The photograph below is always complete, so nothing is lost where this can't
// run: with reduced motion, without WebGL 2 or on a device that is too slow.
export function OpeningGlass({
  photo,
  sealed,
  ref,
}: {
  photo: Photo;
  sealed: boolean;
  ref?: Ref<GlassHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const control = useRef<GlassHandle>(null);
  const { faces, portraitFaces } = photo;
  // Only the first look at the page can be misted.
  const misted = useRef(sealed);

  useEffect(() => {
    const el = host.current!,
      home = el.closest<HTMLElement>("#home")!,
      img = home.querySelector<HTMLImageElement>(".opening-photo .photo")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let glass: Glass | undefined;
    let visible = true,
      gone = false,
      again = false,
      losses = 0,
      attempt = 0,
      wide = false,
      ratio = 0,
      waiting = 0;

    const fit = () => {
      const box = { left: 0, top: 0, width: img.offsetWidth, height: 0 };
      box.height = img.offsetHeight;
      // Layout positions, because the envelope scales the photograph as it opens.
      for (
        let part: HTMLElement | null = img;
        part && part !== el.parentElement;
        part = part.offsetParent as HTMLElement | null
      ) {
        box.left += part.offsetLeft;
        box.top += part.offsetTop;
      }
      const focus = getComputedStyle(img)
        .objectPosition.split(" ")
        .map((value) => (value.endsWith("%") ? parseFloat(value) / 100 : 0.5));
      glass?.fit([el.clientWidth, el.clientHeight], box, focus);
    };
    const drop = () => {
      attempt++;
      delete el.dataset.on;
      glass?.dispose();
      glass = undefined;
    };
    // Gets everything ready while the envelope is still closed.
    const prepare = async () => {
      drop();
      if (reduced.matches) return;
      const mine = attempt;
      const stale = () => gone || mine !== attempt;
      let made: Glass | undefined;
      try {
        await img.decode();
        const { Glass } = await import("@/lib/glass");
        if (stale()) return;
        wide = el.clientWidth > el.clientHeight;
        ratio = img.naturalWidth / img.naturalHeight;
        // An upright screen may show a different photograph.
        const upright =
          !!photo.portraitSrc && img.currentSrc.includes(photo.portraitSrc);
        made = await Glass.create(img, upright ? portraitFaces : faces);
      } catch {
        // The plain photograph stays on show.
        return;
      }
      if (stale()) return made.dispose();
      glass = made;
      glass.onShow = () => (el.dataset.on = "");
      glass.onRest = () => delete el.dataset.on;
      glass.onFail = (taken) => {
        if (!taken) return;
        glass?.canvas.remove();
        again = ++losses < 3;
        sync();
      };
      // Lets a test or the browser console step through it.
      Object.assign(glass.canvas, { glass });
      el.append(glass.canvas);
      fit();
      if (misted.current) glass.mist();
    };
    control.current = {
      rise: () => {
        // Too late for mist: it must not appear on a photograph already seen.
        misted.current = false;
        glass?.refresh();
      },
      clear: () => {
        misted.current = false;
        glass?.clear();
      },
    };

    const point = (event: PointerEvent) => {
      const { left, top } = home.getBoundingClientRect();
      return [
        event.pointerId,
        event.clientX - left,
        event.clientY - top,
      ] as const;
    };
    const free = (event: PointerEvent) =>
      !(event.target as Element).closest("a, button, input");
    const press = (event: PointerEvent) => {
      if (glass && free(event) && settled()) glass.press(...point(event));
    };
    const move = (event: PointerEvent) => {
      if (glass && free(event) && settled()) glass.move(...point(event));
      else glass?.lift(event.pointerId);
    };
    const lift = (event: PointerEvent) => glass?.lift(event.pointerId);
    // Water would hide the slow zoom the photograph has on a page opened without
    // the envelope, so it waits for that to end.
    const settled = () => "on" in el.dataset || !img.getAnimations().length;

    const sync = () => {
      if (!visible || document.hidden) glass?.pause();
      else if (again) start();
      else glass?.run();
    };
    const resize = new ResizeObserver(() => {
      // A turned phone has a new frame and often a new photograph.
      if (glass && wide !== el.clientWidth > el.clientHeight) start();
      else fit();
    });
    const start = (delay = 300) => {
      again = false;
      drop();
      clearTimeout(waiting);
      waiting = window.setTimeout(prepare, delay);
    };
    const restart = () => start();
    const seen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    const loaded = () => {
      // The browser may swap in the other photograph on its own.
      const shape = img.naturalWidth / img.naturalHeight;
      if (glass && Math.abs(shape - ratio) > 0.01) start();
    };

    const passive = { passive: true };
    home.addEventListener("pointerdown", press, passive);
    home.addEventListener("pointermove", move, passive);
    for (const end of ["pointerup", "pointercancel", "pointerleave"] as const)
      home.addEventListener(end, lift, passive);
    img.addEventListener("load", loaded);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", restart);
    resize.observe(el);
    seen.observe(home);
    // Let the envelope settle on the page first.
    start(900);
    return () => {
      gone = true;
      clearTimeout(waiting);
      drop();
      home.removeEventListener("pointerdown", press);
      home.removeEventListener("pointermove", move);
      for (const end of ["pointerup", "pointercancel", "pointerleave"] as const)
        home.removeEventListener(end, lift);
      img.removeEventListener("load", loaded);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", restart);
      resize.disconnect();
      seen.disconnect();
      control.current = null;
    };
  }, [photo.portraitSrc, faces, portraitFaces]);

  useImperativeHandle(ref, () => ({
    rise: () => control.current?.rise(),
    clear: () => control.current?.clear(),
  }));

  return <div ref={host} className="opening-glass" aria-hidden="true" />;
}
