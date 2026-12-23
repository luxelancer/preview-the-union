// Checks that a guest who stops scrolling anywhere sees all that is on the
// screen: at every tenth of a screen, down the whole page.
// Usage: TEST_URL=http://localhost:3000 node tests/stops.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const sizes = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

async function open(viewport, options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.goto(url + "/?cover=0", { waitUntil: "load" });
  await page.addStyleTag({
    content: "html { scroll-behavior: auto !important }",
  });
  return page;
}
// Scrolls on at a guest's pace, stops, and waits for everything to begin.
// Returns what still hides after that, and how long the last of it hid.
const stopAt = (page, part) =>
  page.evaluate(async (part) => {
    const end = document.documentElement.scrollHeight - innerHeight;
    const from = scrollY,
      to = Math.min(end, innerHeight * part);
    const start = performance.now();
    await new Promise((done) => {
      const step = (now) => {
        const y = from + ((now - start) / 1000) * innerHeight * 1.2;
        scrollTo(0, Math.min(to, y));
        if (y < to) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
    const empty = () =>
      [...document.querySelectorAll("[data-waiting], .motion-ready")].filter(
        (el) => {
          const { top, bottom, height } = el.getBoundingClientRect();
          const seen = Math.min(bottom, innerHeight) - Math.max(top, 0);
          // The stamp waits until most of it shows.
          const least = el.matches(".stamp-motion") ? height * 0.75 : 32;
          return seen > 0 && seen >= Math.min(height, least) + 1;
        },
      );
    const stopped = performance.now();
    while (empty().length && performance.now() - stopped < 3000)
      await new Promise(requestAnimationFrame);
    return {
      time: performance.now() - stopped,
      empty: empty().map(
        (el) =>
          `${el.closest("section, footer").id}: ${el.className.baseVal ?? el.className} ${el.textContent.trim().slice(0, 30)}`,
      ),
      ended: to === end,
    };
  }, part);

try {
  // Each guest stops a little more than a screen apart, so that everything on
  // the screen is new at every stop.
  const guests = sizes.flatMap((size) =>
    Array.from({ length: 12 }, (_, j) => ({ size, first: j / 10 })),
  );
  let stops = 0,
    longest = 0;
  const walk = async () => {
    for (let guest; (guest = guests.shift());) {
      const page = await open(guest.size);
      for (let part = guest.first, ended = false; !ended; part += 1.2) {
        const stop = await stopAt(page, part);
        assert.deepEqual(
          stop.empty,
          [],
          `${guest.size.width} stopped at ${part.toFixed(1)} screens`,
        );
        ({ ended } = stop);
        longest = Math.max(longest, stop.time);
        stops++;
      }
      await page.close();
    }
  };
  await Promise.all(Array.from({ length: 6 }, walk));

  console.log(
    `Stopping checks passed: ${stops} stops, all begun within ${(longest / 1000).toFixed(1)} s`,
  );
} finally {
  await browser.close();
}
