// Checks what plays again for a guest who goes back to the opening photograph.
// Words to read never go away, and nobody who comes from below or from the menu
// has to wait.
// Usage: TEST_URL=http://localhost:3000 node tests/again.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = process.env.TEST_URL ?? "http://localhost:3000";
const browser = await chromium
  .launch({ channel: "chrome" })
  .catch(() => chromium.launch());
const again = [
  "invitation",
  "couple",
  "story",
  "events",
  "gallery",
  "keepsake",
];

const waiting = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main section, footer")]
      .filter((part) => part.querySelector("[data-waiting], .motion-ready"))
      .map(({ id }) => id),
  );
async function walk(page, to = Infinity) {
  let ended = false;
  while (!ended) {
    ended = await page.evaluate((to) => {
      const end = Math.min(
        to,
        document.documentElement.scrollHeight - innerHeight,
      );
      scrollTo(0, Math.min(end, scrollY + innerHeight * 0.5));
      return scrollY >= end - 2;
    }, to);
    await page.waitForTimeout(1300);
  }
  // The stamp comes last.
  await page.waitForTimeout(4500);
}
const top = async (page) => {
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(900);
};

try {
  await Promise.all(
    [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ].map(async (viewport) => {
      const page = await browser.newPage({ viewport });
      const issues = [];
      page.on("pageerror", (error) => issues.push(error.message));
      await page.goto(url + "/?lang=en&cover=0", { waitUntil: "networkidle" });
      await page.addStyleTag({
        content: "html { scroll-behavior: auto !important }",
      });
      await walk(page);
      assert.deepEqual(await waiting(page), []);

      // Going up, or nearly to the top, changes nothing.
      await page.evaluate(() => scrollTo(0, innerHeight * 0.5));
      await page.waitForTimeout(900);
      assert.deepEqual(await waiting(page), []);

      // Back at the photograph, the parts below it are ready for a second time.
      await top(page);
      assert.deepEqual(await waiting(page), again);
      assert.deepEqual(
        await page.evaluate(() =>
          [
            "#couple figcaption",
            "#story .words",
            "#events .event-text",
            "#invitation h3",
          ].filter((words) =>
            [...document.querySelectorAll(words)].some(
              (part) =>
                part.querySelector("[data-waiting]") ||
                part.matches("[data-waiting]") ||
                getComputedStyle(part).opacity !== "1",
            ),
          ),
        ),
        [],
        "words to read stay in place",
      );
      await walk(page);
      assert.deepEqual(await waiting(page), []);

      // What a guest has flown past is there for one who comes back up.
      await top(page);
      await page.evaluate(() => {
        const { top } = document
          .getElementById("wedding")
          .getBoundingClientRect();
        scrollTo(0, top);
      });
      await page.waitForTimeout(1500);
      assert.deepEqual(
        (await waiting(page)).filter((id) =>
          ["invitation", "couple", "story"].includes(id),
        ),
        [],
      );

      // The menu leads straight to something, which is there at once.
      await top(page);
      assert.ok((await waiting(page)).includes("story"));
      await page.click(".hamburger");
      await page.click('dialog.drawer a[href="#story"]');
      await page.waitForFunction(
        () =>
          Math.abs(
            document.getElementById("story").getBoundingClientRect().top,
          ) < 5,
      );
      assert.deepEqual(await waiting(page), []);
      assert.deepEqual(issues, []);
      await page.close();

      // A guest who only had a peep at a section has not finished with it.
      const short = await browser.newPage({ viewport });
      await short.goto(url + "/?lang=en&cover=0", { waitUntil: "networkidle" });
      await walk(short, viewport.height * 0.6);
      const before = await waiting(short);
      await top(short);
      assert.deepEqual(await waiting(short), before);
      await short.close();
    }),
  );
  console.log("Checks for a second visit passed");
} finally {
  await browser.close();
}
