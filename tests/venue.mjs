// The venue of a demo seen without its photograph (?venue=0): a pin on a drawn
// map, in every theme. Usage: TEST_URL=http://localhost:3000 node tests/venue.mjs
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright-core";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const sizes = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [844, 390],
  [1440, 900],
  [2560, 1440],
];
const problems = [];

async function open([width, height], query, options) {
  const page = await browser.newPage({
    viewport: { width, height },
    ...options,
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(`${url}/?cover=0${query}`, { waitUntil: "networkidle" });
  await page.addStyleTag({
    content: "html { scroll-behavior: auto !important }",
  });
  return page;
}
const drawing = (page) =>
  page.locator(".venue-map").evaluate((map) => map.outerHTML);

try {
  // The map takes exactly the room of the photograph, and fills it.
  await Promise.all(
    sizes.map(async (size) => {
      const still = { reducedMotion: "reduce" };
      const page = await open(size, "&venue=0", still),
        usual = await open(size, "", still);
      page.on("request", (request) => {
        if (/images%2Fvenue/.test(request.url())) problems.push(request.url());
      });
      const rooms = (page) =>
        page
          .locator("#venue, #venue .scene")
          .evaluateAll((parts) =>
            parts.map((part) => [part.clientWidth, part.clientHeight]),
          );
      assert.deepEqual(await rooms(page), await rooms(usual), size[0]);
      assert.equal(await usual.locator(".venue-map, .mapped").count(), 0);
      assert.equal(await usual.locator("#venue .scene .photo").count(), 1);
      await page.locator("#venue").scrollIntoViewIfNeeded();
      const seen = await page.evaluate(() => {
        const box = (name) =>
          document.querySelector(name).getBoundingClientRect();
        const scene = box(".scene"),
          pin = box(".venue-map .pin"),
          roads = box('.venue-map [data-part="roads"]');
        return {
          wide: document.documentElement.scrollWidth > innerWidth,
          middle: Math.hypot(
            pin.left + pin.width / 2 - scene.left - scene.width / 2,
            pin.bottom - scene.top - scene.height / 2,
          ),
          inside: pin.top > scene.top && pin.bottom < scene.bottom,
          full:
            roads.left < scene.left &&
            roads.right > scene.right &&
            roads.top < scene.top &&
            roads.bottom > scene.bottom,
        };
      });
      assert.ok(seen.middle < 2, size[0] + " pin off by " + seen.middle);
      assert.ok(seen.inside && seen.full && !seen.wide, JSON.stringify(seen));
      await page.close();
      await usual.close();
    }),
  );
  await Promise.all(
    ["olive", "burgundy", "sand", "midnight"].map(async (theme) => {
      const context = await browser.newContext({ reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.goto(`${url}/?cover=0&venue=0&theme=${theme}`, {
        waitUntil: "networkidle",
      });
      const { violations } = await new AxeBuilder({ page })
        .include("#venue")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      assert.deepEqual(violations, [], theme);
      await context.close();
    }),
  );

  // It waits for the guest, plays once, and ends as it was drawn.
  await Promise.all(
    [sizes[1], sizes[4]].map(async (size) => {
      const page = await open(size, "&venue=0");
      const show = () =>
        page.evaluate(() =>
          document.querySelector("#venue").scrollIntoView({ block: "start" }),
        );
      const still = await open(size, "&venue=0", { reducedMotion: "reduce" });
      const rest = await drawing(still);
      await still.close();
      assert.equal(await page.locator(".venue-map[data-waiting]").count(), 1);
      await show();
      await page.waitForSelector('.filled[clip-path*="signal-reach"]', {
        state: "attached",
      });
      // The pin lands before the signal leaves it, and the words come after.
      const order = await page.evaluate(
        () =>
          new Promise((done) => {
            const map = document.querySelector(".venue-map"),
              heading = document.querySelector("#venue h3");
            const at = {};
            const note = () => {
              const fallen = /translate\(0 -?0\.0\)/.test(
                map.querySelector(".pin").getAttribute("transform"),
              );
              const sent =
                Number(map.querySelector(".signal").getAttribute("r")) > 0;
              const now = performance.now();
              if (fallen) at.landed ??= now;
              if (sent) at.sent ??= now;
              const slide = heading.getAnimations()[0];
              if (slide && slide.effect.getComputedTiming().progress > 0)
                at.words ??= now;
              if (at.landed && at.sent && at.words) done(at);
              else requestAnimationFrame(note);
            };
            note();
          }),
      );
      assert.ok(order.landed <= order.sent && order.sent < order.words);
      await page.waitForFunction(
        () => !document.querySelector(".filled[clip-path]"),
      );
      const tidy = (markup) =>
        markup.replace(/ (style|class|data-waiting)="[^"]*"/g, "");
      assert.equal(tidy(await drawing(page)), tidy(rest));
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await show();
      await page.waitForTimeout(900);
      assert.equal(await page.locator(".filled[clip-path]").count(), 0);
      // The menu button keeps its dark lines over the pale map.
      const over = () => page.locator(".hamburger").getAttribute("data-over");
      if (size[0] < 681) assert.equal(await over(), "paper");
      await page.close();
    }),
  );

  // Using a link while it plays brings the map to rest with the words.
  const page = await open(sizes[4], "&venue=0");
  await page.evaluate(() =>
    document.querySelector("#venue").scrollIntoView({ block: "start" }),
  );
  await page.waitForSelector(".filled[clip-path]", { state: "attached" });
  await page.waitForTimeout(900);
  await page.locator(".travel button").last().dispatchEvent("click");
  await page.waitForFunction(
    () => !document.querySelector(".filled[clip-path], #venue [data-waiting]"),
    null,
    { timeout: 500 },
  );
  await page.close();
  assert.deepEqual(problems, []);
  console.log("The venue without a photograph passed.");
} finally {
  await browser.close();
}
