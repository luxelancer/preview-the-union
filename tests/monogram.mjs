// The opening of a demo seen without its photograph (?photo=0): the couple's
// raised initials, in every theme and both languages.
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright-core";
import { languages } from "./languages.mjs";

const origin = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const sizes = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1024, 1366],
  [844, 390],
  [1440, 900],
];
const themes = ["olive", "burgundy", "sand", "midnight"];
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(response.url());
    if (/hero/.test(response.url())) problems.push("loaded the photograph");
  });
  for (const theme of themes)
    for (const l of languages) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.goto(`${origin}/?photo=0&cover=0&lang=${l}&theme=${theme}`, {
          waitUntil: "networkidle",
        });
        const seen = await page.evaluate(() => {
          const box = (element) => element.getBoundingClientRect();
          const crest = box(document.querySelector(".monogram")),
            controls = box(document.querySelector(".utilities"));
          const touches = (other) =>
            crest.left < other.right &&
            crest.right > other.left &&
            crest.top < other.bottom &&
            crest.bottom > other.top;
          const words = [
            ...document.querySelectorAll(
              ".headline h1 i, .fitted > span, .headline p, .headline time, .scroll",
            ),
          ].map((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getBoundingClientRect();
          });
          return {
            wide: document.documentElement.scrollWidth > innerWidth,
            photo: !!document.querySelector("#home .photo"),
            covered: [...words, controls].some(touches),
            inside: crest.left >= 0 && crest.right <= innerWidth,
            size: crest.width,
          };
        });
        const where = `${theme} ${l} ${width}`;
        assert.equal(seen.wide, false, where);
        assert.equal(seen.photo, false, where);
        assert.equal(seen.covered, false, where + " wreath meets the words");
        assert.ok(seen.inside && seen.size > 180, where + " " + seen.size);
      }
      const { violations } = await new AxeBuilder({ page })
        .include("#home")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      assert.deepEqual(violations, []);
    }
  await context.close();
  assert.deepEqual(problems, []);

  // Out of the envelope, with motion, from both of its shapes.
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const moving = await browser.newPage({ viewport: { width, height } });
    await moving.goto(`${origin}/?photo=0&lang=en#to=Ravi`, {
      waitUntil: "networkidle",
    });
    await moving.click(".envelope");
    await moving.waitForSelector('[data-print="out"]');
    await moving.waitForTimeout(500);
    const off = await moving.evaluate(() => {
      const box = (name) =>
        document.querySelector(name).getBoundingClientRect();
      const crest = box(".monogram"),
        envelope = box(".envelope");
      return Math.abs(
        crest.left + crest.width / 2 - envelope.left - envelope.width / 2,
      );
    });
    assert.ok(off < 4, "the monogram rises in the middle, off by " + off);
    await moving.waitForSelector("#home.inside");
    await moving.close();
  }

  // With its photograph, the page has no monogram.
  const usual = await browser.newPage();
  await usual.goto(`${origin}/?cover=0`, { waitUntil: "networkidle" });
  assert.equal(await usual.locator(".monogram, .engraved").count(), 0);
  assert.equal(await usual.locator("#home .photo").count(), 1);
  console.log("The opening without a photograph passed.");
} finally {
  await browser.close();
}
