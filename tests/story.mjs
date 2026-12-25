// Checks the story photograph: the gold heart that opens it, its framing and
// when it plays.
// Usage: TEST_URL=http://localhost:3000 node tests/story.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import sharp from "sharp";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const sizes = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

async function open(options) {
  const page = await browser.newPage(options);
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.goto(url + "/?cover=0", { waitUntil: "networkidle" });
  await page.addStyleTag({
    content: "html { scroll-behavior: auto !important }",
  });
  return page;
}
// Scrolls until this much of the photograph has come up from below.
const enter = (page, part) =>
  page.locator(".story-photo").evaluate((el, part) => {
    const { top, height } = el.getBoundingClientRect();
    scrollTo(0, scrollY + top - innerHeight + height * part);
  }, part);
const canvas = (page) => page.locator(".gold-heart");
const gone = (page) =>
  page.waitForFunction(() => !document.querySelector(".gold-heart"));
// Holds the drawing at one moment and reads how solid it is: in the middle of
// the picture, in its corners, and how much of it is drawn at all.
const hold = (page, time) =>
  page.evaluate(async (time) => {
    const canvas = document.querySelector(".gold-heart");
    const photo = document.querySelector(".story-photo > img");
    for (const movement of [
      ...canvas.getAnimations(),
      ...photo.getAnimations(),
    ]) {
      movement.pause();
      const { delay } = movement.effect.getTiming();
      movement.currentTime = delay + time;
    }
    for (let j = 0; j < 3; j++) await new Promise(requestAnimationFrame);
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
    const solid = (x, y) => data[(y * width + x) * 4 + 3];
    let drawn = 0;
    for (let j = 3; j < data.length; j += 4) if (data[j] > 40) drawn++;
    return {
      middle: solid(width >> 1, height >> 1),
      corners: [
        [2, 2],
        [width - 3, 2],
        [2, height - 3],
        [width - 3, height - 3],
        [width >> 1, 2],
      ].map(([x, y]) => solid(x, y)),
      drawn: drawn / (width * height),
      covers: "covers" in canvas.dataset,
    };
  }, time);
const picture = (page) =>
  page
    .locator(".story-photo > img")
    .evaluate((el) => [getComputedStyle(el).opacity, el.complete]);
// How far two pictures of the photograph differ on average, from 0 to 255.
async function apart(one, other) {
  const [a, b] = await Promise.all(
    [one, other].map((shot) => sharp(shot).removeAlpha().raw().toBuffer()),
  );
  assert.equal(a.length, b.length);
  return (
    a.reduce((sum, value, k) => sum + Math.abs(value - b[k]), 0) / a.length
  );
}

