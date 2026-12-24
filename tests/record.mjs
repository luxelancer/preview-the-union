// Checks the record that plays the music in the default edition.
// Usage: TEST_URL=http://localhost:3000 node tests/record.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { languages, telugu } from "./languages.mjs";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());

async function open(options = {}, query = "?cover=0&lang=en") {
  const page = await browser.newPage(options);
  page.on("pageerror", (e) => assert.fail(e.message));
  // Note the angle and time of every frame the record draws.
  await page.addInitScript(() => {
    window.turns = [];
    const rotate = CanvasRenderingContext2D.prototype.rotate;
    CanvasRenderingContext2D.prototype.rotate = function (angle) {
      if (this.canvas.className === "record")
        window.turns.push([performance.now(), angle / (2 * Math.PI)]);
      return rotate.call(this, angle);
    };
  });
  await page.goto(url + "/" + query, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.turns.length);
  return page;
}
const last = (page) => page.evaluate(() => window.turns.at(-1)[1]);
const paused = (page) =>
  page.locator("audio").evaluateAll((all) => all.map((a) => a.paused));
const moves = async (page) => {
  const before = await page.evaluate(() => window.turns.length);
  await page.waitForTimeout(300);
  return (await page.evaluate(() => window.turns.length)) > before + 3;
};
const apart = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

// The guest goes to another tab, window or app, and comes back.
async function leaving() {
  const page = await open({ viewport: { width: 390, height: 844 } });
  const go = (hidden, focused) =>
    page.evaluate(
      ([hidden, focused]) => {
        const was = document.hidden;
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => hidden,
        });
        document.hasFocus = () => focused;
        window.dispatchEvent(new Event(focused ? "focus" : "blur"));
        if (hidden !== was)
          document.dispatchEvent(new Event("visibilitychange"));
      },
      [hidden, focused],
    );
  const song = () =>
    page
      .locator("audio")
      .evaluate((a) => ({ at: a.currentTime, volume: a.volume }));
  // A page that is silent stays silent.
  await go(true, false);
  await go(false, true);
  await page.waitForTimeout(300);
  assert.deepEqual(await paused(page), [true]);
  await page.click(".vinyl");
  await page.waitForTimeout(1000);
  for (const hidden of [true, false]) {
    await go(hidden, false);
    // A hidden page stops at once, and one that still shows fades first.
    if (!hidden) await page.waitForTimeout(600);
    assert.deepEqual(await paused(page), [true], "stops, hidden " + hidden);
    const left = await song();
    await page.waitForTimeout(500);
    await go(false, true);
    await page.waitForTimeout(1300);
    assert.deepEqual(await paused(page), [false], "goes on");
    const now = await song();
    assert.ok(now.at >= left.at && now.at < left.at + 2, "from where it was");
    assert.ok(Math.abs(now.volume - 0.62) < 0.01, "volume " + now.volume);
  }
  // Leaving and returning in a hurry, even half way through a fade.
  for (let k = 0; k < 6; k++) {
    await go(k % 2 === 0, false);
    await page.waitForTimeout(k * 40);
    await go(false, true);
  }
  await page.waitForTimeout(1300);
  assert.deepEqual(await paused(page), [false]);
  assert.ok(Math.abs((await song()).volume - 0.62) < 0.01);
  // The click on the record that brings the guest back does not stop it again.
  await go(false, false);
  await page.waitForTimeout(600);
  await go(false, true);
  await page.click(".vinyl");
  await page.waitForTimeout(700);
  assert.deepEqual(await paused(page), [false]);
  // What the guest has paused stays paused.
  await page.click(".vinyl");
  await page.waitForTimeout(700);
  await go(true, false);
  await go(false, true);
  await page.waitForTimeout(700);
  assert.deepEqual(await paused(page), [true]);
  assert.equal(await page.locator(".audio-error").count(), 0);
  await page.close();
}

async function playing() {
  const page = await open({ viewport: { width: 1440, height: 900 } });
  assert.deepEqual(await paused(page), [true], "silent until asked");
  assert.equal(await moves(page), false);
  await page.locator(".vinyl").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  assert.deepEqual(await paused(page), [false]);
  // One revolution every seven seconds, at a steady speed.
  const speed = await page.evaluate(async () => {
    const from = window.turns.at(-1);
    await new Promise((done) => setTimeout(done, 3000));
    const to = window.turns.at(-1);
    return ((to[1] - from[1] + 1) % 1) / ((to[0] - from[0]) / 7000);
  });
  assert.ok(Math.abs(speed - 1) < 0.03, "speed " + speed);

  // Resizing and changing language leave the angle and the song alone.
  const before = await page.evaluate(() => window.turns.at(-1));
  await page.setViewportSize({ width: 390, height: 844 });
  if (telugu) await page.click(".language");
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => window.turns.at(-1));
  const due = (before[1] + (after[0] - before[0]) / 7000) % 1;
  assert.ok(apart(after[1], due) < 0.03, "keeps turning from its angle");
  assert.deepEqual(await paused(page), [false]);

  await page.click(".vinyl");
  await page.waitForTimeout(1500);
  assert.deepEqual(await paused(page), [true]);
  assert.equal(await moves(page), false, "stops with the music");
  const rest = await last(page);
  await page.evaluate(() => (window.turns.length = 0));
  await page.click(".vinyl");
  await page.waitForFunction(() => window.turns.length);
  assert.ok(
    apart(await page.evaluate(() => window.turns[0][1]), rest) < 0.02,
    "resumes from the same angle",
  );

  // Out of sight, the drawing stops but the song goes on.
  await page.evaluate(() => scrollTo({ top: 2000, behavior: "instant" }));
  await page.waitForTimeout(200);
  assert.equal(await moves(page), false);
  assert.deepEqual(await paused(page), [false]);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(200);
  assert.ok(await moves(page));
  await page.close();
}

