import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
const url = process.env.TEST_URL || "http://127.0.0.1:3218";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const issues = [];
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => issues.push(e.message));
  for (const l of ["en", "te"]) {
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(
        url + "/?design=heirloom&lang=" + l + "#to=Ravi%20%26%20Family",
      );
      await p.locator(".salute").filter({ hasText: "Ravi" }).waitFor();
      await p.evaluate(async () => {
        await document.fonts.ready;
        await document.querySelector(".exposure img").decode();
      });
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        issues.push([l, width, "overflow"]);
      if ([390, 1440].includes(width)) {
        const a = await new AxeBuilder({ page: p })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        for (const v of a.violations)
          issues.push([l, width, v.id, v.nodes.map((n) => n.target)]);
      }
      if (width === 320 || width === 390)
        await p.screenshot({
          path: "docs/screens/return-" + l + "-" + width + ".jpg",
        });
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".pin-event").first().click();
  await p.goto(url + "/?design=heirloom&lang=en");
  await p.click(".quick a[href='#plan']");
  assert.match(await p.innerText("#plan"), /Haldi/);
  await p.locator(".pin-event").first().click();
  await p.reload();
  await p.locator(".quick a[href='#events']").waitFor();
  await p.goto(url + "/personalise");
  await p.click(".recorder button");
  await p.getByRole("button", { name: "Stop recording" }).waitFor();
  await p.waitForTimeout(700);
  await p.click(".recorder button");
  const dl = p.waitForEvent("download");
  await p.click(".recorder a");
  assert.match((await dl).suggestedFilename(), /^welcome\./);
  console.log(
    "16 layouts, four Axe checks, returning guest plans and simulated recorder",
    JSON.stringify(issues),
  );
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
