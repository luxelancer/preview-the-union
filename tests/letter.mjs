import { chromium } from "playwright-core";
import assert from "node:assert/strict";

import { readFile } from "node:fs/promises";
const url = process.env.TEST_URL || "http://127.0.0.1:3218";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(25000);
  p.on("pageerror", (e) => console.log(e));
  await p.goto(url + "/personalise", { waitUntil: "networkidle" });
  await p.fill("[name=guest]", "Ravi & Family");
  await p.selectOption("[name=design]", "letter");
  await p.click("form button");
  await p.click("form a");
  await p.locator(".salute").filter({ hasText: "Ravi & Family" }).waitFor();
  assert.match(await p.innerText(".salute"), /Ravi & Family/);
  for (const l of ["en", "te"]) {
    if (l === "te") await p.click(".language");
    for (const width of [390, 1440]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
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
        window.scrollTo(0, 0);
      });
      const dir = "docs/screens/family-" + l + "-" + width;
      await p.screenshot({ path: dir + ".jpg", quality: 92 });
      await p.screenshot({
        path: dir + "-full.jpg",
        quality: 86,
        fullPage: true,
      });
    }
    await p.click(".read-letter");
    const d = p.waitForEvent("download");
    await p.click(".keepsake button");
    const dl = await d;
    await dl.saveAs("docs/screens/family-card-" + l + ".jpg");

    const events = p.waitForEvent("download");
    await p.click(".save-all");
    assert.equal(
      (await readFile(await (await events).path(), "utf8")).split(
        "BEGIN:VEVENT",
      ).length,
      5,
    );
    await p.click(".travel details:first-child summary");
    await p.click(".wordmark");
    console.log(l, "greeting, photo download, calendar and venue passed");
  }
  await p.clock.setFixedTime(new Date("2027-02-16T02:15:00Z"));
  await p.goto(url + "/?design=letter&lang=en");
  await p.waitForSelector(".day-note");
  assert.match(await p.innerText(".day-note"), /8:15 AM/);
  console.log("Wedding day passed");
} finally {
  await b.close();
}
