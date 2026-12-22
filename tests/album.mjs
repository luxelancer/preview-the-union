// Checks the photo album: arriving, moving in, across and back.
// Usage: TEST_URL=http://localhost:3000 node tests/album.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { languages } from "./languages.mjs";
import AxeBuilder from "@axe-core/playwright";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());

async function open(options = {}, lang = "en") {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.goto(url + "/?cover=0&lang=" + lang);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector(".album[data-ready]");
  return page;
}
const show = (page) =>
  page
    .locator(".album")
    .evaluate((el) =>
      el.scrollIntoView({ behavior: "instant", block: "center" }),
    );
const count = (page, text) =>
  page.waitForFunction(
    (text) =>
      document.querySelector(".album-foot small").textContent === text &&
      !document.querySelector(".album").hasAttribute("data-moving"),
    text,
    { timeout: 6000 },
  );
const arrived = async (page) => {
  await show(page);
  await page.waitForFunction(
    () =>
      !document.querySelector(".album[data-moving]") &&
      !document.querySelector(".album-foot[data-hidden]"),
    null,
    { timeout: 9000 },
  );
};
// Where each photograph is against the wall, and how it is shaped.
const places = (page) =>
  page.locator(".album").evaluate((wall) => {
    const frame = wall.getBoundingClientRect();
    return {
      width: frame.width,
      height: frame.height,
      photos: [...wall.querySelectorAll("button")].map((button) => {
        const box = button.getBoundingClientRect();
        const img = button.querySelector("img");
        return {
          left: box.left - frame.left,
          top: box.top - frame.top,
          right: box.right - frame.left,
          bottom: box.bottom - frame.top,
          ratio: box.width / box.height,
          natural: img.naturalWidth / img.naturalHeight,
          shown: getComputedStyle(button).visibility === "visible",
        };
      }),
    };
  });
const inside = (wall, photo) =>
  photo.left > -1 &&
  photo.top > -1 &&
  photo.right < wall.width + 1 &&
  photo.bottom < wall.height + 1;

async function layouts(lang) {
  const page = await open({ viewport: { width: 1440, height: 900 } }, lang);
  await arrived(page);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1280, 640],
    [1440, 900],
    [1912, 975],
    [2560, 1300],
  ]) {
    const name = `${lang} ${width}: `;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".album img")].every(
        (img) => img.naturalWidth,
      ),
    );
    const whole = await places(page);
    for (const photo of whole.photos) {
      assert.ok(photo.shown && inside(whole, photo), name + "whole wall");
      assert.ok(
        Math.abs(photo.ratio / photo.natural - 1) < 0.02,
        name + `a photograph is cropped (${photo.ratio}, ${photo.natural})`,
      );
    }
    whole.photos.forEach((a, i) =>
      whole.photos
        .slice(i + 1)
        .forEach((b) =>
          assert.ok(
            a.right <= b.left ||
              b.right <= a.left ||
              a.bottom <= b.top ||
              b.bottom <= a.top,
            name + "photographs overlap",
          ),
        ),
    );
    assert.ok(whole.height <= Math.max(height * 0.86, 260), name + "too tall");
    await page.locator(".album button").nth(4).click();
    await count(page, "5 / 6");
    const close = await places(page);
    const photo = close.photos[4];
    assert.ok(inside(close, photo), name + "close photograph is cut off");
    assert.ok(
      Math.abs(photo.right - photo.left - close.width) < 2 ||
        Math.abs(photo.bottom - photo.top - close.height) < 2,
      name + "close photograph doesn't fill the wall",
    );
    // Nothing on the page may move when the view does.
    assert.equal(close.height, whole.height);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
      name + "sideways scroll",
    );
    await page.locator(".album button").nth(4).click();
    await count(page, "6");
  }
  await page.close();
}

// On a phone the wall may be half off the screen when a photograph is chosen.
async function inSight() {
  const page = await open({ viewport: { width: 390, height: 844 } });
  await arrived(page);
  for (const [block, nth] of [
    ["start", 0],
    ["end", 5],
  ]) {
    await page.locator(".album").evaluate((el, block) => {
      const { height } = el.getBoundingClientRect();
      el.scrollIntoView({ behavior: "instant", block });
      const by = block === "start" ? -(innerHeight - height * 0.55) : 380;
      scrollBy({ top: by, behavior: "instant" });
    }, block);
    const photo = page.locator(".album button").nth(nth);
    await photo.click();
    await count(page, nth + 1 + " / 6");
    const box = await photo.boundingBox();
    assert.ok(
      box.y > -2 && box.y + box.height < 846,
      `photograph ${nth + 1} opens off the screen (${box.y}, ${box.height})`,
    );
    await photo.click();
    await count(page, "6");
  }
  await page.close();
}

