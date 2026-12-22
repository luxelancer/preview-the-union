import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
const url = process.env.TEST_URL ?? "http://127.0.0.1:3218";
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  reducedMotion: "reduce",
  hasTouch: true,
});
const p = await ctx.newPage();
const issues = [];
p.on("pageerror", (e) => issues.push(e.message));
const cols = [];
try {
  for (const design of ["letter", "sunset", "postcard"]) {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 568],
      [768, 1024],
      [844, 390],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(url + "/?design=" + design + "&lang=en");
      await p.evaluate(() =>
        Promise.all([
          document.fonts.ready,
          ...Array.from(document.querySelectorAll("#home img"), (im) =>
            im.decode(),
          ),
        ]),
      );
      for (const l of ["en", "te"]) {
        if (l === "te") await p.locator(".language").click();
        await p.waitForFunction(
          (lang) => document.documentElement.lang === lang,
          l,
        );
        if (
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          issues.push([design, width, l, "overflow"]);
        if ([1440, 390].includes(width)) {
          const file =
            "docs/screens/" + design + "-" + l + "-" + width + ".jpg";
          await p.screenshot({ path: file, quality: 92 });
          if (l === "en" && width === 1440)
            cols.push(await sharp(file).resize(800).toBuffer());
          if (l === "en") {
            const a = await new AxeBuilder({ page: p })
              .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
              .analyze();
            if (a.violations.length)
              issues.push([
                design,
                width,
                a.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
              ]);
          }
        }
      }
      assert.equal(
        await p.evaluate(
          () => getComputedStyle(document.documentElement).scrollbarWidth,
        ),
        "none",
      );
      await p.locator(".edition-links a").first().click();
      await p.waitForFunction(
        () => location.hash === "#wedding" && scrollY > 0,
      );
    }
    console.log(design, issues);
  }
  await p.goto(url + "/?cover=0");
  await p.keyboard.press("PageDown");
  await p.waitForFunction(() => scrollY > 0);
  await p.mouse.wheel(0, 650);
  await p.waitForFunction(() => scrollY > 500);
  const c = await ctx.newCDPSession(p);
  const y = await p.evaluate(() => scrollY);
  for (const [type, dist] of [
    ["touchStart", 310],
    ["touchMove", 200],
    ["touchMove", 100],
    ["touchEnd", 0],
  ])
    await c.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: dist ? [{ x: 200, y: dist }] : [],
    });
  await p.waitForFunction((n) => scrollY > n + 60, y);
  await sharp({
    create: { width: 800, height: 1524, channels: 3, background: "#faf7f2" },
  })
    .composite(cols.map((input, j) => ({ input, left: 0, top: j * 512 })))
    .jpeg({ quality: 92 })
    .toFile("docs/screens/alternatives.jpg");
  await sharp({
    create: { width: 1194, height: 844, channels: 3, background: "#ffffff" },
  })
    .composite(
      ["letter", "sunset", "postcard"].map((n, j) => ({
        input: "docs/screens/" + n + "-en-390.jpg",
        left: j * 402,
        top: 0,
      })),
    )
    .jpeg({ quality: 92 })
    .toFile("docs/screens/mobile-comparison.jpg");
  console.log(JSON.stringify(issues));
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
