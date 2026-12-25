import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import assert from "node:assert/strict";
import { demo, languages, telugu } from "./languages.mjs";
const url = process.env.TEST_URL ?? "http://127.0.0.1:3000";
const output = "docs/screens";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const issues = [];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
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

  // A first visit on a phone: nothing shifts, and no music before a tap.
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
  const metrics = await cold.evaluate(() => ({
    ...window.metrics,
    bytes: [
      ...performance.getEntriesByType("resource"),
      ...performance.getEntriesByType("navigation"),
    ].reduce((t, r) => t + r.transferSize, 0),
    audioRequests: performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes(".mp3")).length,
  }));
  assert.equal(metrics.audioRequests, 0);
  console.log(metrics);
  await cold.close();

  for (const lang of languages) {
    await p.goto(url + "/?cover=0&lang=" + lang, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForFunction(
      () => !document.querySelector(".count")?.textContent.includes("–"),
    );
    assert.equal(await p.locator("html").getAttribute("lang"), lang);
    for (const [width, height] of [
      [320, 568],
      [360, 800],
      [390, 844],
      [430, 932],
      [667, 375],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height });
      // The album hangs its photographs again a moment after a change of size.
      await p.waitForTimeout(100);
      const problems = await p.evaluate(() => {
        const errors = [];
        if (document.documentElement.scrollWidth > innerWidth)
          errors.push("overflow");
        for (const el of document.querySelectorAll(
          "h1,h2,h3,p,button,section,fieldset,header,a,.count div",
        )) {
          const r = el.getBoundingClientRect();
          if (r.width && (r.right > innerWidth + 0.5 || r.left < -0.5))
            errors.push(el.outerHTML.slice(0, 86));
        }
        return errors;
      });
      if (problems.length) issues.push({ lang, width, problems });
    }
    console.log(lang, "layouts", JSON.stringify(issues));
  }

  await p.setViewportSize({ width: 390, height: 844 });
  // The language is remembered, and switching it keeps the guest's place.
  await p.goto(url + "/?cover=0");
  assert.equal(await p.locator("html").getAttribute("lang"), languages.at(-1));
  if (telugu) await p.locator(".language").click();
  assert.equal(await p.locator("html").getAttribute("lang"), "en");
  // The date opens in a calendar, filled in. Nothing is downloaded.
  assert.equal(await p.locator("[download]").count(), 0);
  const save = p.locator("#wedding .actions a");
  const date = new URL(await save.getAttribute("href"));
  assert.equal(date.origin, "https://calendar.google.com");
  assert.equal(
    date.searchParams.get("dates"),
    "20270216T031500Z/20270216T051500Z",
  );
  assert.equal(date.searchParams.get("text"), "Ananya & Rishi · Wedding");
  assert.match(
    date.searchParams.get("location"),
    /^Jasmine Lawns, .+Hyderabad/,
  );
  assert.match(date.searchParams.get("details"), /seated by 8:15 AM/);
  const maps = p.locator('a[target=_blank][href*="google.com/maps"]');
  assert.ok((await maps.count()) > 0);
  for (const link of await maps.all())
    assert.match(
      await link.getAttribute("href"),
      /google.com\/maps.+Hyderabad/,
    );

  // The arrow after a link reaches forward as a guest comes to it, each time,
  // and then rests. With reduced motion it stays still.
  for (const [reducedMotion, width, height] of [
    ["no-preference", 390, 844],
    ["no-preference", 1920, 1080],
    ["reduce", 390, 844],
  ]) {
    const page = await browser.newPage({
      reducedMotion,
      viewport: { width, height },
    });
    const fonts = [];
    page.on("request", (r) => {
      if (r.resourceType() === "font") fonts.push(r.url());
    });
    await page.goto(url + "/?cover=0&lang=en", { waitUntil: "networkidle" });
    const reach = () =>
      page.evaluate(() => {
        const tip = document.querySelector(".colophon .tip");
        return -new DOMMatrix(getComputedStyle(tip).transform).f;
      });
    for (let visit = 0; visit < 2; visit++) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(300);
      await page.evaluate(() => scrollTo({ top: 1e6, behavior: "instant" }));
      let most = 0;
      for (let k = 0; k < 60; k++) {
        most = Math.max(most, await reach());
        await page.waitForTimeout(30);
      }
      if (reducedMotion === "reduce") assert.equal(most, 0);
      else assert.ok(most > 5, "the tip reaches forward, " + most);
      await page.waitForTimeout(2500);
      assert.ok(Math.abs(await reach()) < 0.01);
    }
    // A page in English has no use for the Telugu font.
    assert.deepEqual(
      fonts.filter((font) => /telugu/.test(font)),
      [],
    );
    await page.close();
  }

  // No coloured flash on a tap, and a clear outline from the keyboard.
  const flashes = await p.evaluate(() =>
    [...document.querySelectorAll("a,button,summary,label,input,select,img")]
      .filter(
        (el) =>
          getComputedStyle(el).webkitTapHighlightColor !== "rgba(0, 0, 0, 0)",
      )
      .map((el) => el.outerHTML.slice(0, 86)),
  );
  assert.deepEqual(flashes, []);
  await save.focus();
  await p.keyboard.press("Tab");
  await p.keyboard.press("Shift+Tab");
  assert.notEqual(
    await p.evaluate(
      () => getComputedStyle(document.activeElement).outlineStyle,
    ),
    "none",
  );

  const send = p.locator("form .btn");
  const response = p.locator("#response");
  const party = p.locator("#reply .counter");
  const more = party.locator("button").last();
  const fewer = party.locator("button").first();
  // Keeps the link to WhatsApp instead of opening it.
  await p.evaluate(() => {
    window.open = (link) => {
      window.sent = link;
      return {};
    };
  });
  const sent = async () => {
    const link = new URL(await p.evaluate(() => window.sent));
    assert.match(link.href, /^https:\/\/wa\.me\/\d+\?text=/);
    return link.searchParams.get("text");
  };
  assert.equal(await party.isVisible(), false);
  await send.click();
  assert.match(await response.innerText(), /choose/);
  await p.locator("[value=true]").check();
  assert.ok(await party.isVisible());
  await send.click();
  assert.match(await response.innerText(), /name/);
  await p.locator("[name=name]").fill("Demo guest");
  // The line that a guest writes on is thicker and darker in use.
  await p.waitForFunction(() => {
    const { outlineColor, boxShadow } = getComputedStyle(
      document.querySelector("[name=name]"),
    );
    return outlineColor === "rgba(0, 0, 0, 0)" && boxShadow.includes("0px 1px");
  });
  // The counter stops at one guest and at the limit.
  await fewer.click({ force: true });
  assert.equal(await party.locator(".hidden-count").innerText(), "1");
  for (let n = 0; n < 12; n++) await more.click({ force: true });
  assert.equal(await party.locator(".hidden-count").innerText(), "10");
  assert.equal(await more.getAttribute("aria-disabled"), "true");
  for (let n = 0; n < 7; n++) await fewer.click();
  // A guest who is coming names at least one celebration.
  const boxes = p.locator("#reply .joining input");
  assert.equal(await boxes.count(), 4);
  await send.click();
  assert.match(await response.innerText(), /celebration/);
  await boxes.nth(0).check();
  await boxes.nth(3).check();
  assert.equal(await response.innerText(), "");
  // A sample thanks its visitor and opens nothing. A real reply is written out
  // in WhatsApp.
  const reply = async (text, without) => {
    await send.click();
    if (demo) {
      assert.match(await response.innerText(), /Thank you, Demo guest/);
      assert.match(await response.innerText(), /nothing was sent/);
      assert.equal(await p.evaluate(() => window.sent), undefined);
      await p.waitForFunction(() => {
        const { top, bottom } = document
          .querySelector("#response")
          .getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight;
      });
      return;
    }
    assert.match(await response.innerText(), /ready in WhatsApp/);
    const written = await sent();
    if (text) assert.match(written, text);
    if (without) assert.doesNotMatch(written, without);
  };
  await reply(
    /Demo guest\n.*Yes.*\n\*Celebrations:\* Haldi, Wedding\n\*Guests:\* 3$/,
  );
  await more.click();
  assert.equal(await response.innerText(), "");
  await p.locator("[value=false]").check();
  await party.waitFor({ state: "hidden" });
  assert.equal(await response.innerText(), "");
  await reply(/Demo guest/, /Guests|Celebrations/);
  // Another change of mind finds the same celebrations ticked.
  await p.locator("[value=true]").check();
  assert.ok(await boxes.nth(3).isChecked());
  await p.locator("[value=false]").check();

  // With motion, the number of guests unfolds and folds away again smoothly.
  const moving = await browser.newPage();
  await moving.goto(url + "/?lang=en&cover=0#reply", {
    waitUntil: "networkidle",
  });
  for (const yes of [true, false]) {
    const heights = await moving.evaluate(async (yes) => {
      const heights = [];
      document.querySelector(`#reply [value=${yes}]`).click();
      const start = performance.now();
      while (performance.now() - start < 900) {
        await new Promise(requestAnimationFrame);
        heights.push(document.querySelector(".party").offsetHeight);
      }
      return yes ? heights : heights.reverse();
    }, yes);
    assert.ok(new Set(heights).size > 5, "unfolds in steps: " + heights);
    assert.ok(heights.every((height, n) => !n || height >= heights[n - 1]));
  }
  await moving.close();

  await p.goto(url + "/?lang=te&cover=0#invitation", {
    waitUntil: "networkidle",
  });
  // No bar follows the page, so a section meets the top of the screen.
  assert.ok(Math.abs((await p.locator("#invitation").boundingBox()).y) < 5);
  await p.goto(url + "/?lang=en&cover=0#reply", { waitUntil: "networkidle" });
  await p.locator("[value=true]").check();
  const scan = await new AxeBuilder({ page: p }).withTags(tags).analyze();
  if (scan.violations.length)
    issues.push(
      scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );

  // Links to the designs that were removed open this invitation.
  for (const design of [
    "original",
    "letter",
    "sunset",
    "postcard",
    "heirloom",
  ]) {
    await p.goto(url + "/?lang=en&design=" + design + "#to=Ravi");
    await p.locator(".addressee").filter({ hasText: "Ravi" }).waitFor();
  }

  await p.goto(url + "/personalise", { waitUntil: "networkidle" });
  await p.fill("[name=guest]", "Ravi & Family");
  assert.equal(await p.locator("[name=language]").count(), telugu ? 1 : 0);
  if (telugu) await p.selectOption("[name=language]", "te");
  await p.click("form .btn");
  await p.click("form a");
  await p.locator(".addressee").filter({ hasText: "Ravi & Family" }).waitFor();
  assert.equal(await p.locator("html").getAttribute("lang"), languages.at(-1));

  // With Telugu off, an old link and an earlier visit open in English.
  if (!telugu) {
    const earlier = await browser.newContext();
    await earlier.addCookies([{ name: "union-lang", value: "te", url }]);
    const page = await earlier.newPage();
    for (const query of ["", "&lang=te"]) {
      await page.goto(url + "/?cover=0" + query);
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
      assert.equal(await page.locator(".language").count(), 0);
      const words = await page.evaluate(
        () =>
          document.title + document.querySelector(".first-edition").outerHTML,
      );
      assert.doesNotMatch(words, /[\u0c00-\u0c7f]/, "no Telugu on the page");
    }
    const calendar = await earlier.request.get(url + "/wedding.ics?lang=te");
    assert.doesNotMatch(await calendar.text(), /[\u0c00-\u0c7f]/);
    await earlier.close();
  }

  // The reply card keeps its room on every phone: nothing is cut or pushed out.
  for (const width of [320, 360, 390, 430]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.goto(url + "/?cover=0");
    await page.locator("#reply [value=true]").check();
    const card = await page.evaluate(() => {
      const width = (selector) =>
        document.querySelector(selector).getBoundingClientRect().width;
      return {
        wider: document.documentElement.scrollWidth - innerWidth,
        room: width("#reply textarea") / innerWidth,
        cut: [
          ...document.querySelectorAll(
            "#reply form, #reply form :is(div, label, button, legend)",
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.textContent),
      };
    });
    assert.equal(card.wider, 0);
    assert.ok(card.room > 0.8, `room to write at ${width}: ${card.room}`);
    assert.deepEqual(card.cut, []);
    await page.close();
  }

  // The menu opens onto the chosen section, which starts once it has gone.
  const visitor = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await visitor.goto(url + "/?cover=0", { waitUntil: "networkidle" });
  await visitor.click(".hamburger");
  await visitor.waitForTimeout(1200);
  await visitor.evaluate(() => {
    window.seen = [];
    const title = document.querySelector("#events h2");
    const look = () => {
      const open = !!document.querySelector(".drawer[open]");
      const top = document.querySelector("#events").getBoundingClientRect().top;
      window.seen.push({
        open,
        there: Math.abs(top) < 2,
        waiting: "waiting" in title.dataset,
      });
      requestAnimationFrame(look);
    };
    look();
  });
  await visitor.click('.drawer a[href="#events"]');
  await visitor.waitForFunction(() => {
    const { open, waiting } = window.seen.at(-1);
    return !open && !waiting;
  });
  const seen = await visitor.evaluate(() => window.seen);
  assert.ok(seen.some(({ open, there }) => open && there));
  assert.ok(seen.every(({ open, there }) => open || there));
  assert.ok(seen.every(({ open, waiting }) => !open || waiting));
  await visitor.close();

  const og = await context.request.get(url + "/share");
  assert.equal(og.status(), 200);
  await writeFile(output + "/share.jpg", await og.body());
  // WhatsApp leaves out a preview of 600 KB or more.
  const preview = await sharp(await og.body()).metadata();
  assert.deepEqual(
    [preview.format, preview.width, preview.height],
    ["jpeg", 1200, 630],
  );
  assert.ok((await og.body()).length < 300_000);
  // The tab and an iPhone's home screen show the seal at the sizes they name.
  const home = await context.request.get(url + "/?cover=0");
  const icons = [
    ...(await home.text()).matchAll(
      /<link rel="(?:apple-touch-)?icon" href="([^"]+)" type="image\/png" sizes="(\d+)x/g,
    ),
  ];
  assert.deepEqual(
    icons.map(([, , size]) => size),
    ["32", "96", "180"],
  );
  for (const [, href, size] of icons) {
    const icon = await context.request.get(url + href);
    const { format, width } = await sharp(await icon.body()).metadata();
    assert.deepEqual([format, width], ["png", Number(size)]);
  }
  console.log("Interaction checks complete", JSON.stringify(issues));
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
