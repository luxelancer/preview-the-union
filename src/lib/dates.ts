import type { Language, Invitation } from "@/config/types";

export function format(
  iso: string,
  zone: string,
  l: Language,
  opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
) {
  return new Intl.DateTimeFormat(l === "te" ? "te-IN" : "en-IN", {
    ...opts,
    timeZone: zone,
  }).format(new Date(iso));
}
export function time(iso: string, zone: string, l: Language) {
  const date = new Date(iso);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: zone,
    }).format(date),
  );
  const mm = new Intl.DateTimeFormat("en-GB", {
    minute: "2-digit",
    timeZone: zone,
  })
    .format(date)
    .padStart(2, "0");
  return l === "te"
    ? [
        hour < 5
          ? "రాత్రి"
          : hour < 12
            ? "ఉదయం"
            : hour < 16
              ? "మధ్యాహ్నం"
              : hour < 19
                ? "సాయంత్రం"
                : "రాత్రి",
        (hour % 12 || 12) + ":" + mm,
      ].join(" ")
    : (hour % 12 || 12) + ":" + mm + " " + (hour < 12 ? "AM" : "PM");
}
export function remaining(iso: string, zone: string, now: number) {
  const target = Date.parse(iso),
    seconds = Math.ceil((target - now) / 1000);
  if (seconds <= 0) {
    const day = (ms: number) =>
      new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(ms);
    return day(now) === day(target) ? "today" : "past";
  }
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
}
function fold(line: string) {
  let result = "",
    length = 0;
  for (const c of line) {
    const bytes = Buffer.byteLength(c);
    if (length + bytes > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += c;
    length += bytes;
  }
  return result;
}
// What a calendar needs to know about each celebration, the wedding last.
export function occasions(i: Invitation, l: Language, all = false) {
  const couple = i.bride.name[l] + " & " + i.groom.name[l] + " · ";
  const place = (...parts: (string | null | undefined)[]) =>
    parts.filter(Boolean).join(", ");
  const start = Date.parse(i.wedding);
  return [
    ...(all && i.show.events
      ? i.events
          .filter((e) => e.enabled !== false && !e.ceremony)
          .map((e) => {
            const from = Date.parse(e.start);
            return {
              id: i.id + "-" + from,
              name: e.title[l],
              title: couple + e.title[l],
              from,
              to: from + 60000 * (e.minutes ?? 120),
              place: place(
                e.venue.name[l],
                e.venue.address[l] === i.venue.address[l]
                  ? i.venue.name[l]
                  : null,
                e.venue.address[l],
              ),
              note: "",
              map: e.venue.map,
            };
          })
      : []),
    {
      id: i.id,
      name:
        i.events.find((e) => e.ceremony)?.title[l] ??
        (l === "en" ? "Wedding" : "వివాహం"),
      title: couple + (l === "en" ? "Wedding" : "వివాహం"),
      from: start,
      to: start + 60000 * i.durationMinutes,
      place: place(i.venue.space?.[l], i.venue.name[l], i.venue.address[l]),
      note: i.arrival
        ? (l === "en" ? "Please be seated by " : "దయచేసి ") +
          time(i.arrival, i.zone, l) +
          (l === "en" ? "." : " కల్లా కూర్చోండి.")
        : "",
      map: undefined,
    },
  ];
}
type Occasion = ReturnType<typeof occasions>[number];
const stamp = (ms: number) =>
  new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

// Opens Google Calendar with everything filled in. The guest only saves it.
export function googleCalendar(e: Occasion, zone: string) {
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: stamp(e.from) + "/" + stamp(e.to),
    ctz: zone,
    location: e.place,
  });
  const details = [e.note, e.map].filter(Boolean).join("\n\n");
  if (details) query.set("details", details);
  return "https://calendar.google.com/calendar/render?" + query;
}

// The same for an iPhone, which opens it in its own calendar.
export function calendar(i: Invitation, l: Language, all = false) {
  const esc = (s: string) =>
    s.replace(/([\\;,])/g, "\\$1").replace(/\r\n|\n|\r/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Luxelancer//The Union//EN",
    ...occasions(i, l, all).flatMap((e) => [
      "BEGIN:VEVENT",
      "UID:" + e.id + "@the-union.luxelancer",
      "DTSTAMP:" + stamp(Date.now()),
      "DTSTART:" + stamp(e.from),
      "DTEND:" + stamp(e.to),
      "SUMMARY:" + esc(e.title),
      "LOCATION:" + esc(e.place),
      ...(e.note ? ["DESCRIPTION:" + esc(e.note)] : []),
      ...(e.map ? ["URL:" + e.map] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
