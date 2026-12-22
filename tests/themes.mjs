// Checks the four themes on a running demo. Set TEST_URL to its address.
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright-core";
const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const themes = ["olive", "burgundy", "sand", "midnight"];
const own = {
  olive: [],
  burgundy: ["emboss", "satin", "velvet"],
  sand: ["linen", "stone"],
  midnight: ["satin"],
};
const materials = /\/images\/(wax-\w+|emboss|satin|velvet|linen|stone)\.webp/;
const current = (p) => p.evaluate(() => document.documentElement.dataset.theme);

// The server sends the right theme, so nothing flashes while the page loads.
const html = async (query, cookie = "") =>
  (
    await (await fetch(base + "/" + query, { headers: { cookie } })).text()
  ).match(/<html[^>]*data-theme="(\w+)"/)[1];
assert.equal(await html(""), "olive");
for (const theme of themes) {
  assert.equal(await html("?theme=" + theme), theme);
  assert.equal(await html("", "union-theme=" + theme), theme);
}
assert.equal(await html("?theme=neon"), "olive");
assert.equal(await html("", "union-theme=constructor"), "olive");
assert.equal(await html("?theme=sand", "union-theme=burgundy"), "sand");

const issues = [];
await Promise.all(
  themes.map(async (theme) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const p = await context.newPage();
    p.on("pageerror", (e) => issues.push([theme, e.message]));
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type()))
        issues.push([theme, m.text()]);
    });
    const loaded = new Set();
    p.on("request", (r) => {
      const name = r.url().match(materials)?.[1];
      if (name) loaded.add(name);
    });
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [844, 390],
      [1440, 900],
    ])
      for (const l of ["en", "te"]) {
        const at = [theme, width, l];
        await p.setViewportSize({ width, height });
        await p.goto(`${base}/?lang=${l}&theme=${theme}#to=Ravi`, {
          waitUntil: "networkidle",
        });
        // The controls stay in one row, inside the screen and apart.
        const tidy = () =>
          p.evaluate(() => {
            const boxes = [...document.querySelectorAll(".utilities > button")]
              .filter((b) => b.offsetWidth)
              .map((b) => b.getBoundingClientRect());
            return (
              boxes[0].left >= 0 &&
              boxes.at(-1).right <= innerWidth &&
              boxes.every((b, i) => !i || b.left >= boxes[i - 1].right) &&
              document.documentElement.scrollWidth <= innerWidth
            );
          });
        if (!(await tidy())) issues.push([...at, "sealed controls"]);
        const axe = async (part) => {
          for (const v of (await new AxeBuilder({ page: p }).analyze())
            .violations)
            issues.push([...at, part, v.id, v.nodes.map((n) => n.target)]);
        };
        await axe("sealed");
        await p.click(".theme-button");
        const panel = await p.locator(".theme-panel").boundingBox();
        if (panel.x < 0 || panel.x + panel.width > width)
          issues.push([...at, "panel leaves the screen"]);
        await axe("panel");
        await p.keyboard.press("Escape");
        await p.click(".envelope");
        if (!(await tidy())) issues.push([...at, "open controls"]);
        await axe("open");
      }
    assert.deepEqual(
      [...loaded].sort(),
      [...own[theme], "wax-" + theme].sort(),
      "materials of " + theme,
    );
    await context.close();
  }),
);
assert.deepEqual(issues, []);

// Changing the theme keeps the guest's place, language and music.
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
});
const p = await context.newPage();
await p.goto(base + "/?lang=te#to=Ravi", { waitUntil: "networkidle" });
await p.focus(".theme-button");
await p.keyboard.press("Enter");
await p.locator(".theme-panel").waitFor();
await p.keyboard.press("Tab");
await p.keyboard.press("Tab");
await p.keyboard.press("Enter");
await p.waitForFunction(
  () => document.documentElement.dataset.theme === "burgundy",
);
await p.keyboard.press("Escape");
assert.ok(
  await p.evaluate(() => document.activeElement.matches(".theme-button")),
);
await p.click(".envelope");
await p.waitForSelector("#home.inside", { timeout: 9000 });
await p.waitForFunction(() => !document.querySelector("audio").paused);
await p.evaluate(() => scrollTo({ top: 60, behavior: "instant" }));
await p.click(".theme-button");
const before = await p.evaluate(() => {
  window.sameSong = document.querySelector("audio");
  return [scrollY, window.sameSong.currentTime];
});
for (const name of ["midnight", "olive", "sand"]) {
  await p.click(`.theme-panel button:nth-child(${themes.indexOf(name) + 1})`);
  await p.waitForFunction(
    (name) => document.documentElement.dataset.theme === name,
    name,
  );
}
await p.waitForTimeout(900);
const after = await p.evaluate(() => [
  scrollY,
  window.sameSong.currentTime,
  window.sameSong.paused || window.sameSong !== document.querySelector("audio"),
]);
assert.equal(after[0], before[0]);
assert.ok(after[1] > before[1]);
assert.equal(after[2], false);
assert.match(p.url(), /lang=te&theme=sand#to=Ravi$/);
await p.reload({ waitUntil: "networkidle" });
assert.equal(await current(p), "sand");
await context.close();
await browser.close();
console.log("Themes passed");
