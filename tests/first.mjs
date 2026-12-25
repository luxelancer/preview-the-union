import { chromium, devices } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import { demo, languages, telugu } from "./languages.mjs";
const url = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const p = await ctx.newPage();
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  for (const l of languages) {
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
          // Tall on upright screens, wide on the others.
          envelope.height > envelope.width !== innerHeight > innerWidth &&
            "envelope shape",
          Math.max(envelope.width / innerWidth, envelope.height / innerHeight) <
            0.42 && "envelope small",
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
    for (const hidden of ["#invitation", "#reply", "#keepsake", ".hamburger"])
      assert.equal(await p.locator(hidden).isVisible(), false, hidden);
    // Language, theme, music, envelope: nothing else can be reached by keyboard.
    for (let press = telugu ? 0 : 1; press < 4; press++)
      await p.keyboard.press("Tab");
    assert.ok(await p.locator(".envelope:focus").count());
    await p.keyboard.press("Enter");
    await p.waitForSelector("#home.inside h1:focus");
    assert.equal(await p.locator(".envelope").count(), 0);
    for (const shown of ["#invitation", "#reply", "#keepsake", ".hamburger"])
      await p.locator(shown).waitFor({ timeout: 1000 });
    // The layout targets below are for a link without a greeting.
    await p.goto("about:blank");
    await p.goto(url + "/?cover=0&lang=" + l, { waitUntil: "networkidle" });
    assert.deepEqual(
      await p
        .locator("main section")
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
        "reply",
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
      // Photographs take turns on either side of the line, details opposite.
      // The line runs from the first dot to the last and no further.
      const faults = await p.locator(".celebrations ol").evaluate((list) => {
        const box = (el) => el.getBoundingClientRect(),
          mid = (r, side) => (r[side[0]] + r[side[1]]) / 2,
          faults = [];
        const items = [...list.children];
        const rail = getComputedStyle(list, "::before");
        const across = parseFloat(rail.width) > parseFloat(rail.height);
        const side = across ? ["top", "bottom"] : ["left", "right"],
          along = across ? ["left", "right"] : ["top", "bottom"];
        items.forEach((item, j) => {
          const photo = box(item.querySelector(".event-image")),
            text = box(item.querySelector(".event-text"));
          const before = mid(photo, side) < mid(text, side);
          if (before !== (j % 2 === 0)) faults.push("side " + j);
          if (
            before
              ? photo[side[1]] > text[side[0]] + 1
              : text[side[1]] > photo[side[0]] + 1
          )
            faults.push("overlap " + j);
          for (const line of item.querySelectorAll("h3, time, p"))
            if (line.scrollWidth > line.clientWidth + 1)
              faults.push("wide " + line.textContent);
        });
        const from = across ? parseFloat(rail.left) : parseFloat(rail.top);
        const length = parseFloat(across ? rail.width : rail.height);
        const first = mid(box(items[0]), along) - box(list)[along[0]],
          last = mid(box(items.at(-1)), along) - box(list)[along[0]];
        if (Math.abs(from - first) > 1 || Math.abs(from + length - last) > 1)
          faults.push(["rail", from, length, first, last].join(" "));
        return faults;
      });
      if (faults.length) issues.push([l, width, "timeline", ...faults]);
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
      // These fill the screen too, except on an upright tablet.
      if (width > height || width <= 680)
        for (const id of ["couple", "story", "events"]) {
          const box = await p.locator("#" + id).boundingBox();
          if (box.height < height - 1)
            issues.push([l, width, id + " height", box.height, height]);
        }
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
      // Words keep clear of each other.
      const crowded = await p.evaluate(() => {
        const text = (element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect();
        };
        const names = [...document.querySelectorAll(".count small")].map(text);
        const story = document.querySelector("#story article");
        const last = Math.max(
          ...[...story.querySelectorAll("p")]
            .filter((line) => !line.closest("details"))
            .map((line) => text(line).bottom),
        );
        const button = story.querySelector("summary").getBoundingClientRect();
        return [
          names.some((name, n) => n && name.left - names[n - 1].right < 6) &&
            "countdown names touch",
          button.top - last < 8 && "story touches its button",
        ].filter(Boolean);
      });
      if (crowded.length) issues.push([l, width, ...crowded]);
      await p.evaluate(() => window.scrollTo(0, 0));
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
      await p.waitForTimeout(100);
      const size = (selector) =>
        p
          .locator(selector)
          .evaluate((el) => [el.offsetWidth, el.offsetHeight].join());
      const photo = await size("#venue .scene");
      const section = await size("#venue");
      const questions = p.locator("#venue .travel button");
      assert.equal(await questions.count(), 2);
      for (const index of [0, 1]) {
        await questions.nth(index).click();
        await p.waitForTimeout(700);
        assert.equal(
          await p.locator("#venue .travel [aria-expanded=true]").count(),
          1,
        );
        if ((await size("#venue .scene")) !== photo)
          issues.push([l, width, index, "venue photo resized"]);
        if (width > 680 && (await size("#venue")) !== section)
          issues.push([l, width, index, "venue resized", section]);
      }
      // Each family can be called, and every name and number fits its row.
      const calls = p.locator("#venue .families a");
      assert.equal(await calls.count(), 2);
      for (const call of await calls.all()) {
        assert.match(await call.getAttribute("href"), /^tel:\+?\d+$/);
        const [height, spills] = await call.evaluate((el) => [
          el.offsetHeight,
          el.scrollWidth > el.clientWidth,
        ]);
        if (height < 44 || spills)
          issues.push([l, width, "family number", height, spills]);
      }
      // Phones can close the answer again; wider screens always show one.
      await questions.nth(1).click();
      await p.waitForTimeout(700);
      assert.equal(
        await p.locator("#venue .travel .answer:visible").count(),
        width > 680 ? 1 : 0,
      );
    }
    await p.setViewportSize({ width: 375, height: 812 });
    const photos = await p
      .locator("#home, #couple, #story, #gallery .album, footer")
      .locator("img")
      .evaluateAll((all) =>
        all.map((im) => new URL(im.src).search.split("&")[0]),
      );
    assert.equal(new Set(photos).size, photos.length, "repeated photo");
    // Each celebration opens in Google Calendar from a list.
    await p.click("#events .save-all");
    const list = p.locator("#calendar");
    assert.ok(await list.isVisible());
    const links = await list
      .locator("li a")
      .evaluateAll((all) =>
        all.map((a) => new URL(a.href).searchParams.get("dates").slice(0, 16)),
      );
    assert.deepEqual(links, [
      "20270214T043000Z",
      "20270214T103000Z",
      "20270215T133000Z",
      "20270216T031500Z",
    ]);
    // The demo tells visitors where to ask for one: at its end, and in the menu.
    for (const ask of [".yours a", ".drawer-yours"]) {
      const link = new URL(await p.locator(ask).getAttribute("href"));
      assert.equal(link.origin + link.pathname, "https://wa.me/916309831932");
      assert.match(link.searchParams.get("text"), /Luxelancer.*The Union/);
    }
    const panel = await new AxeBuilder({ page: p })
      .include("#calendar")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const v of panel.violations)
      issues.push([l, "calendar", v.id, v.nodes.map((n) => n.target)]);
    await p.keyboard.press("Escape");
    assert.equal(await list.isVisible(), false);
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
    // Only the menu button follows the page, in its own place.
    await p.waitForFunction(
      () => document.querySelector(".vinyl").getBoundingClientRect().bottom < 0,
    );
    assert.ok(
      await p
        .locator(".hamburger")
        .evaluate((el) => el.getBoundingClientRect().top >= 8),
    );
    for (const [id, over] of [
      ["invitation", "paper"],
      ["wedding", "date"],
      ["reply", "paper"],
      ["home", "dark"],
    ]) {
      await p
        .locator("#" + id)
        .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      await p.locator(`.hamburger[data-over=${over}]`).waitFor();
    }
    await p.fill("input[name=name]", "Demo");
    await p.check("[value=true]");
    await p.locator("#reply .counter button").last().click();
    await p.locator("#reply .joining label").last().click();
    await p.evaluate(() => {
      window.open = (link) => {
        window.sent = link;
        return {};
      };
    });
    await p.click("#reply .btn");
    await p.waitForFunction(
      () => document.querySelector("#response").textContent,
    );
    const sent = await p.evaluate(() => window.sent);
    // A sample thanks its visitor and sends nothing.
    if (demo) assert.equal(sent, undefined);
    else assert.match(new URL(sent).searchParams.get("text"), /:\* 2$/);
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
    await moving.waitForSelector("#home.inside h1:focus", { timeout: 9000 });
    assert.equal(
      await moving
        .locator(".opening-photo")
        .evaluate((el) => getComputedStyle(el).transform),
      "none",
    );
    await moving.goto(url + "/?lang=en&cover=0");
    assert.equal(await moving.locator(".envelope").count(), 0);
  }
  // The corner flowers are multiplied onto the paper, so any tint in the
  // picture's background would show as a square around them.
  const flower = sharp("public/images/sculpted-jasmine.webp");
  const { width: side } = await flower.metadata();
  for (const edge of [
    { left: side - 40, top: 0, width: 40, height: side },
    { left: 0, top: side - 40, width: side, height: 40 },
  ]) {
    const { channels } = await sharp(
      await flower.clone().extract(edge).png().toBuffer(),
    ).stats();
    assert.ok(
      channels.every((channel) => channel.min === 255),
      "flower edge",
    );
  }
  // The envelope sinks as it opens. The tip of its flap stays on the screen, also
  // behind the photograph, and the words on it are whole or gone.
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [844, 390],
    [1440, 900],
    [1911, 968],
  ]) {
    const page = await browser.newPage();
    await page.setViewportSize({ width, height });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const at = () =>
      page.evaluate(() => {
        const box = (part) => part.getBoundingClientRect();
        const flap = [...document.querySelectorAll(".flap")].find(
            (part) => part.getClientRects().length,
          ),
          words = document.querySelector(".addressee"),
          written = document.createRange();
        written.selectNodeContents(words);
        return {
          envelope: box(flap.parentElement.querySelector(".pocket")).toJSON(),
          tip: box(flap).top,
          foot: Number(getComputedStyle(words).opacity)
            ? written.getBoundingClientRect().bottom
            : 0,
        };
      });
    const before = await at();
    await page.click(".envelope");
    await page.waitForSelector("#home[data-print]");
    await page.waitForTimeout(700);
    const open = await at();
    assert.ok(open.envelope.top > before.envelope.top + 20, `${width} sinks`);
    assert.equal(open.envelope.width, before.envelope.width);
    assert.equal(open.envelope.height, before.envelope.height);
    assert.ok(open.tip >= 0, `${width} flap ${open.tip}`);
    assert.ok(open.foot <= height, `${width} words ${open.foot}`);
    await page.close();
  }
  // An iPhone is taken to its own calendar, with one celebration or with all.
  const apple = await browser.newContext({
    ...devices["iPhone 15"],
    reducedMotion: "reduce",
  });
  const phone = await apple.newPage();
  await apple.route("**/wedding.ics**", (route) =>
    route.fulfill({ contentType: "text/html", body: "calendar" }),
  );
  for (const [button, asked] of [
    ["#wedding .actions a", ""],
    [".save-all", "&all=1"],
  ]) {
    await phone.goto(url + "/?cover=0", { waitUntil: "networkidle" });
    await phone.click(button);
    await phone.waitForURL(url + "/wedding.ics?lang=en" + asked);
  }
  await apple.close();
  const page = await fetch(url + "/wedding.ics?all=1");
  assert.match(page.headers.get("content-type"), /^text\/calendar/);
  assert.match(page.headers.get("content-disposition"), /^inline/);
  assert.equal((await page.text()).split("BEGIN:VEVENT").length, 5);
  // The menu opens out of the heart, closes back into it, then follows the link.
  const menu = moving.locator("dialog.drawer"),
    sheet = menu.locator(".drawer-sheet");
  const rested = () =>
    moving.waitForFunction(
      () => {
        const menu = document.querySelector("dialog.drawer[open]");
        return (
          menu &&
          !menu.querySelector(".drawer-sheet").style.clipPath &&
          !menu.querySelector(".drawer-wave path").getAttribute("d")
        );
      },
      null,
      { timeout: 3000 },
    );
  const middle = (selector) =>
    moving.locator(selector).evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    });
  for (const [width, height, lang] of [
    [390, 844, "en"],
    [1440, 900, languages.at(-1)],
    [844, 390, "en"],
  ]) {
    await moving.setViewportSize({ width, height });
    await moving.goto(url + "/?cover=0&lang=" + lang, {
      waitUntil: "networkidle",
    });
    const button = await middle(".hamburger");
    await moving.click(".hamburger");
    await moving.waitForTimeout(350);
    assert.match(
      await sheet.evaluate((el) => getComputedStyle(el).clipPath),
      /^path/,
    );
    // The heart around the paper is in the theme's own colour.
    assert.ok(
      await menu.locator(".drawer-wave path").evaluate((el) => {
        const paint = document.createElement("i");
        paint.style.color = "var(--accent)";
        el.closest("dialog").append(paint);
        const accent = getComputedStyle(paint).color;
        paint.remove();
        return el.getAttribute("d") && getComputedStyle(el).fill === accent;
      }),
    );
    // A small heart first goes to the middle of the screen, and spreads there.
    await moving.waitForFunction(
      () => {
        const box = document
          .querySelector(".drawer-wave path")
          .getBoundingClientRect();
        return (
          Math.abs(box.left + box.width / 2 - innerWidth / 2) < 3 &&
          Math.abs(box.top + box.height / 2 - innerHeight / 2) < 12 &&
          box.width > 60 &&
          box.width < Math.min(innerWidth, innerHeight)
        );
      },
      null,
      { timeout: 2000 },
    );
    const cross = await middle(".drawer .dismiss");
    assert.ok(Math.hypot(cross[0] - button[0], cross[1] - button[1]) < 2);
    await rested();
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
    await rested();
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
    // The names come to rest in their own places, on paper that fills the
    // screen, and the section on show is the one that is marked.
    await moving.click(".hamburger");
    await rested();
    assert.deepEqual(
      await menu
        .locator("a[aria-current]")
        .evaluateAll((all) => all.map((link) => link.hash)),
      ["#venue"],
    );
    // Its name is in the gold script, and only there.
    assert.deepEqual(
      await menu
        .locator("nav a")
        .evaluateAll((all) =>
          all.map((link) =>
            [...link.querySelectorAll("i")]
              .map((words) => Math.round(getComputedStyle(words).opacity * 100))
              .join(),
          ),
        ),
      await menu
        .locator("nav a")
        .evaluateAll((all) =>
          all.map((link) => (link.hash === "#venue" ? "0,100" : "100,0")),
        ),
    );
    assert.deepEqual(
      await sheet.evaluate((el) => {
        const { width, height } = el.getBoundingClientRect();
        return [
          width - innerWidth,
          height - innerHeight,
          el.scrollWidth - width,
        ];
      }),
      [0, 0, 0],
    );
    assert.ok(
      await menu.locator("nav a span").evaluateAll((all) =>
        all.every((name) => {
          const { opacity, transform } = getComputedStyle(name);
          return opacity === "1" && transform === "none";
        }),
      ),
    );
    await moving.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden", timeout: 2000 });
    // A name can be tapped as soon as it shows, while the paper still grows.
    await moving.click(".hamburger");
    // On a short screen the list is still where the last tap left it.
    await menu.locator(".drawer-sheet").evaluate((el) => el.scrollTo(0, 0));
    await moving.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".drawer a[href='#home'] span"))
          .opacity > 0.4,
    );
    await moving.mouse.click(...(await middle(".drawer a[href='#home'] span")));
    await menu.waitFor({ state: "hidden", timeout: 2000 });
    await moving.waitForFunction(() => scrollY < 5);
  }
  // The portraits, the celebrations and the venue strip open once each.
  for (const [section, photo, count] of [
    ["#couple", ".portrait", 2],
    ["#events", ".event-image", 4],
    ["#venue", ".scene", 1],
  ]) {
    await moving.goto(url + "/?cover=0", { waitUntil: "networkidle" });
    const show = (name) =>
      moving.evaluate((selector) => {
        const top = selector
          ? document.querySelector(selector).getBoundingClientRect().top
          : -scrollY;
        window.scrollBy({ top, behavior: "instant" });
      }, name);
    const opening = () =>
      moving
        .locator(section + " " + photo)
        .evaluateAll(
          (parts) =>
            parts.filter(
              (part) =>
                part.closest(".entered") && part.getAnimations().length > 0,
            ).length,
        );
    await show(section);
    await moving.waitForTimeout(400);
    assert.equal(await opening(), count);
    await moving.waitForTimeout(4500);
    assert.equal(await opening(), 0);
    await show("");
    await moving.waitForTimeout(300);
    await show(section);
    await moving.waitForTimeout(300);
    assert.equal(await opening(), 0);
  }
  await moving.setViewportSize({ width: 1440, height: 900 });
  // The page rests on the opening photograph, even if the address names a section.
  await moving.goto("about:blank");
  await moving.goto(url + "/?lang=en#venue", { waitUntil: "networkidle" });
  assert.equal(await moving.evaluate(() => scrollY), 0);
  await moving.click(".envelope");
  // Every frame is noted: the shade over the photograph must never jump.
  const shade = await moving.evaluate(
    () =>
      new Promise((done) => {
        const home = document.querySelector("#home"),
          seen = [];
        const note = () => {
          if (home.className === "inside")
            seen.push([
              performance.now(),
              Number(getComputedStyle(home, ":after").opacity),
            ]);
          if (seen.at(-1)?.[1] === 1) done(seen);
          else requestAnimationFrame(note);
        };
        note();
      }),
  );
  assert.ok(shade[0][1] < 0.05, "the shade starts clear");
  assert.ok(shade.at(-1)[0] - shade[0][0] > 2000, "and deepens slowly");
  assert.deepEqual(await moving.evaluate(() => [scrollY, location.hash]), [
    0,
    "",
  ]);
  // Wherever a guest has been, a refresh starts again at the envelope, with the
  // guest's name on it.
  for (const visit of ["/#to=Ravi", "/?lang=en&theme=olive&cover=0#to=Ravi"]) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    await page.goto(url + visit, { waitUntil: "networkidle" });
    if (await page.locator(".envelope").count()) await page.click(".envelope");
    await page.waitForSelector("#home.inside");
    for (const link of ["#reply", "#venue"]) {
      await page.click(".hamburger");
      await page.click(`dialog.drawer a[href='${link}']`);
      await page.waitForFunction(
        (link) =>
          Math.abs(document.querySelector(link).getBoundingClientRect().top) <
          5,
        link,
      );
      await page.waitForFunction(() => location.hash === "#to=Ravi");
    }
    assert.equal(page.url(), url + "/#to=Ravi");
    await page.reload({ waitUntil: "networkidle" });
    assert.ok(await page.locator("#home.sealed").isVisible());
    await page.waitForFunction(
      () => document.querySelector(".addressee").textContent === "Ravi",
    );
    await page.close();
  }
  // A stalled animation still opens the invitation.
  await moving.goto("about:blank");
  await moving.goto(url + "/?lang=en", { waitUntil: "networkidle" });
  await moving.evaluate(() => {
    Element.prototype.animate = () => ({ finished: new Promise(() => {}) });
  });
  await moving.click(".envelope");
  await moving.waitForSelector("#home.inside", { timeout: 8000 });
  // A phone's address bar hides and returns as guests scroll. Only svh and vh
  // stay the same then, so here they are fixed while the visible height changes.
  for (const [width, low, tall] of [
    [320, 454, 528],
    [360, 604, 660],
    [375, 628, 712],
    [390, 664, 745],
    [844, 340, 390],
  ]) {
    const phone = await browser.newContext({
      viewport: { width, height: low },
      reducedMotion: "reduce",
    });
    const page = await phone.newPage();
    await page.route(/\.css/, async (route) => {
      const response = await route.fetch();
      const fixed = (await response.text()).replace(
        /([\d.]+)(s?)vh\b/g,
        (_, part, small) => (part * (small ? low : tall)) / 100 + "px",
      );
      await route.fulfill({ response, body: fixed });
    });
    for (const query of ["", "&photo=0"]) {
      await page.goto(url + "/?cover=0" + query, { waitUntil: "networkidle" });
      const layout = () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll(
              "main *:not(svg *, .press-card *), footer",
            ),
          ]
            .filter((el) => el instanceof HTMLElement)
            .map((el) => {
              const box = el.getBoundingClientRect();
              return [
                el.closest("[id]")?.id,
                el.tagName,
                Math.round(box.top + scrollY),
                el.offsetHeight,
              ].join(" ");
            }),
        );
      const before = await layout();
      await page.setViewportSize({ width, height: tall });
      await page.waitForTimeout(200);
      assert.deepEqual(await layout(), before, "the page keeps its place");
      await page.setViewportSize({ width, height: low });
    }
    await phone.close();
  }
  // A tap that comes before the scripts, or before the photograph, is kept. The
  // envelope then opens as usual, with its song and without loading the page again.
  for (const late of ["scripts", "photograph"]) {
    const slow = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const page = await slow.newPage();
    page.on("pageerror", (error) => issues.push(error.message));
    let release,
      loads = 0,
      songs = 0;
    const held = new Promise((done) => (release = done));
    const holding =
      late === "scripts" ? /\/_next\/static\/.*\.js/ : /hero[^/]*\.webp/;
    await page.route(holding, async (route) => {
      await held;
      await route.continue().catch(() => {});
    });
    page.on("request", (request) => {
      if (request.isNavigationRequest()) loads++;
      if (request.resourceType() === "media") songs++;
    });
    await page.goto(url + "/?lang=en#to=Ravi", { waitUntil: "commit" });
    await page.waitForFunction(() => {
      const hint = document.querySelector(".open-hint");
      return hint && getComputedStyle(hint).opacity === "1";
    });
    if (late === "photograph")
      await page.waitForSelector(".envelope-scene[data-ready]");
    const seal = () =>
      page.evaluate(
        () => getComputedStyle(document.querySelector(".wax")).animationName,
      );
    assert.equal(await seal(), "none");
    await page.tap(".envelope");
    // A second tap while it waits changes nothing.
    await page.tap(".envelope");
    await page.waitForTimeout(600);
    assert.equal(await seal(), "wax-waits", "the seal answers the tap");
    assert.equal(
      await page.locator("#home.sealed:not([data-flap])").count(),
      1,
    );
    assert.equal(songs, 0, "the song does not compete with the page");
    release();
    await page.waitForSelector("#home[data-flap]", { timeout: 6000 });
    await page.waitForSelector("#home[data-print]");
    assert.ok(
      await page.evaluate(
        () => document.querySelector(".opening-photo img").naturalWidth,
      ),
      "the photograph is there to rise",
    );
    await page.waitForSelector("#home.inside");
    await page.waitForFunction(() => !document.querySelector("audio").paused);
    assert.equal(loads, 1, `waiting for the ${late}, the page loads once`);
    await slow.close();
  }
  // A photograph that never comes does not keep the invitation closed.
  {
    const lost = await browser.newContext();
    const page = await lost.newPage();
    await page.route(/hero[^/]*\.webp/, () => {});
    await page.goto(url + "/?lang=en", { waitUntil: "commit" });
    await page.waitForSelector(".envelope-scene[data-ready]");
    await page.click(".envelope");
    await page.waitForSelector("#home.inside", { timeout: 12000 });
    await lost.close();
  }
  // The sections are laid out behind the sealed envelope, where nobody can see or
  // reach them, and all of them are there once it has opened.
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    const page = await browser.newPage({ viewport });
    await page.goto(url + "/?lang=en", { waitUntil: "load" });
    await page.waitForFunction(() => {
      const parts = [...document.querySelectorAll(".ahead > *")];
      return parts.length > 8 && parts.every((part) => "laid" in part.dataset);
    });
    assert.deepEqual(
      await page.evaluate(() => ({
        // The page is no longer than the envelope's own screen.
        longer:
          document.documentElement.scrollHeight -
          document.querySelector("#home").offsetHeight,
        seen: [...document.querySelectorAll(".ahead > *")].filter((part) =>
          part.checkVisibility(),
        ).length,
        reached: [...document.querySelectorAll(".ahead :is(a, button, input)")]
          .filter((link) => {
            link.focus();
            return document.activeElement === link;
          })
          .map((link) => link.textContent),
      })),
      { longer: 0, seen: 0, reached: [] },
    );
    await page.click(".envelope");
    await page.waitForSelector("#home.inside");
    await page.waitForFunction(
      () =>
        !document.querySelector(".behind") &&
        [...document.querySelectorAll(".ahead > *")].every((part) =>
          part.checkVisibility(),
        ),
      undefined,
      { timeout: 1500 },
    );
    await page.close();
  }
  // A page whose scripts are off, or never arrive, opens too.
  for (const scripts of [false, true]) {
    const bare = await browser.newContext({ javaScriptEnabled: scripts });
    const page = await bare.newPage();
    if (scripts)
      await page.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
    await page.goto(url + `/?lang=${languages.at(-1)}#to=Ravi`);
    assert.equal(await page.locator("#invitation").isVisible(), false);
    await page.click(".envelope");
    await page.waitForSelector("#home.inside");
    assert.ok(await page.locator("#invitation").isVisible());
    assert.equal(
      await page.locator("html").getAttribute("lang"),
      languages.at(-1),
    );
    if (scripts) assert.match(page.url(), /#to=Ravi$/);
    await bare.close();
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
