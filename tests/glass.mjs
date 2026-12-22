// Checks the misted glass and the water over the opening photograph.
// Usage: TEST_URL=http://localhost:3000 node tests/glass.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = process.env.TEST_URL ?? "http://localhost:3000";
// Draws in software, so the result is the same on a computer without graphics.
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? "chrome",
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const canvas = ".opening-glass canvas";
const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};
const laptop = { viewport: { width: 1440, height: 900 } };

async function open(options, query = "", prepare = () => {}) {
  const page = await browser.newPage(options);
  page.on("pageerror", (e) => assert.fail(e.message));
  // The site refuses to draw in software. Here that is all there is.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, settings) {
      if (settings) settings.failIfMajorPerformanceCaveat = false;
      return original.call(this, kind, settings);
    };
    const ask = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === 0x9246 || name === this.RENDERER
        ? "Test"
        : ask.call(this, name);
    };
  });
  await prepare(page);
  await page.goto(`${url}/?lang=en${query}`);
  return page;
}
const ready = (page) =>
  page.waitForFunction(
    (canvas) => document.querySelector(canvas)?.glass,
    canvas,
  );
const shown = (page) =>
  page
    .locator(".opening-glass")
    .evaluate((el) => "on" in el.dataset && getComputedStyle(el).opacity > 0);
// Stops the clock, so that the test moves it on.
const hold = (page) =>
  page.locator(canvas).evaluate((el) => {
    el.glass.run = () => {};
  });
const step = (page, seconds) =>
  page.locator(canvas).evaluate((el, seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) el.glass.step(1 / 60);
  }, seconds);
const photograph = (page) =>
  page.locator(".opening-photo .photo").evaluate((img) => img.currentSrc);

async function breakSeal(page) {
  await page.click(".envelope");
  await page.waitForSelector("#home.inside");
}

const checks = {
  async "clears once and rests on the photograph"() {
    for (const options of [phone, laptop]) {
      const page = await open(options);
      await ready(page);
      await hold(page);
      assert(await shown(page), "The photograph leaves the envelope misted");
      await breakSeal(page);
      assert(await shown(page), "It is still misted as it lands");
      await step(page, 8.2);
      assert(!(await shown(page)), "The canvas rests once the glass is clear");
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        options.viewport.width,
      );
      await page.close();
    }
  },
  async "answers touch, scrolls and leaves the controls alone"() {
    const page = await open(phone, "&cover=0");
    await ready(page);
    await page.waitForFunction(
      () =>
        !document.querySelector(".opening-photo .photo").getAnimations().length,
    );
    await page.locator(canvas).evaluate((el) => {
      const press = el.glass.press;
      window.presses = 0;
      el.glass.press = (...at) => {
        window.presses++;
        press.apply(el.glass, at);
      };
    });
    const session = await page.context().newCDPSession(page);
    const touch = (type, x, y) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    const top = () => page.evaluate(() => scrollY);
    await touch("touchStart", 60, 300);
    for (let i = 1; i < 9; i++) await touch("touchMove", 60 + i * 25, 300);
    assert(await shown(page), "A sideways stroke moves the water");
    await touch("touchEnd");
    assert.equal(await top(), 0, "and does not scroll the page");
    await touch("touchStart", 200, 600);
    for (let i = 1; i < 12; i++) await touch("touchMove", 200, 600 - i * 30);
    await touch("touchEnd");
    await page.waitForTimeout(500);
    assert((await top()) > 100, "A stroke upwards still scrolls the page");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const before = await page.evaluate(() => window.presses);
    await page.tap(".hamburger");
    await page.waitForTimeout(300);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(900);
    await page.tap(".scroll");
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => window.presses), before);
    assert((await top()) > 700, "The scroll link still works over the water");
    await page.close();
  },
  async "follows a turned phone"() {
    const page = await open(phone);
    await ready(page);
    const upright = await photograph(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(1500);
    await ready(page);
    assert.notEqual(await photograph(page), upright);
    assert(await shown(page), "The other photograph is misted too");
    await breakSeal(page);
    await page.setViewportSize(phone.viewport);
    // Turning it later leaves the plain photograph.
    await page.waitForSelector(".opening-glass:not([data-on])", {
      state: "attached",
      timeout: 5000,
    });
    await page.close();
  },
  async "returns after the browser takes the canvas away"() {
    const page = await open(laptop, "&cover=0");
    await ready(page);
    await page.locator(canvas).evaluate((el) => {
      el.id = "taken";
      el.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext();
    });
    await page.waitForSelector("#taken", { state: "detached" });
    await ready(page);
    await page.close();
  },
  async "gives way to the photograph"() {
    const calm = await open({ ...phone, reducedMotion: "reduce" });
    await breakSeal(calm);
    await calm.waitForTimeout(1200);
    assert.equal(await calm.locator(canvas).count(), 0, "Reduced motion");
    await calm.close();
    const plain = await open(phone, "", (page) =>
      page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
      }),
    );
    await breakSeal(plain);
    assert.equal(await plain.locator(canvas).count(), 0, "No WebGL 2");
    await plain.close();
    const initials = await open(phone, "&photo=0");
    assert.equal(await initials.locator(".opening-glass").count(), 0);
    await initials.close();
  },
  async "suits the speed of the device"() {
    const page = await open(phone, "&cover=0");
    await ready(page);
    const judge = (rates) =>
      page.locator(canvas).evaluate(({ glass }, [base, perPixel]) => {
        glass.quality = 1;
        glass.capped = glass.ended = false;
        glass.before = glass.frames = glass.spent = 0;
        for (let i = 0; i < 300 && !glass.ended; i++)
          glass.judge(base + perPixel * glass.quality ** 2);
        return [glass.quality === 1, glass.ended];
      }, rates);
    assert.deepEqual(await judge([16.7, 0]), [true, false], "Smooth");
    assert.deepEqual(await judge([33.4, 0]), [true, false], "Saving power");
    assert.deepEqual(await judge([8, 50]), [false, false], "Fewer pixels help");
    assert.deepEqual(await judge([70, 0]), [false, true], "Much too slow");
    await page.close();
  },
};

try {
  await Promise.all(
    Object.entries(checks).map(async ([name, check]) => {
      await check();
      console.log("✓ " + name);
    }),
  );
} finally {
  await browser.close();
}
