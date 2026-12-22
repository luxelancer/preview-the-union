import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const url = process.env.TEST_URL ?? "http://127.0.0.1:3000";
const output = "docs/screens";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const issues = [];
const metrics = {};
try {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    hasTouch: true,
  });
  const p = await context.newPage();
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => issues.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 300));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.status(), r.url()]);
  });
  const check = async (lang, width, height) => {
    await p.setViewportSize({ width, height });
    await p.goto(url + "/?design=original&lang=" + lang, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForFunction(
      () => !document.querySelector(".count")?.textContent.includes("–"),
    );
    assert.equal(await p.locator("html").getAttribute("lang"), lang);
    const problems = await p.evaluate(() => {
      const w = innerWidth,
        errors = [];
      if (document.documentElement.scrollWidth > w) errors.push("overflow");
      for (const el of document.querySelectorAll(
        "h1,h2,h3,p,button,section,fieldset,header,a,.count div",
      )) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (
          r.right > w + 0.5 ||
          r.left < -0.5 ||
          (el.scrollWidth > el.clientWidth + 2 &&
            el.clientWidth > 0 &&
            el.tagName !== "SECTION")
        )
          errors.push(el.outerHTML.slice(0, 86));
      }
      return errors;
    });
    if (problems.length) issues.push({ lang, width, problems });
    if ([320, 390, 768, 1440, 1920, 667].includes(width)) {
      await p.waitForLoadState("networkidle");
      const file = output + "/" + lang + "-" + width;
      await p.screenshot({ path: file + ".jpg", quality: 91 });
      const bounds = await p.locator(".cover .btn").boundingBox();
      if (!bounds || bounds.y + bounds.height > height)
        issues.push({ lang, width, button: bounds });
      // Wait for every lazy photo to decode before exporting the long-page record.
      if ([390, 1440].includes(width)) {
        await p.evaluate(async () => {
          await Promise.all(
            [...document.images]
              .filter((im) => !im.closest("dialog"))
              .map(async (im) => {
                im.loading = "eager";
                await im.decode();
              }),
          );
        });
        await p.screenshot({
          path: file + "-full.jpg",
          fullPage: true,
          quality: 86,
        });
        const { violations } = await new AxeBuilder({ page: p })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        if (violations.length)
          issues.push({
            lang,
            width,
            axe: violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
          });
      }
    }
  };
  const cold = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  await cold.addInitScript(() => {
    window.metrics = { lcp: 0, cls: 0 };
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        window.metrics.lcp = Math.round(e.startTime);
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        if (!e.hadRecentInput) window.metrics.cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await cold.goto(url, { waitUntil: "networkidle" });
  await cold.waitForTimeout(1200);
  metrics.local = await cold.evaluate(() => ({
    ...window.metrics,
    bytes: [
      ...performance.getEntriesByType("resource"),
      ...performance.getEntriesByType("navigation"),
    ].reduce((t, r) => t + r.transferSize, 0),
    audioRequests: performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes(".mp3")).length,
  }));
  assert.equal(metrics.local.audioRequests, 0);
  console.log(metrics);
  await cold.close();
  for (const lang of ["en", "te"]) {
    for (const [w, h] of [
      [320, 568],
      [360, 800],
      [375, 812],
      [390, 844],
      [414, 896],
      [430, 932],
      [667, 375],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ]) {
      await check(lang, w, h);
    }
    for (const [width, height] of [
      [390, 844],
      [1440, 900],
      [667, 375],
      [320, 568],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(url + "/?design=original&cover=0&lang=" + lang, {
        waitUntil: "networkidle",
      });
      await p.screenshot({
        path: output + "/" + lang + "-" + width + "-open.jpg",
        quality: 90,
      });
      const detail = await p.locator(".headline .location").boundingBox(),
        link = await p.locator(".scroll").boundingBox();
      if (!link || !detail || detail.y + detail.height > link.y + 1)
        issues.push({ lang, width, detail, link });
    }
    console.log(lang, "layouts", JSON.stringify(issues));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(url + "/?design=original&cover=1&lang=en");
  await p.locator(".cover .btn").click();
  await p.waitForSelector(".cover", { state: "hidden" });
  assert.match(await p.locator(".headline").innerText(), /8:45 AM/);
  assert.equal(await p.locator("#invitation + #wedding").count(), 1);
  assert.match(await p.locator("#wedding").innerText(), /8:15 AM/);
  await p.locator(".music").click();
  await p.waitForFunction(() => !document.querySelector("audio").paused);
  await p.waitForTimeout(550);
  await p.locator(".music").click();
  await p.waitForFunction(() => document.querySelector("audio").paused);
  await p.locator(".scroll").click();
  await p.waitForSelector("header.raised");
  await p.screenshot({ path: output + "/muhurtham.jpg", quality: 92 });
  await p.locator(".hamburger").click();
  await p.locator("nav a[href='#story']").click();
  await p.locator("#story summary").click();
  assert.ok(await p.locator("#story details").evaluate((el) => el.open));
  await p.locator(".language").click();
  assert.equal(await p.locator("html").getAttribute("lang"), "te");
  assert.ok(
    Math.abs(
      (await p
        .locator("#story")
        .evaluate((e) => e.getBoundingClientRect().top)) - 64,
    ) < 6,
  );
  await p.goto(url + "?design=original");
  assert.equal(await p.locator("html").getAttribute("lang"), "te");
  await p.locator(".language").click();
  const d = p.waitForEvent("download");
  await p.locator("#wedding [download]").click();
  assert.ok((await d).suggestedFilename().endsWith(".ics"));
  for (const link of await p
    .locator('a[target=_blank][href*="google.com"]')
    .all())
    assert.match(
      await link.getAttribute("href"),
      /google.com\/maps.+Falaknuma/,
    );
  const thumbnail = p.locator(".album button").first();
  await thumbnail.click();
  await p.keyboard.press("ArrowRight");
  assert.match(await p.locator(".paging").innerText(), /2 \/ 3/);
  await p.locator(".lightbox").evaluate((el) => {
    for (const [type, x] of [
      ["touchstart", 200],
      ["touchend", 40],
    ]) {
      const t = new Touch({ identifier: 1, target: el, clientX: x });
      el.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          touches: [t],
          changedTouches: [t],
        }),
      );
    }
  });
  await p.waitForFunction(() =>
    document.querySelector(".paging")?.textContent.includes("3 / 3"),
  );
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(".lightbox").isVisible(), false);
  assert.equal(
    await thumbnail.evaluate((el) => el === document.activeElement),
    true,
  );
  assert.equal(await p.locator("[name=name]").isVisible(), false);
  await p.locator("[value=true]").check();
  await p.locator("form .btn").click();
  assert.match(await p.locator("#response").innerText(), /name/);
  await p.locator("[name=name]").fill("Demo guest");
  await p.locator("select").selectOption("3");
  await p
    .locator("#rsvp")
    .evaluate((el) =>
      el.scrollIntoView({ block: "start", behavior: "instant" }),
    );
  await p.locator("select").blur();
  await p.waitForTimeout(120);
  await p.screenshot({ path: output + "/rsvp.jpg", quality: 90 });
  await p.locator("form .btn").click();
  assert.match(await p.locator("#response").innerText(), /party of 3/);
  await p.locator("[value=false]").check();
  assert.equal(await p.locator("select").count(), 0);
  await p.locator("form .btn").click();
  assert.match(await p.locator("#response").innerText(), /Nothing was sent/);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto(url + "/?design=original&cover=1&lang=en");
  await p.locator(".cover .btn").waitFor();
  await p.waitForTimeout(650);
  await p.screenshot({ path: output + "/cover.jpg", quality: 90 });
  await p.locator(".cover .btn").click();
  await p.waitForTimeout(1100);
  assert.ok(!(await p.locator(".cover").isVisible()));
  assert.equal(
    await p
      .locator(".headline h1")
      .evaluate((el) => getComputedStyle(el).opacity),
    "1",
  );
  await p.locator(".scroll").click();
  await p.waitForSelector("header.raised");
  await p.waitForTimeout(800);
  await p.locator(".hamburger").click();
  await p.waitForTimeout(550);
  await p.screenshot({ path: output + "/menu.jpg", quality: 90 });
  await p.keyboard.press("Escape");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(url + "/?lang=te&cover=0#invitation", {
    waitUntil: "networkidle",
  });
  // The default edition has no fixed header to clear.
  assert.ok(Math.abs((await p.locator("#invitation").boundingBox()).y) < 5);
  await p.goto(url + "/?lang=en&cover=0#rsvp", { waitUntil: "networkidle" });
  await p.locator("[value=true]").check();
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  if (scan.violations.length)
    issues.push(
      scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );
  const og = await context.request.get(url + "/share");
  assert.equal(og.status(), 200);
  await writeFile(output + "/share.png", await og.body());
  console.log("Interaction checks complete", JSON.stringify(issues));
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