try {
  await Promise.all(
    sizes.map(async (viewport) => {
      const name = String(viewport.width);
      const page = await open({ viewport });
      // The menu button would lie over the photograph on a phone.
      await page.addStyleTag({
        content: ".hamburger { visibility: hidden !important }",
      });

      // It waits while the guest is on the way.
      for (let j = 0; j < 8; j++) {
        await enter(page, 0.2 + j / 100);
        await page.waitForTimeout(150);
      }
      assert.equal(await canvas(page).count(), 0, name + " waits");
      assert.equal((await picture(page))[0], "0", name + " waits unseen");

      // It starts while the last of its place is still coming up.
      await enter(page, 0.7);
      await canvas(page).waitFor({ state: "attached", timeout: 600 });
      await enter(page, 1);
      assert.equal(await canvas(page).getAttribute("aria-hidden"), "true");

      // First only the lines, then a heart with the picture, then all of it.
      const lines = await hold(page, 850);
      assert.equal(lines.middle, 0, name + " starts with the lines");
      assert.ok(lines.drawn > 0.001 && lines.drawn < 0.05, name + " lines");
      const heart = await hold(page, 1840);
      assert.equal(heart.middle, 255, name + " fills the heart");
      assert.ok(
        heart.corners.every((value) => value === 0),
        name + " keeps to the heart",
      );
      assert.ok(!heart.covers);
      const full = await hold(page, 3100);
      assert.ok(
        full.corners.every((value) => value === 255) && full.drawn === 1,
        name + " covers the picture",
      );
      assert.ok(full.covers);

      // The last drawing is the photograph itself.
      await hold(page, 3499);
      const photo = page.locator(".story-photo");
      const last = await photo.screenshot();
      await page.evaluate(() =>
        document
          .querySelectorAll(".gold-heart, .story-photo > img")
          .forEach((el) => el.getAnimations().forEach((m) => m.finish())),
      );
      await gone(page);
      assert.deepEqual(await picture(page), ["1", true]);
      const whole = await photo.screenshot();
      assert.ok((await apart(last, whole)) < 4, name + " no jump");

      // The words wait for the photograph, and are all there afterwards.
      await page
        .locator("#story .words")
        .evaluate((el) => el.scrollIntoView({ block: "end" }));
      await page.waitForFunction(
        () =>
          !document.querySelector("#story [data-waiting]") &&
          !document.querySelector("#story .words").style.clipPath,
      );

      // It plays once on each visit, also for a guest who has been further up.
      await page.evaluate(() => scrollTo(0, innerHeight * 0.5));
      await page.waitForTimeout(900);
      await enter(page, 1);
      await page.waitForTimeout(900);
      assert.equal(await canvas(page).count(), 0, name + " plays once");
      assert.deepEqual(await picture(page), ["1", true]);
      // After a pause at the opening photograph it plays again.
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(900);
      await enter(page, 1);
      await canvas(page).waitFor({ state: "attached" });
      await canvas(page).waitFor({ state: "detached" });
      assert.deepEqual(await picture(page), ["1", true], name + " at rest");
      await page.close();
    }),
  );

  // The words set out while the photograph is still opening.
  await Promise.all(
    sizes.map(async (viewport) => {
      const page = await open({ viewport });
      await page
        .locator("#story")
        .evaluate((el) => el.scrollIntoView({ block: "end" }));
      const after = await page.evaluate(async () => {
        const words = [...document.querySelectorAll("#story .words > *")];
        const start = (movement) =>
          movement.startTime + movement.effect.getTiming().delay;
        for (;;) {
          const [clock] =
            document.querySelector(".gold-heart")?.getAnimations() ?? [];
          const moving = words.flatMap((word) => word.getAnimations());
          if (
            clock?.startTime &&
            moving.length &&
            moving.every((m) => m.startTime)
          )
            return Math.min(...moving.map(start)) - start(clock);
          await new Promise(requestAnimationFrame);
        }
      });
      assert.ok(
        after > 1300 && after < 1700,
        `${viewport.width} words after ${after}`,
      );
      await page.close();
    }),
  );

  // A guest who stops half way up to it gets the heart as it opens, because the
  // lines would be off the screen. At its very edge the photograph fades in.
  await Promise.all(
    sizes.map(async (viewport) => {
      const page = await open({ viewport });
      await enter(page, 0.35);
      await canvas(page).waitFor({ state: "attached", timeout: 3000 });
      const from = await canvas(page).evaluate(
        (el) => el.getAnimations()[0].effect.getTiming().delay,
      );
      assert.ok(from < -1400, `${viewport.width} opens at once: ${from}`);
      await gone(page);
      assert.deepEqual(await picture(page), ["1", true]);
      await page.close();

      const edge = await open({ viewport });
      await enter(edge, 0.15);
      await edge.waitForFunction(
        () =>
          getComputedStyle(document.querySelector(".story-photo > img"))
            .opacity === "1",
      );
      assert.equal(await canvas(edge).count(), 0, viewport.width + " fades");
      await edge.close();
    }),
  );

  // On a slow connection the lines set out at once, and the heart waits for
  // something to show.
  const slow = await browser.newPage({ viewport: sizes[2] });
  await slow.route(/story\.webp/, async (route) => {
    await new Promise((done) => setTimeout(done, 3000));
    await route.continue();
  });
  await slow.goto(url + "/?cover=0", { waitUntil: "domcontentloaded" });
  await slow
    .locator("#story")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await canvas(slow).waitFor({ state: "attached" });
  await slow.waitForFunction(
    () => document.querySelector(".gold-heart").getAnimations()[0].currentTime,
  );
  const waits = await slow.evaluate(async () => {
    const [clock] = document.querySelector(".gold-heart").getAnimations();
    const photo = document.querySelector(".story-photo > img");
    let last = 0;
    while (!photo.complete) {
      last = clock.currentTime;
      await new Promise(requestAnimationFrame);
    }
    return last;
  });
  assert.ok(waits > 0 && waits < 1100, `held at ${waits}`);
  await gone(slow);
  assert.deepEqual(await picture(slow), ["1", true]);
  await slow.close();

  // Without its file, the section still comes to rest and shows its words.
  const missing = await browser.newPage({ viewport: sizes[2] });
  missing.on("pageerror", (e) => assert.fail(e.message));
  await missing.route(/story\.webp/, (route) => route.abort());
  await missing.goto(url + "/?cover=0", { waitUntil: "domcontentloaded" });
  await missing
    .locator("#story")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await missing.waitForFunction(
    () =>
      !document.querySelector("#story [data-waiting]") &&
      !document.querySelector(".gold-heart"),
  );
  await missing.close();

  // A turned phone gets the plain photograph, in its new shape.
  const turned = await open({ viewport: sizes[2] });
  await enter(turned, 1);
  await canvas(turned).waitFor({ state: "attached" });
  await turned.setViewportSize({ width: 844, height: 390 });
  await gone(turned);
  assert.deepEqual(await picture(turned), ["1", true]);
  await turned.close();

  const calm = await open({ viewport: sizes[2], reducedMotion: "reduce" });
  await enter(calm, 1);
  await calm.waitForTimeout(900);
  assert.equal(await canvas(calm).count(), 0, "reduced motion");
  assert.equal((await picture(calm))[0], "1");
  await calm.close();
  console.log("Story photograph checks complete");
} finally {
  await browser.close();
}
