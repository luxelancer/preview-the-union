// Checks the diagonal weave on the story photograph.
// Usage: TEST_URL=http://localhost:3000 node tests/weave.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { languages } from "./languages.mjs";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const canvas = ".weave canvas";

async function open(options = {}, lang = "en") {
  const page = await browser.newPage(options);
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.goto(url + "/?cover=0&lang=" + lang);
  await page
    .locator("#story")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await page.waitForSelector(".weave-toggle");
  return page;
}
const call = (page, name, value) =>
  page
    .locator(canvas)
    .evaluate((el, [name, value]) => el.weave[name](value), [name, value]);
const frame = (page) =>
  page.locator(canvas).evaluate((el) => el.toDataURL("image/png"));
const moves = async (page) => {
  const before = await frame(page);
  await page.waitForTimeout(900);
  return before !== (await frame(page));
};
const at = async (page, seconds) => {
  await call(page, "seek", seconds / 7);
  return frame(page);
};

try {
  for (const lang of languages) {
    const page = await open({ viewport: { width: 1440, height: 900 } }, lang);
    for (const [width, height] of [
      [360, 740],
      [390, 844],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1440, 900],
    ]) {
      // The clock is running, so every step is also a resize mid-cycle.
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      const size = await page.evaluate(() => {
        const box = (name) =>
          document.querySelector(name).getBoundingClientRect().toJSON();
        const el = document.querySelector(".weave canvas");
        return {
          stage: box(".weave-stage"),
          photo: box(".weave"),
          article: box("#story article"),
          backing: [el.width, el.height],
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      const { stage, photo, article } = size;
      assert.ok(Math.abs(stage.width / stage.height - 1.5) < 0.01);
      assert.ok(Math.abs(size.backing[0] - stage.width) <= 1);
      assert.ok(
        photo.right <= article.left + 1 || photo.bottom <= article.top + 1,
      );
      assert.equal(size.overflow, false);
      if (width < 769) assert.ok(Math.abs(photo.width - width) < 1);
    }
    await page.close();
  }

  // Its first strips wait until the guest has reached the photograph.
  const early = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await early.goto(url + "/?cover=0");
  const enter = (part) =>
    early.locator(".weave").evaluate(
      (el, part) =>
        window.scrollTo({
          top:
            scrollY +
            el.getBoundingClientRect().top -
            innerHeight +
            el.offsetHeight * part,
          behavior: "instant",
        }),
      part,
    );
  await enter(0.3);
  await early.waitForSelector(".weave-toggle");
  await early.waitForTimeout(1200);
  assert.equal(await moves(early), false, "waits for the guest");
  await enter(1);
  await early.waitForTimeout(700);
  assert.ok(await moves(early), "plays once reached");
  await early.close();

  const page = await open({ viewport: { width: 1440, height: 900 } });
  // It follows the title of its section.
  await page.waitForTimeout(1500);
  assert.ok(await moves(page), "plays by itself");
  await page.click(".weave-toggle");
  assert.equal(await moves(page), false, "pause button");

  // The loop closes on the base photograph, and the overlay rests in full.
  const base = await at(page, 0);
  assert.equal(await at(page, 7), base);
  assert.notEqual(await at(page, 1.75), base);
  const full = await at(page, 4.2);
  assert.equal(await at(page, 4.5), full);
  assert.equal(await moves(page), false, "seeking keeps the pause");

  // Off screen the clock stops. A guest who comes back finds the colour
  // photograph again, and then the weave plays from its start.
  const scroll = (top) =>
    page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), top);
  const place = await page.evaluate(() => scrollY);
  await call(page, "replay");
  await scroll(0);
  await page.waitForTimeout(200);
  assert.equal(await moves(page), false, "off screen");
  assert.equal(await frame(page), base, "starts again in colour");
  await scroll(place);
  await page.waitForTimeout(200);
  assert.ok(await moves(page), "back on screen");

  // The story letter covers the button, so the photograph waits for it.
  await page.click("#story summary");
  await page.waitForTimeout(200);
  assert.equal(await moves(page), false, "letter open");
  assert.equal(await page.locator(".weave-toggle").isVisible(), false);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  assert.ok(await moves(page), "letter closed");
  assert.equal(await page.locator("#story [role=img]").count(), 1);
  await page.close();

  const calm = await open({ reducedMotion: "reduce" });
  assert.equal(await moves(calm), false, "reduced motion");
  await calm.focus(".weave-toggle");
  await calm.keyboard.press("Enter");
  await calm.waitForTimeout(500);
  assert.ok(await moves(calm), "plays when asked");
  await calm.close();

  // Without the overlay the colour photograph stays, with no idle button.
  const broken = await browser.newPage();
  await broken.route(/story-mono\.webp/, (route) => route.abort());
  await broken.goto(url + "/?cover=0");
  await broken.locator("#story").scrollIntoViewIfNeeded();
  await broken.waitForTimeout(1500);
  assert.equal(await broken.locator(canvas).isVisible(), false);
  assert.equal(await broken.locator(".weave-toggle").count(), 0);
  assert.ok(
    await broken.locator(".weave .photo").evaluate((img) => img.naturalWidth),
  );
  console.log("Weave checks complete");
} finally {
  await browser.close();
}
