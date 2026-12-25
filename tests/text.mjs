// Checks the text motion: titles, the lines that follow, and that no guest is
// left waiting for hidden words. Also that nothing plays before it is reached.
// Usage: TEST_URL=http://localhost:3000 node tests/text.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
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
    content: "html { scroll-behavior: auto !important }",
  });
  return page;
}
const show = (page, selector) =>
  page
    .locator(selector)
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
// Text on the screen that a guest cannot see, and anything left behind.
const unseen = (page, within = "main, footer") =>
  page.evaluate(
    (within) => ({
      waiting: [
        ...document.querySelectorAll(`:is(${within}) [data-waiting]`),
      ].filter((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        const seen = Math.min(bottom, innerHeight) - Math.max(top, 0);
        return seen > (bottom - top) / 2;
      }).length,
      copies: document.querySelectorAll(".title-copies").length,
      cuts: [...document.querySelectorAll("main *, footer *")].filter(
        (el) => el.style?.clipPath,
      ).length,
    }),
    within,
  );
const rested = { waiting: 0, copies: 0, cuts: 0 };
const places = (page) =>
  page.evaluate(() =>
    // A closed popover has no place on the page.
    [...document.querySelectorAll("main :is(h2, h3, p, time, .btn)")]
      .filter((el) => !el.closest("[popover]:not(:popover-open)"))
      .map((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return [left, top + scrollY, width, height];
      }),
  );

