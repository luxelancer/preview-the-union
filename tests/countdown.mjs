// Checks the flip clock: that a card falls over in one piece, stays inside its
// place and leaves the number exactly as it is printed, in every theme.
// Usage: TEST_URL=http://localhost:3000 node tests/countdown.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const start = Date.parse("2026-12-23T10:00:00Z");

// The clock of the page moves only when it is told to.
async function open(viewport, theme, options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.clock.install({ time: start });
  await page.goto(`${url}/?cover=0&theme=${theme}`, {
    waitUntil: "networkidle",
  });
  await page.clock.pauseAt(start + 60000);
  await page.locator(".count").scrollIntoViewIfNeeded();
  return page;
}
const numbers = (page) =>
  page
    .locator(".press-card")
    .evaluateAll((cards) => cards.map((card) => card.textContent));

// Halts the turning cards at a moment, in milliseconds.
const at = (page, time) =>
  page.evaluate((time) => {
    const count = document.querySelector(".count");
    for (const animation of count.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = time;
    }
  }, time);

try {
  for (const theme of ["olive", "burgundy", "sand", "midnight"])
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 320, height: 568 },
      { width: 844, height: 390 },
    ]) {
      const name = theme + " " + viewport.width;
      const page = await open(viewport, theme);
      const before = await numbers(page);
      await page.clock.runFor(1000);
      const after = await numbers(page);
      assert.notEqual(after[3], before[3], name + " counts");
      const turning = page.locator(".count .press-turn");
      assert.ok(await turning.count(), name + " turns");

      // Both sides belong to one card, with the old number and the new one.
      const leaf = page.locator(".count div:last-child .press-leaf");
      assert.deepEqual(
        await leaf
          .locator("i")
          .evaluateAll((sides) => sides.map((side) => side.dataset.number)),
        [before[3], after[3]],
        name,
      );
      // The number stays inside its card.
      const loose = await page.locator(".press-card").evaluateAll((cards) =>
        cards.filter((card) => {
          const range = document.createRange();
          range.selectNodeContents(card.firstChild);
          const text = range.getBoundingClientRect();
          const box = card.getBoundingClientRect();
          return text.left < box.left || text.right > box.right;
        }),
      );
      assert.equal(loose.length, 0, name + " fits");

      // It falls faster and faster, and lands flat.
      const angles = [];
      for (const time of [100, 200, 300, 399, 620]) {
        await at(page, time);
        angles.push(
          await leaf.evaluate((el) => {
            const m = new DOMMatrix(getComputedStyle(el).transform);
            const angle = (Math.atan2(-m.m23, m.m22) * 180) / Math.PI;
            return Math.round(angle < -1 ? angle + 360 : Math.abs(angle));
          }),
        );
      }
      const [a, b, c, d, rest] = angles;
      assert.ok(a > 0 && b - a > a && c - b > b - a && d > 170, name + angles);
      assert.equal(rest, 180, name);
      // Afterwards only the printed number is left.
      await at(page, 1000);
      assert.equal(await turning.last().isVisible(), false, name + " clears");
      await page.close();
    }

  const calm = await open({ width: 390, height: 844 }, "olive", {
    reducedMotion: "reduce",
  });
  const before = await numbers(calm);
  await calm.clock.runFor(1000);
  assert.notDeepEqual(await numbers(calm), before, "reduced motion counts");
  assert.equal(await calm.locator(".press-turn:visible").count(), 0);
  console.log("Countdown passed");
} finally {
  await browser.close();
}
