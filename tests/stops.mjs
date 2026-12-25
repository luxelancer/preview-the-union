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

  // Nothing plays behind the sealed envelope, however long a guest waits to
  // open it. Each section keeps its effects until the guest gets there.
  await Promise.all(
    sizes.map(async (viewport) => {
      const page = await browser.newPage({ viewport });
      page.on("pageerror", (e) => assert.fail(e.message));
      await page.goto(url, { waitUntil: "load" });
      const waiting = () =>
        page.evaluate(() =>
          Object.fromEntries(
            [...document.querySelectorAll("section, footer")].map((el) => [
              el.id,
              el.querySelectorAll("[data-waiting], .motion-ready").length,
            ]),
          ),
        );
      await page.waitForSelector("[data-waiting]", { state: "attached" });
      const all = await waiting();
      const ids = Object.keys(all).filter((id) => all[id]);
      assert.ok(ids.length > 6, "every section has its effects");
      await page.waitForTimeout(5000);
      assert.deepEqual(await waiting(), all, "plays behind the envelope");
      await page.click(".envelope");
      await page.waitForSelector(".headline time:not([data-waiting])");
      await page.waitForSelector(".behind", { state: "detached" });
      assert.deepEqual(await waiting(), all, "plays before the guest is there");
      for (const id of ids) {
        // One that shared the screen with the section before may have begun.
        const off = await page
          .locator("#" + id)
          .evaluate((el) => el.getBoundingClientRect().top >= innerHeight);
        if (!off) continue;
        const later = await waiting();
        assert.equal(later[id], all[id], `${viewport.width} ${id} has played`);
        await page
          .locator("#" + id)
          .evaluate((el) =>
            el.scrollIntoView({ block: "start", behavior: "instant" }),
          );
        await page.waitForFunction(
          ([id, all]) =>
            document.querySelectorAll(
              `#${id} :is([data-waiting], .motion-ready)`,
            ).length < all,
          [id, all[id]],
        );
        if (id === "story") await page.waitForSelector(".gold-heart");
      }
      await page.close();
    }),
  );

  // A guest who has paused to look sees everything at its own pace, also where a
  // short photograph rests in the upper half of a phone's screen.
  for (const viewport of [sizes[2], { width: 360, height: 740 }, sizes[0]]) {
    const page = await open(viewport);
    await page.waitForSelector("[data-waiting]", { state: "attached" });
    await page.evaluate(() => {
      window.rushed = new Set();
      let y = scrollY,
        since = performance.now();
      const watch = (now) => {
        if (scrollY !== y) [y, since] = [scrollY, now];
        if (now - since > 400)
          for (const {
            playState,
            playbackRate,
            effect,
          } of document.getAnimations()) {
            const box = effect?.target?.getBoundingClientRect();
            if (
              playState === "running" &&
              playbackRate !== 1 &&
              box.bottom > 0 &&
              box.top < innerHeight
            )
              rushed.add(
                (effect.target.closest("section")?.id ?? "title") +
                  " " +
                  effect.target.className,
              );
          }
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    for (let part = 0, ended = false; !ended; part += 0.5) {
      ({ ended } = await stopAt(page, part));
      await page.waitForTimeout(700);
    }
    assert.deepEqual(
      await page.evaluate(() => [...rushed]),
      [],
      `${viewport.width} rushes what a guest is looking at`,
    );
    await page.close();
  }

  // A title in full view does not wait until the guest has stopped for good, but
  // one that is only partly in view does.
  for (const [showing, soon] of [
    [1.6, true],
    [0.95, false],
  ]) {
    const page = await open(sizes[2]);
    await page.waitForSelector("[data-waiting]", { state: "attached" });
    const wait = await page.evaluate(async (showing) => {
      const title = document.querySelector("#couple h2");
      const { top, height } = title.getBoundingClientRect();
      scrollTo(0, top + scrollY + height * showing - innerHeight);
      await new Promise(requestAnimationFrame);
      const from = performance.now();
      while ("waiting" in title.dataset && performance.now() - from < 3000)
        await new Promise(requestAnimationFrame);
      return performance.now() - from;
    }, showing);
    assert.ok(
      soon ? wait > 250 && wait < 600 : wait >= 600 && wait < 2000,
      `the title waits ${Math.round(wait)} ms`,
    );
    await page.close();
  }

  console.log(
    `Stopping checks passed: ${stops} stops, all begun within ${(longest / 1000).toFixed(1)} s`,
  );
} finally {
  await browser.close();
}