async function layout(lang) {
  for (const query of ["?cover=0&lang=" + lang, "?lang=" + lang]) {
    const page = await open({}, query);
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [390, 844],
      [768, 1024],
      [844, 390],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      const box = await page.evaluate(() => {
        const at = (name) =>
          document.querySelector(name)?.getBoundingClientRect().toJSON();
        return {
          record: at(".vinyl"),
          language: at(".language"),
          menu: at(".hamburger"),
          home: at("#home"),
          bar: getComputedStyle(document.querySelector("header"))
            .backgroundColor,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      const { record, language, menu, home, bar } = box;
      const middle = (r) => r.top + r.height / 2;
      assert.ok(record.width >= 44 && record.width === record.height);
      assert.equal(!!language, telugu);
      if (language) {
        assert.ok(
          record.left >= language.right + 4,
          "beside the language button",
        );
        assert.ok(language.left >= 0);
        assert.ok(Math.abs(middle(record) - middle(language)) < 1);
      }
      if (menu.width) assert.ok(menu.left >= record.right);
      assert.ok(record.top >= 0 && record.left >= 0 && !box.overflow);
      assert.ok(home.top === 0, "the photo reaches the top edge");
      assert.equal(bar, "rgba(0, 0, 0, 0)", "no bar behind the controls");
    }
    await page.close();
  }
}

async function calm() {
  const page = await open({ reducedMotion: "reduce" });
  await page.click(".vinyl");
  await page.waitForTimeout(600);
  assert.deepEqual(await paused(page), [false]);
  assert.equal(await moves(page), false, "reduced motion");
  assert.equal(
    await page
      .locator(".vinyl")
      .evaluate((el) => getComputedStyle(el).outlineStyle),
    "solid",
  );
  await page.close();
}

// The song starts with the tap on the envelope and rises while it opens.
async function envelope() {
  const page = await open({}, "?lang=en#to=Ravi");
  await page.evaluate(() => {
    const player = document.querySelector("audio");
    window.levels = [];
    document.querySelector(".envelope").addEventListener("click", () => {
      window.tapped = performance.now();
      const note = () => {
        window.levels.push(player.volume);
        if (window.levels.length < 400) requestAnimationFrame(note);
      };
      requestAnimationFrame(note);
    });
    player.addEventListener("playing", () => {
      window.heard = performance.now() - window.tapped;
    });
  });
  assert.deepEqual(await paused(page), [true]);
  await page.click(".envelope");
  await page.waitForSelector("#home.inside", { timeout: 9000 });
  await page.waitForTimeout(500);
  const { heard, levels, top, hash } = await page.evaluate(() => ({
    heard: window.heard,
    levels: window.levels,
    top: scrollY,
    hash: location.hash,
  }));
  assert.ok(heard < 1000, "song starts after " + heard);
  assert.ok(levels[0] < 0.05 && Math.abs(levels.at(-1) - 0.62) < 0.001);
  assert.ok(
    levels.every(
      (v, n) => !n || (v >= levels[n - 1] && v - levels[n - 1] < 0.2),
    ),
    "rises smoothly",
  );
  assert.equal(top, 0);
  assert.equal(hash, "#to=Ravi", "keeps the guest's name");
  assert.ok(await moves(page), "the record turns with the song");
  await page.close();

  // A guest who has already turned the music off keeps the silence.
  const quiet = await open({}, "?lang=te");
  await quiet.click(".vinyl");
  await quiet.waitForTimeout(800);
  await quiet.click(".vinyl");
  await quiet.waitForFunction(() => document.querySelector("audio").paused);
  await quiet.click(".envelope");
  await quiet.waitForSelector("#home.inside", { timeout: 9000 });
  assert.deepEqual(await paused(quiet), [true]);
  await quiet.close();
}

// A missing song never holds up the envelope, and the record can retry.
async function missing() {
  const page = await browser.newPage();
  await page.route("**/*.mp3", (route) => route.abort());
  await page.goto(url + "/?lang=en", { waitUntil: "networkidle" });
  await page.click(".envelope");
  await page.waitForSelector("#home.inside", { timeout: 9000 });
  assert.equal(await page.locator(".audio-error").count(), 0);
  await page.click(".vinyl");
  await page.waitForSelector(".audio-error");
  await page.unroute("**/*.mp3");
  await page.click(".vinyl");
  await page.waitForFunction(() => !document.querySelector("audio").paused);
  assert.equal(await page.locator(".audio-error").count(), 0);
  await page.close();
}

try {
  await Promise.all([
    envelope(),
    missing(),
    playing(),
    leaving(),
    ...languages.map(layout),
    calm(),
  ]);
  console.log("Record checks complete");
} finally {
  await browser.close();
}
