"use client";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { getImageProps } from "next/image";
import type { Language } from "@/config/types";
import { expected, reached } from "@/lib/scenes";
import { gold, onThemeChange } from "@/lib/theme";
import { Icon } from "./shared";

export type WeaveHandle = {
  play: () => void;
  pause: () => void;
  replay: () => void;
  // Shows the frame at this point of the cycle, from 0 to 1.
  seek: (progress: number) => void;
};

// The stage is 480 × 320 units. Both photographs stay still and upright: only
// the slanted strips that expose the overlay move.
function paintWeave(
  ctx: CanvasRenderingContext2D,
  base: ImageBitmap,
  overlay: ImageBitmap,
  t: number,
  edge: string,
) {
  const smooth = (x: number) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  };
  function cover(img: ImageBitmap, x: number, y: number) {
    const scale = Math.max(480 / img.width, 320 / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, x + (480 - w) / 2, y + (320 - h) / 2, w, h);
  }
  ctx.save();
  ctx.setTransform(ctx.canvas.width / 480, 0, 0, ctx.canvas.height / 320, 0, 0);
  cover(base, 0, 0);
  ctx.translate(240, 160);
  ctx.rotate(-0.52);
  ctx.fillStyle = edge;
  for (let i = -5; i <= 5; i++) {
    const enter = smooth((t - 0.022 * (i + 5)) / 0.37);
    const exit = smooth((t - 0.65 - 0.014 * (5 - i)) / 0.21);
    const width = 620 * (enter - exit);
    const y = i * 54 - 27;
    ctx.save();
    ctx.beginPath();
    // One unit taller than the pitch, so no seam shows between strips.
    ctx.rect(-310, y, width, 55);
    ctx.clip();
    ctx.rotate(0.52);
    cover(overlay, -240, -160);
    ctx.restore();
    ctx.fillRect(-311 + width, y, 2, 54);
  }
  ctx.restore();
}

// Bitmaps stay decoded, so every strip of every frame has pixels to draw.
async function load(src: string, sizes: string) {
  const { props } = getImageProps({ src, alt: "", fill: true, sizes });
  const img = new Image();
  img.sizes = props.sizes ?? "";
  img.srcset = props.srcSet ?? "";
  img.src = props.src;
  await img.decode();
  return createImageBitmap(await (await fetch(img.currentSrc)).blob());
}