try {
  for (const lang of languages)
    for (const size of sizes) {
      const page = await open(size, "&lang=" + lang);
      const height = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );
      let played = 0;
      for (const id of [
        "invitation",
        "couple",
        "story article",
        "events",
        "wedding",
        "venue article",
        "gallery",
        "reply",
      ]) {
        const title = id === "invitation" ? ".salutation" : `#${id} h2`;
        // A short section may have played beside the one before it.
        if (!(await page.locator(title + "[data-waiting]").count())) continue;
        played++;
        await show(page, "#" + id);
        await page.waitForSelector(".title-copies", { state: "attached" });
        // Large at first, wholly on the screen, and hidden from screen readers.
        const copies = page.locator(".title-copies");
        assert.equal(await copies.count(), 1, `${id} ${size.width}`);
        assert.equal(await copies.getAttribute("aria-hidden"), "true");
        const drawn = await copies
          .locator("span")
          .evaluateAll((spans) =>
            spans.map((span) => span.getBoundingClientRect().toJSON()),
          );
        for (const { left, right, top, bottom } of drawn) {
          assert.ok(left >= 0 && right <= size.width, id + " fits across");
          assert.ok(top >= 0 && bottom <= size.height, id + " fits down");
        }
        const own = await page
          .locator(title)
          .evaluate((el) => el.getBoundingClientRect().height);
        assert.ok(Math.max(...drawn.map((b) => b.height)) >= own / 4, id);
        // The words of the story wait for its photograph.
        await page.waitForTimeout(id.startsWith("story") ? 7000 : 5400);
        assert.deepEqual(
          await unseen(page, "#" + id),
          rested,
          `${id} ${size.width}`,
        );
      }
      assert.ok(played >= 4);
      // Nothing has moved the page, and all of it rests where it belongs.
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollHeight),
        height,
      );
      const calm = await open(size, "&lang=" + lang, {
        reducedMotion: "reduce",
      });
      assert.equal(
        await calm.locator("[data-waiting], .motion-ready").count(),
        0,
      );
      const still = await places(calm);
      for (const [j, box] of (await places(page)).entries())
        assert.ok(
          box.every((value, k) => Math.abs(value - still[j][k]) < 1),
          `${box} should be ${still[j]}`,
        );
      await calm.close();
      await page.close();
    }

  // A guest who races to the end and back up again finds every word in place.
  for (const size of [sizes[0], sizes[2]]) {
    const page = await open(size);
    await page.evaluate(async () => {
      const end = document.documentElement.scrollHeight - innerHeight;
      for (let y = 0; y < end; y += innerHeight / 3) {
        scrollTo(0, y);
        await new Promise(requestAnimationFrame);
      }
      scrollTo(0, end);
    });
    await page.waitForTimeout(3800);
    assert.deepEqual(await unseen(page), rested);
    await page.close();
  }

  // At a walking pace nothing starts before the guest has reached it, and
  // whoever stops half way is not left with hidden words.
  for (const size of [sizes[0], sizes[2]]) {
    const page = await open(size);
    const early = await page.evaluate(async () => {
      const early = [];
      // How much of it shows, against its own height or the screen.
      const share = (el) => {
        const { top, bottom, height } = el.getBoundingClientRect();
        const seen = Math.min(bottom, innerHeight) - Math.max(top, 0);
        return { seen: seen / Math.min(height, innerHeight * 0.75), top };
      };
      const changes = new MutationObserver((records) => {
        for (const { target, attributeName, oldValue } of records) {
          const title =
            attributeName === "data-waiting" &&
            target.matches("h2, .salutation") &&
            !("waiting" in target.dataset);
          const photo =
            attributeName === "class" &&
            oldValue.includes("motion-ready") &&
            target.classList.contains("entered");
          if (!title && !photo) continue;
          const { seen, top } = share(
            title ? target.closest("section, .farewell") : target,
          );
          if (seen < 0.55 && top > 0)
            early.push(
              `${target.textContent.trim() || target.className} ${seen}`,
            );
        }
      });
      changes.observe(document.body, {
        attributes: true,
        attributeOldValue: true,
        subtree: true,
      });
      const end = document.documentElement.scrollHeight - innerHeight;
      const from = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          const y = ((now - from) / 1000) * innerHeight * 0.6;
          scrollTo(0, y);
          if (y < end) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
      return early;
    });
    assert.deepEqual(early, [], `${size.width}`);
    await page.close();
    const halting = await open(size);
    for (const part of [0.5, 1, 1.5, 2, 2.5]) {
      await halting.evaluate((part) => scrollTo(0, innerHeight * part), part);
      await halting.waitForTimeout(4600);
      assert.equal(
        await halting.evaluate(
          () =>
            [...document.querySelectorAll("[data-waiting]")].filter((el) => {
              const { top, bottom } = el.getBoundingClientRect();
              return top >= 0 && bottom <= innerHeight;
            }).length,
        ),
        0,
        `${size.width} stopped at ${part}`,
      );
    }
    await halting.close();
  }

  // The line that greets the guest opens with the title.
  const greeted = await open(sizes[0], "&photo=0#to=Ravi");
  assert.ok(
    await greeted.locator(".salutation[data-waiting] .recipient").count(),
  );
  await show(greeted, "#invitation");
  await greeted.waitForSelector(".title-copies :text('Dear Ravi,')", {
    state: "attached",
  });
  await greeted.close();

  // For the first letter of a new line, Safari also gives an empty box at the end
  // of the line before. The moving copies still keep every word whole.
  for (const size of [sizes[0], sizes[2]]) {
    const page = await open(size);
    await page.evaluate(() => {
      const { getClientRects } = Range.prototype;
      window.wrapped = 0;
      Range.prototype.getClientRects = function () {
        const boxes = [...getClientRects.call(this)];
        const { startContainer: node, startOffset: at } = this;
        if (node.nodeType !== Node.TEXT_NODE || !at || !boxes[0]) return boxes;
        const before = document.createRange();
        before.setStart(node, at - 1);
        before.setEnd(node, at);
        const last = getClientRects.call(before)[0];
        if (!last || Math.abs(last.top - boxes[0].top) < 3) return boxes;
        window.wrapped++;
        return [new DOMRect(last.right, last.top, 0, last.height), ...boxes];
      };
    });
    for (const [section, title] of [
      ["#invitation", ".salutation"],
      ["#keepsake", ".farewell"],
    ]) {
      await show(page, section);
      const copies = page.locator(".title-copies");
      await copies.waitFor({ state: "attached" });
      const words = (text) => text.split(/\s+/).filter(Boolean);
      const whole = words(await page.locator(title).innerText()).map((word) =>
        word.toLowerCase(),
      );
      const moving = await copies.locator("span").allTextContents();
      assert.deepEqual(
        moving
          .flatMap(words)
          .filter((word) => !whole.includes(word.toLowerCase())),
        [],
        `${section} ${size.width} splits no word`,
      );
      await copies.waitFor({ state: "detached" });
    }
    assert.ok(await page.evaluate(() => wrapped), "a line has been wrapped");
    await page.close();
  }

  // Passing a title by, using a button and changing the theme all bring the
  // words to rest.
  const page = await open(sizes[0]);
  await page.evaluate(() => {
    const { top } = document.querySelector("#story h3").getBoundingClientRect();
    scrollTo(0, scrollY + top + 40);
  });
  await page.waitForTimeout(200);
  assert.ok(await page.locator("#story h2:not([data-waiting])").count());
  await show(page, "#venue");
  await page.waitForTimeout(200);
  await page.locator(".travel button").last().click();
  assert.equal(await page.locator("#venue [data-waiting]").count(), 0);
  await show(page, "#reply");
  await page.waitForSelector(".title-copies", { state: "attached" });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "midnight";
  });
  await page.waitForFunction(() => !document.querySelector(".title-copies"));
  await page.close();

  // An animation that never runs leaves the names readable.
  const stalled = await browser.newPage({ viewport: sizes[2] });
  await stalled.goto(url, { waitUntil: "networkidle" });
  await stalled.evaluate(() => {
    Element.prototype.animate = () => ({
      finished: new Promise(() => {}),
      cancel() {},
    });
  });
  await stalled.click(".envelope");
  await stalled.waitForSelector("#home.inside", { timeout: 8000 });
  assert.equal(await stalled.locator("#home [data-waiting]").count(), 0);
  await stalled.waitForFunction(() => !document.querySelector(".title-copies"));
  console.log("Text motion checks passed");
} finally {
  await browser.close();
}
