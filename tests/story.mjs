// Checks the story photograph: its tiles, its framing and when it plays.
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
const tiles = (page) => page.locator(".tiles > div");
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

      await enter(page, 0.25);
      await page.waitForTimeout(1200);
      assert.equal(await tiles(page).count(), 0, name + " waits");
      assert.equal((await picture(page))[0], "0", name + " waits unseen");

      await enter(page, 1);
      await page.waitForSelector(".tiles", { state: "attached" });
      assert.equal(await tiles(page).count(), 12);
      assert.equal(
        await page.locator(".tiles").getAttribute("aria-hidden"),
        "true",
      );
      // At rest the tiles make up the photograph, edge to edge.
      const placed = await page.evaluate(() => {
        const moving = document.getAnimations();
        const own = moving.filter(({ effect }) =>
          effect.target.closest(".tiles"),
        );
        own.forEach((tile) => {
          tile.pause();
          tile.currentTime = tile.effect.getComputedTiming().endTime;
        });
        const area = own
          .map(({ effect }) => effect.target.getBoundingClientRect())
          .reduce((sum, { width, height }) => sum + width * height, 0);
        const { width, height } = document
          .querySelector(".story-photo")
          .getBoundingClientRect();
        return area / (width * height);
      });
      assert.ok(Math.abs(placed - 1) < 0.005, `${name} covers ${placed}`);
      const photo = page.locator(".story-photo");
      const together = await photo.screenshot();
      await page.evaluate(() =>
        document.getAnimations().forEach((movement) => {
          if (movement.effect.target.closest(".tiles")) movement.finish();
        }),
      );
      await page.waitForFunction(() => !document.querySelector(".tiles"));
      assert.deepEqual(await picture(page), ["1", true]);
      const whole = await photo.screenshot();
      assert.ok((await apart(together, whole)) < 4, name + " no jump");

      // It plays once.
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await enter(page, 1);
      await page.waitForTimeout(900);
      assert.equal(await tiles(page).count(), 0, name + " plays once");
      assert.deepEqual(await picture(page), ["1", true]);
      await page.close();
    }),
  );

  // A slow connection holds the tiles back until there is something to show.
  const slow = await browser.newPage({ viewport: sizes[2] });
  await slow.route(/story\.webp/, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await slow.goto(url + "/?cover=0", { waitUntil: "domcontentloaded" });
  await slow
    .locator("#story")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await slow.waitForSelector(".tiles", { state: "attached" });
  const early = await slow.evaluate(() => [
    document.querySelector(".story-photo > img").complete,
    ...[...document.querySelectorAll(".tiles > div")].map(
      (el) => getComputedStyle(el).opacity,
    ),
  ]);
  if (!early[0]) assert.ok(early.slice(1).every((value) => value === "0"));
  await slow.waitForFunction(() => !document.querySelector(".tiles"));
  assert.deepEqual(await picture(slow), ["1", true]);
  await slow.close();

  // A turned phone gets the plain photograph, in its new shape.
  const turned = await open({ viewport: sizes[2] });
  await enter(turned, 1);
  await turned.waitForSelector(".tiles", { state: "attached" });
  await turned.setViewportSize({ width: 844, height: 390 });
  await turned.waitForFunction(() => !document.querySelector(".tiles"));
  assert.deepEqual(await picture(turned), ["1", true]);
  await turned.close();

  const calm = await open({ viewport: sizes[2], reducedMotion: "reduce" });
  await enter(calm, 1);
  await calm.waitForTimeout(900);
  assert.equal(await tiles(calm).count(), 0, "reduced motion");
  assert.equal((await picture(calm))[0], "1");
  await calm.close();
  console.log("Story photograph checks complete");
} finally {
  await browser.close();
}