export function DiagonalWeave({
  baseSrc,
  overlaySrc,
  alt,
  sizes,
  l,
  durationMs = 7000,
  autoPlay = true,
  loop = true,
  hold = false,
  children,
  ref,
}: {
  baseSrc: string;
  overlaySrc: string;
  alt: string;
  sizes: string;
  l: Language;
  durationMs?: number;
  autoPlay?: boolean;
  loop?: boolean;
  // Stops the clock while something else covers the page nearby.
  hold?: boolean;
  // The base photograph, shown until both images are ready or if one fails.
  children: ReactNode;
  ref?: Ref<WeaveHandle>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<WeaveHandle & { hold: (on: boolean) => void }>(null);
  const [ready, setReady] = useState(false),
    [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = canvas.current!,
      stage = el.parentElement!,
      ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let images: [ImageBitmap, ImageBitmap] | undefined;
    let elapsed = 0,
      last = 0,
      frame = 0,
      wanted = autoPlay && !reduced.matches,
      visible = false,
      arrived = false,
      wait = 0,
      held = false,
      loading = false,
      gone = false,
      edge = gold();

    const draw = () => {
      if (images && el.width)
        paintWeave(ctx, ...images, elapsed / durationMs, edge);
    };
    const tick = (now: number) => {
      const passed = now - last;
      last = now;
      // The first strips wait for the title of the section.
      wait -= passed;
      if (wait > 0) {
        frame = requestAnimationFrame(tick);
        return;
      }
      elapsed += passed;
      if (elapsed >= durationMs) {
        if (loop) elapsed %= durationMs;
        else {
          elapsed = durationMs;
          wanted = false;
          setPlaying(false);
        }
      }
      draw();
      frame = wanted ? requestAnimationFrame(tick) : 0;
    };
    // Runs only while it is wanted, on screen and not held. The elapsed time is
    // kept, so it resumes from the same frame.
    const sync = () => {
      const run =
        images && wanted && visible && arrived && !held && !document.hidden;
      if (run && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!run && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const want = (on: boolean) => {
      wanted = on;
      wait = 0;
      if (on) arrived = true;
      if (on && elapsed >= durationMs) elapsed = 0;
      setPlaying(on);
      sync();
    };
    const seek = (progress: number) => {
      elapsed = Math.max(0, Math.min(1, progress)) * durationMs;
      last = performance.now();
      draw();
    };
    const handle = {
      play: () => want(true),
      pause: () => want(false),
      replay: () => {
        seek(0);
        want(true);
      },
      seek,
      hold: (on: boolean) => {
        held = on;
        sync();
      },
    };
    control.current = handle;
    // Lets a test or the browser console reach the same controls.
    Object.assign(el, { weave: handle });

    const start = async () => {
      loading = true;
      try {
        const pair = await Promise.all([
          load(baseSrc, sizes),
          load(overlaySrc, sizes),
        ]);
        if (gone) return pair.forEach((image) => image.close());
        images = pair;
      } catch {
        // The base photograph stays on show.
        return;
      }
      draw();
      setReady(true);
      setPlaying(wanted);
      sync();
    };
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(
        devicePixelRatio,
        2,
        1536 / Math.max(1, stage.clientWidth),
      );
      el.width = Math.round(stage.clientWidth * ratio);
      el.height = Math.round(stage.clientHeight * ratio);
      draw();
    });
    resize.observe(stage);
    const settled = onThemeChange(() => {
      edge = gold();
      draw();
    });
    const near = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !loading) start();
      },
      { rootMargin: "600px" },
    );
    near.observe(stage);
    // Each visit starts with the colour photograph, once the guest has
    // reached it.
    const arrive = (delay = 0) => {
      arrived = true;
      wait = delay;
      sync();
    };
    const holder = stage.parentElement!;
    const told = (event: Event) =>
      arrive((event as CustomEvent<number>).detail);
    holder.addEventListener(reached, told);
    const seen = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, intersectionRect, boundingClientRect } =
          entries[entries.length - 1];
        visible = isIntersecting;
        if (!visible && arrived) {
          arrived = false;
          if (wanted) seek(0);
        }
        const enough =
          intersectionRect.height >=
          Math.min(boundingClientRect.height * 0.8, window.innerHeight * 0.64);
        if (visible && !arrived && enough && !expected(holder)) arrive();
        sync();
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    seen.observe(holder);
    const calm = () => {
      if (!reduced.matches) return;
      seek(0);
      want(false);
    };
    reduced.addEventListener("change", calm);
    document.addEventListener("visibilitychange", sync);
    return () => {
      gone = true;
      images?.forEach((image) => image.close());
      images = undefined;
      cancelAnimationFrame(frame);
      resize.disconnect();
      settled();
      near.disconnect();
      seen.disconnect();
      holder.removeEventListener(reached, told);
      reduced.removeEventListener("change", calm);
      document.removeEventListener("visibilitychange", sync);
      control.current = null;
      setReady(false);
      setPlaying(false);
    };
  }, [baseSrc, overlaySrc, sizes, durationMs, autoPlay, loop]);

  useEffect(() => control.current?.hold(hold), [hold]);
  useImperativeHandle(ref, () => ({
    play: () => control.current?.play(),
    pause: () => control.current?.pause(),
    replay: () => control.current?.replay(),
    seek: (progress) => control.current?.seek(progress),
  }));

  const en = l === "en";
  return (
    <>
      <div className="weave" role="img" aria-label={alt}>
        <div className="weave-stage" aria-hidden="true">
          {children}
          <canvas ref={canvas} hidden={!ready} />
        </div>
      </div>
      {ready && (
        <button
          type="button"
          className="weave-toggle"
          aria-label={
            playing
              ? en
                ? "Pause photo animation"
                : "ఫోటో యానిమేషన్ ఆపండి"
              : en
                ? "Play photo animation"
                : "ఫోటో యానిమేషన్ ప్రారంభించండి"
          }
          onClick={() =>
            playing ? control.current?.pause() : control.current?.play()
          }
        >
          <Icon name={playing ? "pause" : "play"} />
        </button>
      )}
    </>
  );
}
