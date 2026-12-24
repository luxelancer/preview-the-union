"use client";
import { useEffect, useRef } from "react";

/* The small arrow after a link: "up" the page, or "out" of it. Its tip reaches
   forward twice each time a guest comes to it, and then rests. See arrow.css. */
export function Arrow({ to }: { to: "up" | "out" }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current!;
    const seen = new IntersectionObserver(
      (entries) => {
        const { isIntersecting } = entries[entries.length - 1];
        if (isIntersecting) el.dataset.seen = "";
        else delete el.dataset.seen;
      },
      // Once the whole of it is on the screen.
      { threshold: 1 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <svg
      ref={svg}
      className="arrow"
      // Once at rest it can follow the pointer. The browser moves it there
      // smoothly only if the animation has been gone for a moment.
      onAnimationEnd={({ currentTarget: { dataset } }) => {
        dataset.seen = "rested";
        setTimeout(() => {
          if (dataset.seen === "rested") delete dataset.seen;
        }, 50);
      }}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform={to === "out" ? "rotate(45 12 12)" : undefined}>
        <path className="shaft" d="M12 21V4" />
        <path className="tip" d="M8 8l4-4 4 4" />
      </g>
    </svg>
  );
}
