import { useEffect, useRef } from "react";
import { gold, onThemeChange } from "@/lib/theme";

const turn = 2 * Math.PI;
const period = 7000; // One revolution, in milliseconds.
const settle = 700; // Time to reach full speed, or to coast to a stop.

function layer(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  // Every layer is drawn in a square from -100 to 100, centred on the spindle.
  g.setTransform(size / 200, 0, 0, size / 200, size / 2, size / 2);
  draw(g);
  return canvas;
}
function disc(g: CanvasRenderingContext2D, radius: number) {
  g.beginPath();
  g.arc(0, 0, radius, 0, turn);
}
// Light on a grooved surface gathers into two opposite wedges.
function sheen(g: CanvasRenderingContext2D, angle: number, strength: number) {
  const light = g.createConicGradient(angle, 0, 0);
  for (const side of [0, 0.5])
    for (const [at, alpha] of [
      [0, 0],
      [0.07, 0.25],
      [0.125, 1],
      [0.18, 0.25],
      [0.25, 0],
      [0.4999, 0],
    ])
      light.addColorStop(side + at, `rgba(255,244,226,${alpha * strength})`);
  g.fillStyle = light;
  disc(g, 97);
  g.fill();
}

// What stays still: the vinyl, its grooves and the light falling on it.
const vinyl = (size: number) =>
  layer(size, (g) => {
    const body = g.createRadialGradient(-30, -40, 10, 0, 0, 100);
    body.addColorStop(0, "#2b2927");
    body.addColorStop(1, "#100f0e");
    g.fillStyle = body;
    disc(g, 99);
    g.fill();
    sheen(g, -Math.PI, 0.42);
    // Grooves are at least a pixel and a half apart, so they never blur to grey.
    const gap = Math.max(2.4, 300 / size);
    for (let r = 57; r < 94; r += gap) {
      // Wider bands part the songs.
      const band = Math.abs(r - 69) < gap / 2 || Math.abs(r - 82) < gap / 2;
      g.strokeStyle = band ? "#000000b0" : "#00000059";
      g.lineWidth = band ? gap * 0.7 : gap * 0.4;
      disc(g, r);
      g.stroke();
    }
    // The raised edge catches light from the upper left.
    const edge = g.createLinearGradient(-70, -70, 70, 70);
    edge.addColorStop(0, "#fff1dcb3");
    edge.addColorStop(0.45, "#fff1dc1f");
    edge.addColorStop(1, "#fff1dc52");
    g.strokeStyle = edge;
    g.lineWidth = 1.8;
    disc(g, 97.6);
    g.stroke();
  });
// What turns: the printed label, and a faint unevenness in the pressing.
const label = (size: number, print: ImageBitmap) =>
  layer(size, (g) => {
    sheen(g, 0.6, 0.1);
    g.fillStyle = "#0b0a0a";
    disc(g, 55);
    g.fill();
    g.save();
    disc(g, 52);
    g.clip();
    g.imageSmoothingQuality = "high";
    g.drawImage(print, -52, -52, 104, 104);
    // Printed on cream paper rather than white.
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "#f7ead4";
    g.fillRect(-52, -52, 104, 104);
    g.restore();
    g.strokeStyle = gold();
    g.lineWidth = 1.6;
    disc(g, 52);
    g.stroke();
  });

// A small vinyl record that turns while `playing` and keeps its angle when
// stopped. It is only a picture: the button around it controls the music.
export function RecordPlate({
  playing,
  labelSrc,
}: {
  playing: boolean;
  labelSrc: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const spin = useRef<(on: boolean) => void>(null);

  useEffect(() => {
    const el = canvas.current!,
      g = el.getContext("2d");
    if (!g) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let print: ImageBitmap | undefined,
      still: HTMLCanvasElement | undefined,
      turning: HTMLCanvasElement | undefined;
    let progress = 0,
      speed = 0,
      last = 0,
      frame = 0,
      wanted = false,
      visible = true,
      gone = false,
      spindle = gold();

    const draw = () => {
      if (!still) return;
      const half = el.width / 2;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, el.width, el.width);
      g.drawImage(still, 0, 0);
      if (turning) {
        g.translate(half, half);
        g.rotate(progress * turn);
        g.drawImage(turning, -half, -half);
        g.setTransform(1, 0, 0, 1, half, half);
      } else g.translate(half, half);
      g.fillStyle = spindle;
      g.beginPath();
      g.arc(0, 0, half * 0.04, 0, turn);
      g.fill();
    };
    const tick = (now: number) => {
      const step = Math.max(0, now - last);
      last = now;
      speed = wanted
        ? Math.min(1, speed + step / settle)
        : Math.max(0, speed - step / settle);
      progress = (progress + (step * speed) / period) % 1;
      draw();
      frame = wanted || speed ? requestAnimationFrame(tick) : 0;
    };
    const sync = () => {
      const run =
        (wanted || speed > 0) &&
        visible &&
        !document.hidden &&
        !reduced.matches;
      if (run && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!run && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    spin.current = (on) => {
      wanted = on;
      sync();
    };
    const resize = () => {
      // It is small, so three device pixels per CSS pixel still cost little.
      const size = Math.round(el.clientWidth * Math.min(devicePixelRatio, 3));
      if (!size || gone) return;
      el.width = el.height = size;
      still = vinyl(size);
      turning = print && label(size, print);
      draw();
    };
    const box = new ResizeObserver(resize);
    box.observe(el);
    const settled = onThemeChange(() => {
      spindle = gold();
      resize();
    });
    const seen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    seen.observe(el);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    // Without its picture the record stays plain black.
    fetch(labelSrc)
      .then((response) => response.blob())
      .then((blob) => createImageBitmap(blob))
      .then((image) => {
        print = image;
        resize();
      })
      .catch(() => {});
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      box.disconnect();
      settled();
      seen.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      print?.close();
      spin.current = null;
    };
  }, [labelSrc]);
  useEffect(() => spin.current?.(playing), [playing, labelSrc]);

  return <canvas ref={canvas} className="record" aria-hidden="true" />;
}
