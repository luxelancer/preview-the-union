// Checks the stamp on the closing page: that it strikes once, leaves the artwork
// exactly as it was, and that its ring then eases into a slow turn.
// Usage: TEST_URL=http://localhost:3000 node tests/stamp.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { languages } from "./languages.mjs";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({
    channel: "chrome",
    args: ["--autoplay-policy=no-user-gesture-required"],
  })
  .catch(() => chromium.launch());
const sizes = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];
const hit = 560;

async function open(viewport, query = "", options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  page.on("pageerror", (e) => assert.fail(e.message));
  // Counts the knocks, and can stop the clock that tidies up.
  await page.addInitScript(() => {
    window.knocks = 0;
    const make = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      window.knocks++;
      return make.call(this);
    };
    const later = window.setTimeout;
    window.setTimeout = (run, time, ...rest) =>
      later(() => (window.held && time > 1500 ? 0 : run(...rest)), time);
  });
  await page.goto(url + "/?cover=0" + query, { waitUntil: "networkidle" });
  await page.addStyleTag({
    content:
      "html { scroll-behavior: auto !important } .hamburger { visibility: hidden !important }",
  });
  return page;
}
const enter = (page) =>
  page
    .locator(".farewell")
    .evaluate((el) =>
      el.scrollIntoView({ behavior: "instant", block: "center" }),
    );
