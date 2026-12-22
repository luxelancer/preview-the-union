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
export function isWeddingDay(i: Invitation, now: number) {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: i.zone });
  return local.format(now) === local.format(Date.parse(i.wedding));
}
export function calendar(i: Invitation, l: Language, all = false) {
  const stamp = (ms: number) =>
    new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const esc = (s: string) =>
    s.replace(/([\\;,])/g, "\\$1").replace(/\r\n|\n|\r/g, "\\n");
  const start = Date.parse(i.wedding);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Luxelancer//The Union//EN",
    ...(all && i.show.events
      ? i.events
          .filter((e) => e.enabled !== false && !e.ceremony)
          .flatMap((e) => {
            const ms = Date.parse(e.start);
            return [
              "BEGIN:VEVENT",
              "UID:" + i.id + "-" + ms + "@the-union.luxelancer",
              "DTSTAMP:" + stamp(Date.now()),
              "DTSTART:" + stamp(ms),
              "DTEND:" + stamp(ms + 60000 * (e.minutes ?? 120)),
              "SUMMARY:" +
                esc(
                  i.bride.name[l] +
                    " & " +
                    i.groom.name[l] +
                    " · " +
                    e.title[l],
                ),
              "LOCATION:" +
                esc(
                  [
                    e.venue.name[l],
                    e.venue.address[l] === i.venue.address[l]
                      ? i.venue.name[l]
                      : null,
                    e.venue.address[l],
                  ]
                    .filter(Boolean)
                    .join(", "),
                ),
              ...(e.venue.map ? ["URL:" + e.venue.map] : []),
              "END:VEVENT",
            ];
          })
      : []),
    "BEGIN:VEVENT",
    "UID:" + i.id + "@the-union.luxelancer",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(start + 60000 * i.durationMinutes),
    "SUMMARY:" +
      esc(
        i.bride.name[l] +
          " & " +
          i.groom.name[l] +
          (l === "en" ? " · Wedding" : " · వివాహం"),
      ),
    "LOCATION:" +
      esc(
        [i.venue.space?.[l], i.venue.name[l], i.venue.address[l]]
          .filter(Boolean)
          .join(", "),
      ),
    ...(i.arrival
      ? [
          "DESCRIPTION:" +
            esc(
              (l === "en" ? "Please be seated by " : "దయచేసి ") +
                time(i.arrival, i.zone, l) +
                (l === "en" ? "." : " కల్లా కూర్చోండి."),
            ),
        ]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
