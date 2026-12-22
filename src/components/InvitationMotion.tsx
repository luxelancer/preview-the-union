import { useEffect, useId } from "react";
import { invitation } from "@/config/demo";

// Leave content visible by default, including on deep links and without JS.
export function useInvitationMotion(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !("IntersectionObserver" in window)) return;
    const root = document.querySelector(".first-edition");
    if (!root) return;
    // Watch unmasked containers so a closed curtain can't block its own reveal.
    const targets = root.querySelectorAll(
      "#home .headline, #invitation h2, .jasmine-pair, #couple .portrait, #couple figcaption, #events li, #venue .scene",
    );
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const { target, intersectionRect, boundingClientRect, rootBounds } =
            entry;
          const visible = intersectionRect.height;
          const viewport = rootBounds?.height ?? window.innerHeight;
          // Require half the subject, capped for tall sections in landscape.
          const trigger = Math.min(
            boundingClientRect.height * 0.5,
            viewport * 0.36,
          );
          if (visible >= trigger && visible > 0) {
            target.classList.remove("motion-ready");
            target.classList.add("entered");
          } else if (!entry.isIntersecting) {
            target.classList.remove("entered");
            target.classList.add("motion-ready");
          } else if (
            !target.classList.contains("entered") &&
            !target.matches(".headline")
          ) {
            target.classList.add("motion-ready");
          }
        }
      },
      {
        rootMargin: "-64px 0px 0px",
        threshold: Array.from({ length: 41 }, (_, index) => index / 40),
      },
    );
    function reset() {
      observer.disconnect();
      targets.forEach((target) =>
        target.classList.remove("entered", "motion-ready"),
      );
    }
    function sync() {
      reset();
      if (motion.matches) targets.forEach((target) => observer.observe(target));
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      reset();
    };
  }, [enabled]);
}

export function OrbitMonogram() {
  const id = useId();
  const { bride, groom, wedding, zone } = invitation;
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(wedding));
  return (
    <svg className="orbit" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <path id={id} d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" />
      </defs>
      <text className="orbit-ring">
        <textPath href={`#${id}`} textLength="284">
          {date.toUpperCase()} · TOGETHER ALWAYS ·
        </textPath>
      </text>
      <text x="60" y="71" textAnchor="middle" className="orbit-initials">
        {bride.name.en[0]}&amp;{groom.name.en[0]}
      </text>
    </svg>
  );
}