const look = (page) =>
  page.evaluate(() => {
    const stamp = document.querySelector(".stamp"),
      motion = stamp.querySelector(".stamp-motion"),
      art = motion.querySelector(".orbit");
    const { left, top, width, height } = art.getBoundingClientRect();
    return {
      ring: stamp.dataset.ring,
      striking: "striking" in stamp.dataset,
      layers: stamp.querySelectorAll(".stamp-layer").length,
      seen: Number(getComputedStyle(motion).opacity),
      place: [left, top + scrollY, width, height],
      art: art.outerHTML,
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });
const striking = (page) =>
  page.waitForSelector(".stamp[data-striking]", { state: "attached" });
const struck = (page) =>
  page.waitForSelector('.stamp[data-ring="turning"]:not([data-striking])', {
    state: "attached",
  });
// Holds everything on the closing page at one moment of the strike.
const hold = (page, time) =>
  page.evaluate(async (time) => {
    window.held = true;
    const moving = document
      .getAnimations()
      .filter((movement) =>
        movement.effect?.target?.closest(".farewell, .title-copies"),
      );
    const clock = document.querySelector(".stamp-motion").getAnimations()[0];
    const { delay } = clock.effect.getTiming();
    for (const movement of moving) {
      movement.pause();
      movement.currentTime = delay + time;
    }
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
  }, time);
const angle = (page) =>
  page.evaluate(() => {
    const { a, b } = new DOMMatrix(
      getComputedStyle(document.querySelector(".stamp .orbit-ring")).transform,
    );
    return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  });
const pixels = async (page) =>
  sharp(await page.locator(".farewell").screenshot())
    .removeAlpha()
    .raw()
    .toBuffer();

try {
  await Promise.all(
    languages.flatMap((lang) =>
      sizes.map(async (size) => {
        const name = `${lang} ${size.width}`;
        const calm = await open(size, "&lang=" + lang, {
          reducedMotion: "reduce",
        });
        await enter(calm);
        const rest = await look(calm);
        assert.equal(rest.seen, 1, name + " reduced motion shows it");
        assert.equal(rest.ring, undefined);

        const page = await open(size, "&lang=" + lang);
        const before = await look(page);
        assert.deepEqual([before.seen, before.ring], [0, "still"], name);
        await enter(page);
        await striking(page);
        const [, , wide, tall] = rest.place;
        const steps = {};
        for (const time of [150, 400, 500, hit, hit + 60, 1000]) {
          await hold(page, time);
          steps[time] = await look(page);
          assert.equal(steps[time].wide, 0, name + " no sideways scroll");
          assert.equal(await angle(page), 0, name + " the ring holds still");
        }
        assert.equal(steps[150].seen, 0, name + " a still moment first");
        assert.ok(steps[400].place[2] > wide * 2.5, name + " starts near");
        assert.ok(steps[400].place[2] > steps[500].place[2], name + " falls");
        assert.equal(steps[hit].seen, 1, name + " whole at the strike");
        assert.ok(Math.abs(steps[hit].place[2] - wide) < wide * 0.03, name);
        assert.ok(steps[hit + 60].place[2] < wide * 0.97, name + " pressed");
        assert.ok(Math.abs(steps[1000].place[3] - tall) < 0.1, name);

        // It comes to rest as the page set it.
        await page.evaluate(() => {
          window.held = false;
          for (const movement of document.getAnimations())
            if (movement.effect?.target?.closest(".farewell, .title-copies"))
              movement.finish();
        });
        await struck(page);
        await page.waitForTimeout(100);
        const after = await look(page);
        assert.equal(after.layers, 0);
        assert.equal(after.seen, 1);
        assert.equal(after.art, rest.art, name + " the same artwork");
        after.place.forEach((value, j) =>
          assert.ok(Math.abs(value - rest.place[j]) < 0.1, name + " place"),
        );

        // The ring gathers speed and passes into its steady turn unnoticed.
        const turn = await page.evaluate(() => {
          const ring = document.querySelector(".stamp .orbit-ring"),
            moving = ring.getAnimations();
          moving.forEach((movement) => movement.pause());
          const list = [];
          for (let time = 0; time <= 8000; time += 100) {
            moving.forEach((movement) => (movement.currentTime = time));
            const { a, b } = new DOMMatrix(getComputedStyle(ring).transform);
            list.push((Math.atan2(b, a) * 180) / Math.PI);
          }
          moving.forEach((movement) => (movement.currentTime = 0));
          return list;
        });
        const paces = turn.slice(1).map((value, j) => value - turn[j]);
        assert.ok(Math.abs(turn[0]) < 0.01 && paces[0] < 0.1, name);
        paces.slice(1).forEach((pace, j) => {
          assert.ok(pace > paces[j] - 0.01, name + " never slows");
          assert.ok(pace - paces[j] < 0.06, name + " never jumps");
        });
        assert.ok(Math.abs(paces.at(-1) - 1) < 0.01, "36 seconds a round");
        await page.waitForTimeout(200);
        const [now, still] = await Promise.all([pixels(page), pixels(calm)]);
        assert.equal(now.length, still.length);
        const apart = now.reduce(
          (sum, value, j) => sum + Math.abs(value - still[j]),
          0,
        );
        assert.ok(apart / now.length < 0.1, name + " the same picture");

        // It strikes once on each visit. A guest who has only been further up
        // the page finds it in its place.
        await page.evaluate(() => scrollTo(0, innerHeight));
        await page.waitForTimeout(900);
        await enter(page);
        await page.waitForTimeout(900);
        const again = await look(page);
        assert.deepEqual([again.striking, again.seen], [false, 1], name);
        // After a pause at the opening photograph it comes down once more.
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(900);
        assert.equal((await look(page)).seen, 0, name + " is ready again");
        await enter(page);
        await striking(page);
        await struck(page);
        await page.waitForTimeout(100);
        const last = await look(page);
        assert.deepEqual([last.layers, last.seen], [0, 1], name);
        assert.equal(last.art, rest.art, name + " the same artwork again");
        await calm.close();
        await page.close();
      }),
    ),
  );

  // Whatever interrupts it, the stamp ends whole and in its place.
  const cases = {
    "in full": async () => {},
    "a turned phone": (page) =>
      page.setViewportSize({ width: 844, height: 390 }),
    "a new theme": (page) =>
      page.evaluate(() => {
        document.documentElement.dataset.theme = "midnight";
      }),
    "a link in the footer": (page) =>
      page.evaluate(() => {
        document.querySelector('#keepsake a[href="#home"]').click();
      }),
    "less motion": (page) => page.emulateMedia({ reducedMotion: "reduce" }),
  };
  await Promise.all(
    Object.entries(cases).map(async ([name, change]) => {
      const page = await open(sizes[2]);
      await enter(page);
      await striking(page);
      await page.waitForTimeout(2500);
      await change(page);
      await struck(page);
      const { layers, seen } = await look(page);
      assert.deepEqual([layers, seen], [0, 1], name);
      assert.equal(await page.evaluate(() => window.knocks), 0, "no music");
      await page.close();
    }),
  );

  // Without JavaScript the artwork is there, and turns as it does everywhere.
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(url + "/?cover=0");
  await plain.locator(".stamp .orbit").waitFor();
  assert.equal(await plain.locator(".stamp-motion[data-waiting]").count(), 0);
  await plain.close();

  // The knock is heard once with the music on, and not after it is stopped.
  await Promise.all(
    [false, true].map(async (stopped) => {
      const page = await open(sizes[0]);
      await page.locator(".music").first().click();
      await page.waitForFunction(() => !document.querySelector("audio").paused);
      await enter(page);
      await striking(page);
      if (stopped)
        await page.evaluate(() => document.querySelector("audio").pause());
      await struck(page);
      assert.equal(
        await page.evaluate(() => window.knocks),
        stopped ? 0 : 1,
        stopped ? "music stopped" : "music on",
      );
      await page.close();
    }),
  );
  console.log("Stamp checks passed");
} finally {
  await browser.close();
}
