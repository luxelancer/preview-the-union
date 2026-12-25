import sharp from "sharp";
import { hang, pack } from "../src/lib/album";
import { capitals } from "../src/lib/capitals";
import { sealInitials } from "../src/lib/initials";
import { monogram } from "../src/lib/monogram";
import { raisedInitials } from "../src/lib/relief";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { details, invitation as i } from "../src/config/demo";
import { problems, validate } from "../src/lib/check";
import { remaining, format, time, calendar } from "../src/lib/dates";
import { accept, validReply } from "../src/lib/responses";
import { choices } from "../src/lib/celebrations";
import { fitNames, widestWord, width } from "../src/lib/names";
import { whatsappReply } from "../src/lib/whatsapp";
import type { Details } from "../src/config/types";
test("local date, time and countdown across the wedding boundary", () => {
  assert.equal(format(i.wedding, i.zone, "en"), "16 February 2027");
  assert.equal(time(i.wedding, i.zone, "en"), "8:45 AM");
  assert.equal(time(i.wedding, i.zone, "te"), "ఉదయం 8:45");
  const ms = Date.parse(i.wedding);
  assert.deepEqual(remaining(i.wedding, i.zone, ms - 90061000), [1, 1, 1, 1]);
  assert.equal(remaining(i.wedding, i.zone, ms), "today");
  assert.equal(
    remaining(i.wedding, i.zone, Date.parse("2027-02-16T18:29:59Z")),
    "today",
  );
  assert.equal(
    remaining(i.wedding, i.zone, Date.parse("2027-02-16T18:30:00Z")),
    "past",
  );
});
test("calendar produces folded UTF-8 lines and UTC start/end", () => {
  for (const l of ["en", "te"] as const) {
    const body = calendar(i, l);
    assert.match(body, /DTSTART:20270216T031500Z/);
    assert.match(body, /DTEND:20270216T051500Z/);
    assert.ok(body.replaceAll("\r\n ", "").includes(i.venue.name[l]));
    assert.ok(
      body.split("\r\n").every((line) => Buffer.byteLength(line) <= 75),
    );
  }
});
test("both full and minimal configurations are valid", () => {
  validate(details);
  const other: Details = {
    ...details,
    events: [],
    mode: "production" as const,
  };
  for (const key of ["gallery", "music", "story", "reply"] as const)
    delete other[key];
  validate(other);
  assert.throws(() => validate({ ...details, wedding: "2027-02-16T08:45:00" }));
  assert.throws(() => validate({ ...details, zone: "invalid" }));
  assert.throws(() =>
    validate({ ...details, arrival: "2027-02-16T09:00:00+05:30" }),
  );
  assert.match(calendar(i, "en"), /Please be seated by 8:15 AM/);
  assert.match(calendar(i, "en"), /Jasmine Lawns/);
  assert.throws(() =>
    validate({
      ...details,
      venue: { ...details.venue, map: "javascript:void(0)" },
    }),
  );
  const [family] = details.families!;
  assert.throws(() =>
    validate({ ...details, families: [{ ...family, phone: "call us" }] }),
  );
});
test("replies on WhatsApp need a full number, and a real one when live", () => {
  const reply = (whatsapp: string) => ({
    ...details,
    reply: { limit: 10, whatsapp },
  });
  assert.throws(() => validate(reply("98765 43210")));
  assert.throws(() => validate(reply("+91 call us")));
  const live = { mode: "production" as const };
  assert.throws(() => validate({ ...reply("+91 00000 00000"), ...live }));
  validate({ ...reply("+91 98765 43210"), ...live });
});
test("says in plain words what is missing or wrong in data.json", () => {
  const data = JSON.parse(JSON.stringify(details));
  delete data.bride.parents.te;
  data.groom.naem = data.groom.name;
  data.theme = "gold";
  data.events[1].start = "14 February, 4 PM";
  data.events[2].title.en = " ";
  data.hero.faces[0] = [0.5, 0.5];
  data.show.reply = "yes";
  assert.deepEqual(problems(data), [
    "bride.parents.te is missing",
    "groom.naem is not a known detail. Check its spelling",
    "events #2.start must be a date and time with its offset, such as 2027-02-16T08:45:00+05:30",
    "events #3.title.en is empty",
    "hero.faces #1 needs 3 numbers",
    "theme must be one of olive, burgundy, sand, midnight",
    "show.reply must be true or false",
  ]);
  const later = structuredClone(details);
  delete later.events![0].start;
  later.events![1].venue.map = "https://maps.example";
  assert.deepEqual(problems(later), [
    "events #1.start is missing",
    "events #2.venue.address is missing. A place with its own map needs it",
  ]);
  assert.deepEqual(problems([]), ["data.json must be a group in { }"]);
});
test("events take what they leave out from the wedding", () => {
  const [haldi, , , ceremony] = i.events;
  assert.equal(ceremony.start, i.wedding);
  assert.deepEqual(haldi.venue.address, i.venue.address);
  assert.equal(haldi.venue.map, i.venue.map);
  assert.equal(haldi.venue.name.en, "Marigold Courtyard");
});
test("writes the reply for WhatsApp", () => {
  const reply = {
    name: " Ravi & Family ",
    attending: true,
    guests: 3,
    celebrations: ["Haldi", "Wedding"],
    message: " So happy!\n1+1 = ❤️ ",
  };
  const read = (l: "en" | "te", fields = {}) => {
    const link = whatsappReply(i, "+91 00000 00000", l, {
      ...reply,
      ...fields,
    });
    assert.match(link, /^https:\/\/wa\.me\/910000000000\?text=[^+\s]+$/);
    return new URL(link).searchParams.get("text");
  };
  assert.equal(
    read("en"),
    [
      "*Ananya & Rishi’s wedding*",
      "16 February 2027",
      "",
      "*Name:* Ravi & Family",
      "*Attending:* Yes, with joy",
      "*Celebrations:* Haldi, Wedding",
      "*Guests:* 3",
      "*Message:* So happy!\n1+1 = ❤️",
    ].join("\n"),
  );
  const decline = read("en", {
    attending: false,
    guests: 0,
    celebrations: [],
    message: " ",
  });
  assert.match(decline!, /Sadly/);
  assert.doesNotMatch(decline!, /Guests|Celebrations|Message/);
  assert.doesNotMatch(read("en", { celebrations: [] })!, /Celebrations/);
  assert.match(read("te")!, /అనన్య & రిషి/);
  // The limit on a message may cut an emoji in half.
  assert.match(read("en", { message: "Yes \ud83c" })!, /Yes/);
});
test("local files are present", () => {
  JSON.stringify(i, (key, v) => {
    if (key === "src") assert.ok(existsSync("public" + v), v);
    return v;
  });
});
const data = {
  name: " Guest ",
  message: "",
  choice: true,
  count: 2,
  celebrations: ["Haldi"],
  requestId: "ab75c326-e1ce-4a45-a92b-a9a838550ec6",
};
test("rejects invalid counts, celebrations, names and long messages", () => {
  const offered = ["Haldi", "Wedding"];
  assert.equal(validReply(data, 10, offered)?.name, "Guest");
  assert.deepEqual(validReply(data, 10, offered)?.celebrations, ["Haldi"]);
  // Where the page does not ask, a reply names none.
  assert.ok(validReply({ ...data, celebrations: undefined }, 10));
  for (const fields of [
    { name: " " },
    { count: 11 },
    { count: 1.5 },
    { count: -1 },
    { choice: false },
    { choice: false, count: 0 },
    { celebrations: [] },
    { celebrations: undefined },
    { celebrations: "Haldi" },
    { celebrations: ["Reception"] },
    { celebrations: ["Haldi", "Haldi"] },
    { message: "a".repeat(501) },
  ]) {
    assert.equal(validReply({ ...data, ...fields }, 10, offered), null);
  }
});
test("demo API refuses storage, live API requires a matching persistence receipt", async (t) => {
  const body = JSON.stringify({ ...data, invitationId: "another" });
  const request = (origin = "https://invite.example") =>
    new Request("https://invite.example/api/reply", {
      method: "POST",
      headers: {
        Origin: origin,
        "content-type": "application/json",
        "content-length": String(body.length),
      },
      body,
    });
  assert.equal((await accept(request(), i)).status, 404);
  const live = { ...i, mode: "production" as const };
  const old = { ...process.env };
  t.after(() => {
    process.env = old;
  });
  process.env.SITE_URL = "https://invite.example";
  process.env.REPLY_ENDPOINT = "https://storage.example";
  process.env.REPLY_SECRET = "test-only";
  assert.equal(
    (await accept(request("https://other.example"), live)).status,
    403,
  );
  let persisted = false;
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      assert.equal(JSON.parse(String(options.body)).invitationId, i.id);
      return Response.json({ persisted, requestId: data.requestId });
    },
  );
  assert.equal((await accept(request(), live)).status, 502);
  persisted = true;
  assert.equal((await accept(request(), live)).status, 204);
  assert.equal(mock.mock.calls.length, 2);
});