async function arrival() {
  const page = await open({ viewport: { width: 1440, height: 900 } });
  await show(page);
  await page.waitForSelector(".album[data-moving]");
  // Midway every photograph on show is on one and the same wall.
  for (let i = 0; i < 6; i++) {
    const { photos } = await places(page);
    const [a, b] = photos;
    if (a.shown && b.shown)
      assert.ok(
        Math.abs(a.top - b.top) < 1 && b.left > a.right,
        "photographs are out of step",
      );
    await page.waitForTimeout(150);
  }
  await arrived(page);
  // It arrives once.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await show(page);
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".album[data-moving]").count(), 0);

  // A guest may choose a photograph before the arrival has ended.
  const other = await open({ viewport: { width: 1440, height: 900 } });
  await show(other);
  await other.waitForSelector(".album[data-moving]");
  await other.waitForTimeout(500);
  await other.locator(".album-foot button").last().click({ force: true });
  await count(other, "1 / 6");
  await Promise.all([page.close(), other.close()]);
}

async function keyboard() {
  const page = await open({ viewport: { width: 1440, height: 900 } });
  await arrived(page);
  const focused = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".album button")].indexOf(
        document.activeElement,
      ),
    );
  await page.locator(".album button").first().focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await focused(), 1);
  await page.keyboard.press("Enter");
  await count(page, "2 / 6");
  for (const text of ["3 / 6", "4 / 6"]) {
    await page.keyboard.press("ArrowRight");
    await count(page, text);
  }
  assert.equal(await focused(), 3);
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() => document.activeElement.ariaLabel),
    "Previous photo",
  );
  await page.keyboard.press("Escape");
  await count(page, "6");
  assert.equal(await focused(), 3);
  // The last photograph leads back to the whole wall.
  await page.locator(".album button").last().click();
  await count(page, "6 / 6");
  await page.locator(".album-foot button").last().click();
  await count(page, "6");

  // A mouse can pull the view across as well.
  await page.locator(".album button").first().click();
  await count(page, "1 / 6");
  const box = await page.locator(".album").boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(900, y);
  await page.mouse.down();
  await page.mouse.move(400, y, { steps: 8 });
  await page.mouse.up();
  await count(page, "2 / 6");
  // A resize close up keeps the same photograph in view.
  await page.setViewportSize({ width: 700, height: 900 });
  await page.waitForTimeout(250);
  const wall = await places(page);
  assert.ok(inside(wall, wall.photos[1]));

  const { violations } = await new AxeBuilder({ page })
    .include("#gallery")
    .analyze();
  assert.deepEqual(
    violations.map((v) => v.id),
    [],
  );
  await page.close();
}

async function touch() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(url + `/?cover=0&lang=${languages.at(-1)}&theme=burgundy`);
  await page.waitForSelector(".album[data-ready]");
  await arrived(page);
  const client = await context.newCDPSession(page);
  const swipe = async (dx, dy) => {
    const box = await page.locator(".album").boundingBox();
    const from = { x: 195 - dx / 2, y: box.y + box.height / 2 - dy / 2 };
    const send = (type, points) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await send("touchStart", [from]);
    for (let i = 1; i <= 10; i++) {
      await send("touchMove", [
        { x: from.x + (dx * i) / 10, y: from.y + (dy * i) / 10 },
      ]);
      await page.waitForTimeout(16);
    }
    await send("touchEnd", []);
    await page.waitForTimeout(500);
  };
  const scroll = () => page.evaluate(() => window.scrollY);
  let before = await scroll();
  await swipe(4, -200);
  assert.ok((await scroll()) > before + 80, "the whole wall blocks scrolling");
  // A tap on a page that still glides only stops it.
  await page.waitForTimeout(1200);
  await show(page);
  await page.locator(".album button").nth(1).tap();
  await count(page, "2 / 6");
  before = await scroll();
  await swipe(-200, 6);
  await count(page, "3 / 6");
  await swipe(200, 6);
  await count(page, "2 / 6");
  assert.equal(await scroll(), before);
  await swipe(4, 200);
  assert.ok((await scroll()) < before - 80, "a close photograph blocks it");
  await count(page, "2 / 6");
  await context.close();
}

async function calm() {
  const page = await open({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  await show(page);
  await page.waitForTimeout(100);
  assert.equal(await page.locator(".album[data-moving]").count(), 0);
  const whole = await places(page);
  assert.ok(whole.photos.every((photo) => inside(whole, photo)));
  await page.locator(".album button").nth(2).click();
  await page.waitForTimeout(50);
  const close = await places(page);
  assert.ok(close.photos[2].bottom - close.photos[2].top > whole.height * 0.9);
  await page.close();

  // Without scripts the whole album is still there.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto(url + "/?cover=0&lang=en");
  const sizes = await Promise.all(
    [0, 1, 5].map((i) => plain.locator(".album button").nth(i).boundingBox()),
  );
  assert.ok(sizes.every((box) => box.width > 80 && box.height > 80));
  await context.close();
}

try {
  await Promise.all([
    ...languages.map(layouts),
    arrival(),
    inSight(),
    keyboard(),
    touch(),
    calm(),
  ]);
  console.log("Photo album passed.");
} finally {
  await browser.close();
}
