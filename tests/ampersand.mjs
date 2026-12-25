// Checks the "&" between the families: how it is drawn, and that it rests as
// the original.
// Usage: TEST_URL=http://localhost:3000 node tests/ampersand.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { languages } from "./languages.mjs";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const sizes = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

async function open(viewport, query = "", options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.goto(url + "/?cover=0" + query, { waitUntil: "networkidle" });
  await page.addStyleTag({
    content:
      "html { scroll-behavior: auto !important } .hamburger { visibility: hidden !important }",
  });
  return page;
}
const enter = (page) =>
  page
    .locator("#invitation")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
const knot = (page) => page.locator(".gold-knot");
const markup = (page) => knot(page).evaluate((el) => el.outerHTML);
const playing = (page) =>
  page.waitForFunction(
    () => document.querySelector(".gold-knot").getAnimations().length,
  );
const resting = (page) =>
  page.waitForFunction(
    () =>
      !document.querySelector(".gold-knot").getAnimations().length &&
      !document.querySelector(".gold-knot [style*=stroke]"),
  );
// Holds all that moves in the section, its title included, at one moment of the drawing.
const hold = (page, share) =>
  page.evaluate(async (share) => {
    const knot = document.querySelector(".gold-knot");
    const [clock] = knot.getAnimations();
    const { delay, duration } = clock.effect.getTiming();
    for (const movement of document.getAnimations())
      if (movement.effect?.target?.closest("#invitation, .title-copies")) {
        movement.pause();
        movement.currentTime = delay + duration * share;
      }
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    // The stretch of each line that shows, from 0 to 1, and the thick strokes.
    const [long, short, thick] = knot.querySelectorAll("g path");
    const part = (line) => {
      if (line.style.visibility === "hidden") return 0;
      return parseFloat(line.style.strokeDasharray) / line.getTotalLength();
    };
    const box = thick.getBBox();
    return {
      long: part(long),
      short: part(short),
      thick: thick.getAttribute("d").match(/M(?![^M]*h0)/g)?.length ?? 0,
      box: [box.x, box.y, box.width, box.height],
    };
  }, share);

try {
  await Promise.all(
    languages.flatMap((lang) =>
      sizes.map(async (size) => {
        const name = `${lang} ${size.width}`;
        const page = await open(size, "&lang=" + lang);
        const original = (await markup(page)).replace(' data-waiting=""', "");
        assert.equal(await page.locator(".gold-knot[data-waiting]").count(), 1);
        await enter(page);
        await playing(page);

        const steps = [];
        for (const share of [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1])
          steps.push(await hold(page, share));
        const [first, early] = steps;
        assert.deepEqual([first.long, first.short, first.thick], [0, 0, 0]);
        assert.ok(early.long > 0 && early.short > 0, name + " from both sides");
        for (const line of ["long", "short", "thick"])
          for (const [j, step] of steps.slice(1).entries())
            assert.ok(step[line] >= steps[j][line], `${name} ${line} grows`);
        const last = steps.at(-1);
        assert.ok(last.long > 0.999 && last.short > 0.999, name);
        assert.equal(last.thick, 3);
        const end = await knot(page).screenshot();
        // The gold keeps its place on the thick strokes from the start.
        for (const { box } of steps)
          box.forEach((value, j) =>
            assert.ok(Math.abs(value - last.box[j]) < 0.5, name + " gold"),
          );

        await page.evaluate(() =>
          document.getAnimations().forEach((movement) => {
            if (movement.effect?.target?.closest("#invitation"))
              movement.finish();
          }),
        );
        await resting(page);
        assert.equal(await markup(page), original, name + " original again");
        const calm = await open(size, "&lang=" + lang, {
          reducedMotion: "reduce",
        });
        assert.equal(await markup(calm), original, name + " reduced motion");
        await enter(calm);
        const [ending, drawn, still] = await Promise.all(
          [end, knot(page).screenshot(), knot(calm).screenshot()].map(
            async (shot) =>
              sharp(await shot)
                .removeAlpha()
                .raw()
                .toBuffer(),
          ),
        );
        assert.equal(ending.length, drawn.length);
        assert.equal(still.length, drawn.length);
        // The same drawing differs a little along its edges each time the
        // browser paints it.
        const apart = (a, b) =>
          a.reduce((sum, value, j) => sum + Math.abs(value - b[j]), 0) /
          a.length;
        assert.ok(apart(drawn, still) < 0.5, name + " looks the same");
        assert.ok(apart(ending, drawn) < 0.5, name + " comes to rest unseen");
        await calm.close();

        // It plays once on each visit, also for a guest who has been further up.
        await page.evaluate(() => scrollTo(0, innerHeight * 0.3));
        await page.waitForTimeout(900);
        await enter(page);
        await page.waitForTimeout(900);
        assert.equal(await markup(page), original, name + " plays once");
        // After a pause at the opening photograph it is drawn again.
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(900);
        await enter(page);
        await page.waitForTimeout(1600);
        assert.notEqual(await markup(page), original, name + " plays again");
        await page.waitForTimeout(4000);
        assert.equal(await markup(page), original, name + " at rest again");
        await page.close();
      }),
    ),
  );

  // A turned phone and a new theme bring it to rest part way.
  for (const change of [
    (page) => page.setViewportSize({ width: 844, height: 390 }),
    (page) =>
      page.evaluate(() => {
        document.documentElement.dataset.theme = "midnight";
      }),
  ]) {
    const page = await open(sizes[2]);
    const original = (await markup(page)).replace(' data-waiting=""', "");
    await enter(page);
    await playing(page);
    await page.waitForTimeout(1200);
    await change(page);
    await page.waitForTimeout(200);
    assert.equal(await markup(page), original);
    await page.close();
  }
  console.log("Ampersand checks passed");
} finally {
  await browser.close();
}