test("raises any two initials from the wax", async () => {
  const { bride, groom } = i;
  const names = [bride.name.en, groom.name.en];
  try {
    bride.name.en = " élodie";
    groom.name.en = "Waqar";
    assert.equal(sealInitials(), "EW");
    bride.name.en = "అనన్య";
    assert.equal(sealInitials(), null);
  } finally {
    [bride.name.en, groom.name.en] = names;
  }
  assert.equal(Object.keys(capitals).length, 26);
  // Letters of every width stay inside the ring around them.
  for (const pair of ["WM", "IJ", "QQ"]) {
    const { data, info } = await sharp(await raisedInitials(pair[0], pair[1]))
      .extractChannel("alpha")
      .raw()
      .toBuffer({ resolveWithObject: true });
    let reach = 0;
    data.forEach((alpha, k) => {
      if (alpha > 90)
        reach = Math.max(
          reach,
          Math.hypot((k % info.width) - 240, Math.floor(k / info.width) - 240),
        );
    });
    assert.ok(reach > 70 && reach < 156, pair + " reaches " + reach);
  }
});

test("raises initials for an opening without a photograph", async () => {
  for (const finish of ["gilt", "plain"] as const)
    for (const pair of ["WM", "IJ"]) {
      const { data, info } = await sharp(
        await monogram(pair[0], pair[1], finish),
      )
        .raw()
        .toBuffer({ resolveWithObject: true });
      let reach = 0,
        warm = 0,
        solid = 0;
      for (let k = 0; k < data.length; k += 4) {
        if (data[k + 3] < 90) continue;
        const at = k / 4;
        reach = Math.max(
          reach,
          Math.hypot(
            (at % info.width) - info.width / 2,
            Math.floor(at / info.width) - info.height / 2,
          ),
        );
        if (data[k + 3] > 250) {
          solid++;
          if (data[k] > data[k + 2] + 30) warm++;
        }
      }
      // Clear of the wreath, which starts at about seven tenths of the way out.
      assert.ok(reach > 140 && reach < 330, pair + " reaches " + reach);
      if (finish === "gilt") assert.ok(warm > 5000 && warm > solid * 0.9);
      else assert.ok(warm < 200, "plain letters keep the paper's colour");
    }
});
test("the album hangs any number of photographs uncropped", () => {
  const shapes = [1.5, 0.8, 1.5, 1.5, 0.8, 1.5, 1, 0.67, 2, 1.78];
  for (const n of [1, 2, 3, 6, 8, 13, 20])
    for (const [width, goal] of [
      [342, 430],
      [746, 540],
      [768, 289],
      [1310, 600],
    ]) {
      const ratios = Array.from({ length: n }, (_, i) => shapes[i % 10]);
      const { boxes, height } = hang(ratios, width, goal);
      assert.equal(boxes.length, n);
      assert.ok(height <= goal * 1.13);
      boxes.forEach((box, i) => {
        assert.ok(Math.abs(box.w / box.h - ratios[i]) < 0.001);
        assert.ok(box.x > -0.01 && box.x + box.w < width + 0.01);
        assert.ok(box.y > -0.01 && box.y + box.h < height + 0.01);
      });
    }
});
test("an upright phone hangs them larger, still uncropped", () => {
  const shapes = [1.5, 0.8, 1.5, 1.5, 0.8, 1.5, 1, 0.67, 2, 1.78];
  for (const n of [1, 2, 3, 6, 8, 13, 20, 40])
    for (const [width, limit] of [
      [320, 477],
      [390, 558],
      [390, 702],
      [768, 860],
    ]) {
      const ratios = Array.from({ length: n }, (_, i) => shapes[i % 10]);
      const { boxes, height } = pack(ratios, width, limit, 5);
      assert.equal(boxes.length, n);
      assert.ok(height <= limit + 0.01);
      boxes.forEach((a, i) => {
        assert.ok(Math.abs(a.w / a.h - ratios[i]) < 0.001);
        assert.ok(a.x > -0.01 && a.x + a.w < width + 0.01);
        assert.ok(a.y > -0.01 && a.y + a.h < height + 0.01);
        for (const b of boxes.slice(i + 1))
          assert.ok(
            a.x + a.w <= b.x + 0.01 ||
              b.x + b.w <= a.x + 0.01 ||
              a.y + a.h <= b.y + 0.01 ||
              b.y + b.h <= a.y + 0.01,
            "photographs overlap",
          );
      });
    }
});

