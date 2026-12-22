import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
const url = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const p = await ctx.newPage();
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  for (const l of ["en", "te"]) {
    await p.goto(url + "/?lang=" + l, { waitUntil: "networkidle" });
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
              await im.decode();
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
      if (Math.abs(familyHeight - (height - 64)) > 1)
        issues.push([l, width, "family height", familyHeight]);
      console.log(
        l,
        width,
        "family height",
        familyHeight,
        "target",
        height - 64,
      );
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
    await p.click(".scroll");
    await p.waitForSelector("header.raised");
    await p.fill("input[name=name]", "Demo");
    await p.check("[value=true]");
    await p.selectOption("select[name=count]", "2");
    await p.click("#rsvp button");
    await p.waitForFunction(() =>
      document.querySelector("#response").textContent.includes("2"),
    );
    console.log(l, "checked");
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
