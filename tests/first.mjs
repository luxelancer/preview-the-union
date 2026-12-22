import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
const url = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const p = await ctx.newPage();
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  for (const l of ["en", "te"]) {
    // The longest name the link maker accepts must stay on the envelope.
    const guest = "Sri Venkata Subrahmanyeswara Rao & Family, Guntur";
    await p.goto("about:blank");
    await p.goto(
      url + "/?lang=" + l + "#to=" + encodeURIComponent(guest.slice(0, 48)),
      { waitUntil: "networkidle" },
    );
    await p.locator(".addressee").filter({ hasText: "Subrah" }).waitFor();
    for (const [width, height] of [
      [390, 844],
      [1440, 920],
      [320, 568],
      [768, 1024],
      [844, 390],
      [667, 375],
    ]) {
      await p.setViewportSize({ width, height });
      const spill = await p.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const home = box("#home"),
          envelope = box(".envelope"),
          name = document.querySelector(".addressee"),
          hint = box(".open-hint"),
          title = box(".greeting");
        return [
          document.documentElement.scrollWidth > innerWidth && "overflow",
          home.bottom > innerHeight + 1 && "taller than the screen",
          document.documentElement.scrollHeight > innerHeight + 1 &&
            "scrolls past the envelope",
          hint.bottom > home.bottom && "hint below the fold",
          title.top < box(".utilities").bottom &&
            title.right > box(".utilities").left &&
            "title under controls",
          envelope.top < box(".utilities").bottom &&
            envelope.right > box(".utilities").left &&
            "envelope under controls",
          name.scrollHeight > name.clientHeight + 1 && "name spills",
        ].filter(Boolean);
      });
      if (spill.length) issues.push([l, width, height, ...spill]);
      if ([390, 1440, 320].includes(width))
        await p.screenshot({
          path: "docs/screens/sealed-" + l + "-" + width + ".jpg",
          quality: 92,
        });
    }
    const sealed = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    for (const v of sealed.violations)
      issues.push([l, "sealed", v.id, v.nodes.map((n) => n.target)]);
    for (const hidden of ["#invitation", "#rsvp", "#keepsake", ".hamburger"])
      assert.equal(await p.locator(hidden).isVisible(), false, hidden);
    // Language, music, envelope: nothing else can be reached by keyboard.
    for (let press = 0; press < 3; press++) await p.keyboard.press("Tab");
    assert.ok(await p.locator(".envelope:focus").count());
    await p.keyboard.press("Enter");
    await p.waitForSelector("#home.inside h1:focus");
    assert.equal(await p.locator(".envelope").count(), 0);
    for (const shown of ["#invitation", "#rsvp", "#keepsake", ".hamburger"])
      assert.ok(await p.locator(shown).isVisible(), shown);
    // The layout targets below are for a link without a greeting.
    await p.goto("about:blank");
    await p.goto(url + "/?cover=0&lang=" + l, { waitUntil: "networkidle" });
    assert.deepEqual(
      await p
        .locator("main>section")
        .evaluateAll((nodes) => nodes.map((n) => n.id)),
      [
        "home",
        "invitation",
        "couple",
        "story",
        "events",
        "wedding",
        "venue",
        "gallery",
        "rsvp",
      ],
    );
    for (const [width, height] of [
      [390, 844],
      [1440, 920],
      [1912, 975],
      [320, 568],
      [768, 1024],
      [844, 390],
      [375, 812],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images]
            .filter((im) => !im.closest("dialog"))
            .map(async (im) => {
              im.loading = "eager";
              // A resize can swap the source while the first decode is running.
              await im.decode().catch(() => im.decode());
            }),
        );
      });
      const fold = await p
        .locator("#invitation")
        .evaluate(
          (section) => section.getBoundingClientRect().top + window.scrollY,
        );
      if (Math.abs(fold - height) > 1)
        issues.push([l, width, "opening height", fold, height]);
      const couple = p.locator("#couple");
      const [left, right] = await couple
        .locator(".portrait")
        .evaluateAll((images) =>
          images.map((image) => image.getBoundingClientRect().toJSON()),
        );
      assert.ok(Math.abs(left.top - right.top) < 1);
      assert.ok(right.left > left.right && right.left - left.right <= 17);
      if ([390, 1440, 320, 768].includes(width)) {
        const path = "docs/screens/couple-" + l + "-" + width + ".jpg";
        await couple.screenshot({ path, quality: 95 });
        if (width === 1440)
          await sharp(path)
            .resize(900)
            .toFile("docs/screens/couple-" + l + "-small.jpg");
        await p.evaluate(() => window.scrollTo(0, 0));
      }
      const family = p.locator("#invitation");
      const familyHeight = (await family.boundingBox()).height;
      if (Math.abs(familyHeight - height) > 1)
        issues.push([l, width, "family height", familyHeight]);
      console.log(l, width, "family height", familyHeight, "target", height);
      if ([390, 1440, 320, 844].includes(width)) {
        const file = "docs/screens/jasmine-" + l + "-" + width;
        await family.screenshot({ path: file + ".jpg", quality: 94 });
        await p.evaluate(() => window.scrollTo(0, 0));
        if (width === 1440)
          await sharp(file + ".jpg")
            .resize(880)
            .toFile(file + "-small.jpg");
      }
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        issues.push([l, width, "overflow"]);
      if ([390, 1440, 375].includes(width)) {
        const dir = "docs/screens/first-" + l + "-" + width;
        await p.screenshot({ path: dir + ".jpg", quality: 92 });
        await p.screenshot({
          path: dir + "-full.jpg",
          quality: 87,
          fullPage: true,
        });
        if (width === 1440)
          await sharp(dir + ".jpg")
            .resize(650)
            .toFile("docs/screens/first-" + l + "-small.jpg");
      }
    }
    const scan = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const v of scan.violations)
      issues.push([v.id, v.nodes.map((n) => n.target)]);
    assert.match(await p.innerText("#wedding .arrival"), /8:15/);
    // Opening an answer must not resize the venue photo or its section.
    for (const width of [390, 700, 844, 1024, 1280, 1440, 1912]) {
      await p.setViewportSize({ width, height: 900 });
      const size = (selector) =>
        p
          .locator(selector)
          .evaluate((el) => [el.offsetWidth, el.offsetHeight].join());
      const photo = await size("#venue .scene");
      const section = await size("#venue");
      const questions = p.locator("#venue .travel summary");
      assert.equal(await questions.count(), 2);
      for (const index of [0, 1]) {
        await questions.nth(index).click();
        await p.waitForTimeout(700);
        assert.equal(await p.locator("#venue .travel [open]").count(), 1);
        if ((await size("#venue .scene")) !== photo)
          issues.push([l, width, index, "venue photo resized"]);
        if (width > 680 && (await size("#venue")) !== section)
          issues.push([l, width, index, "venue resized", section]);
      }
      await questions.nth(1).click();
      await p.waitForTimeout(700);
    }
    await p.setViewportSize({ width: 375, height: 812 });
    const photos = await p
      .locator("#home, #couple, #story, #gallery .album, footer")
      .locator("img")
      .evaluateAll((all) =>
        all.map((im) => new URL(im.src).search.split("&")[0]),
      );
    assert.equal(new Set(photos).size, photos.length, "repeated photo");
    const download = p.waitForEvent("download");
    await p.click("#events .save-all");
    assert.equal(
      (await readFile(await (await download).path(), "utf8")).split(
        "BEGIN:VEVENT",
      ).length,
      5,
    );
    // With reduced motion the menu opens and closes at once.
    await p.click(".hamburger");
    assert.ok(await p.locator("dialog.drawer").isVisible());
    const open = await new AxeBuilder({ page: p })
      .include("dialog.drawer")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const v of open.violations)
      issues.push([l, "menu", v.id, v.nodes.map((n) => n.target)]);
    await p.click(".drawer .dismiss");
    assert.equal(await p.locator("dialog.drawer").isVisible(), false);
    await p.click(".scroll");
    assert.equal(await p.locator("header.raised").count(), 0);
    await p.waitForFunction(
      () => document.querySelector("header").getBoundingClientRect().bottom < 0,
    );
    await p.fill("input[name=name]", "Demo");
    await p.check("[value=true]");
    await p.selectOption("select[name=count]", "2");
    await p.click("#rsvp button");
    await p.waitForFunction(() =>
      document.querySelector("#response").textContent.includes("2"),
    );
    console.log(l, "checked");
  }
  // The full reveal, with motion, on a phone and a laptop.
  const moving = await browser.newPage();
  moving.on("pageerror", (e) => issues.push(e.message));
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    await moving.setViewportSize({ width, height });
    await moving.goto(url + "/?lang=en", { waitUntil: "networkidle" });
    await moving.click(".envelope");
    await moving.waitForSelector("#home.inside h1:focus", { timeout: 6000 });
    assert.equal(
      await moving
        .locator(".opening-photo")
        .evaluate((el) => getComputedStyle(el).transform),
      "none",
    );
    await moving.goto(url + "/?lang=en&cover=0");
    assert.equal(await moving.locator(".envelope").count(), 0);
  }
  // The menu grows from its button, shrinks back, then follows the link.
  const menu = moving.locator("dialog.drawer");
  const middle = (selector) =>
    moving.locator(selector).evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    });
  for (const [width, height, lang] of [
    [390, 844, "en"],
    [1440, 900, "te"],
    [844, 390, "en"],
  ]) {
    await moving.setViewportSize({ width, height });
    await moving.goto(url + "/?cover=0&lang=" + lang, {
      waitUntil: "networkidle",
    });
    const button = await middle(".hamburger");
    await moving.click(".hamburger");
    await moving.waitForTimeout(250);
    assert.match(
      await menu.evaluate((el) => getComputedStyle(el).clipPath),
      /^circle/,
    );
    const cross = await middle(".drawer .dismiss");
    assert.ok(Math.hypot(cross[0] - button[0], cross[1] - button[1]) < 2);
    await moving.waitForTimeout(900);
    assert.equal(
      await menu.evaluate((el) => getComputedStyle(el).clipPath),
      "none",
    );
    // Escape, the cross and the page behind all close it. The first also
    // interrupts an opening that is still running.
    await moving.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden", timeout: 2000 });
    assert.ok(await moving.locator(".hamburger:focus").count());
    await moving.click(".hamburger");
    await moving.waitForTimeout(200);
    await moving.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden", timeout: 2000 });
    await moving.click(".hamburger");
    await moving.waitForTimeout(900);
    await moving.mouse.click(8, height / 2);
    await menu.waitFor({ state: "hidden", timeout: 2000 });
    await moving.click(".hamburger");
    await moving.click("dialog.drawer a[href='#venue']");
    await menu.waitFor({ state: "hidden", timeout: 2000 });
    await moving.waitForFunction(
      () =>
        Math.abs(document.querySelector("#venue").getBoundingClientRect().top) <
        5,
    );
  }
  await moving.setViewportSize({ width: 1440, height: 900 });
  // The page rests on the opening photograph, even if the address names a section.
  await moving.goto("about:blank");
  await moving.goto(url + "/?lang=en#venue", { waitUntil: "networkidle" });
  assert.equal(await moving.evaluate(() => scrollY), 0);
  await moving.click(".envelope");
  await moving.waitForSelector("#home.inside", { timeout: 9000 });
  await moving.waitForTimeout(1200);
  assert.deepEqual(await moving.evaluate(() => [scrollY, location.hash]), [
    0,
    "",
  ]);
  // A stalled animation still opens the invitation.
  await moving.goto("about:blank");
  await moving.goto(url + "/?lang=en", { waitUntil: "networkidle" });
  await moving.evaluate(() => {
    Element.prototype.animate = () => ({ finished: new Promise(() => {}) });
  });
  await moving.click(".envelope");
  await moving.waitForSelector("#home.inside", { timeout: 6000 });
  // So does a page whose scripts are off, or never arrive.
  for (const scripts of [false, true]) {
    const bare = await browser.newContext({ javaScriptEnabled: scripts });
    const page = await bare.newPage();
    if (scripts)
      await page.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
    await page.goto(url + "/?lang=te#to=Ravi");
    assert.equal(await page.locator("#invitation").isVisible(), false);
    await page.click(".envelope");
    await page.waitForSelector("#home.inside");
    assert.ok(await page.locator("#invitation").isVisible());
    assert.equal(await page.locator("html").getAttribute("lang"), "te");
    if (scripts) assert.match(page.url(), /#to=Ravi$/);
    await bare.close();
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