test("sets long names between their words, and leaves short ones whole", () => {
  const fit = (a: string, b: string) =>
    fitNames([a, b], { room: 5.5, height: 3.2 });
  assert.deepEqual(fit("Ananya", "Rishi").lines, [["Ananya"], ["Rishi"]]);
  const { lines, wide } = fit("Venkata Sai Lakshmi", "Satya Narayana Murthy");
  assert.deepEqual(
    lines.map((name) => name.join(" ")),
    ["Venkata Sai Lakshmi", "Satya Narayana Murthy"],
  );
  assert.ok(lines.every((name) => name.length === 2));
  for (const line of lines.flat())
    assert.ok(width(line.toUpperCase()) <= wide, line);
  // A single long word can't be broken, so it is set smaller.
  assert.deepEqual(fit("Venkatasubbalakshmi", "Rishi").lines[0].length, 1);
});
test("measures the widest word, so that no name breaks inside one", () => {
  assert.equal(
    widestWord(["Venkata Lakshmi Subrahmanyam", "Rishi"]),
    width("Subrahmanyam"),
  );
  assert.equal(widestWord(["Pre-Wedding\nSangeet"]), width("Pre-Wedding"));
  // Signs join their letter in Telugu and take little room of their own.
  const telugu = widestWord(["సుబ్రహ్మణ్యం"]);
  assert.ok(telugu > 4.4 && telugu < 5, String(telugu));
});
test("asks about celebrations only when there is a choice", () => {
  assert.equal(choices(i).length, 4);
  const [first, ...others] = i.events;
  const hidden = others.map((e) => ({ ...e, enabled: false }));
  assert.equal(choices({ ...i, events: [first, ...hidden] }).length, 0);
  const show = { ...i.show, events: false };
  assert.equal(choices({ ...i, show }).length, 0);
});
