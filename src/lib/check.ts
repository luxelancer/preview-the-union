import type { Invitation } from "@/config/types";
export function validate(i: Invitation) {
  if (![i.id, i.slug].every((v) => /^[a-z0-9-]+$/.test(v)))
    throw Error("Use lowercase letters, numbers and hyphens in id and slug.");
  const check = (value: unknown, path: string) => {
    if (typeof value === "string" && !value.trim())
      throw Error("Empty " + path);
    if (typeof value === "object" && value)
      for (const [key, child] of Object.entries(value)) {
        if (
          ["hotel", "map", "canonical", "credit"].includes(key) &&
          !/^https:\/\//.test(child)
        )
          throw Error("Expected HTTPS at " + path + "." + key);
        if (key === "href" && !/^(https:\/\/|tel:|mailto:)/.test(child))
          throw Error("Invalid contact link");
        if (key === "phone" && !/^\+?\d[\d ]{6,18}\d$/.test(child))
          throw Error("Use digits and spaces in " + path + ".phone");
        if (key === "whatsapp" && !/^\+[1-9][\d ]{6,18}\d$/.test(child))
          throw Error(
            "Start " + path + ".whatsapp with + and the country code.",
          );
        if (key === "src" && !/^\/(?!\/)/.test(child))
          throw Error("Use local media in " + path);
        check(child, path + "." + key);
      }
  };
  check(i, "invitation");
  new Intl.DateTimeFormat("en", { timeZone: i.zone });
  if (
    i.arrival &&
    (Date.parse(i.arrival) > Date.parse(i.wedding) ||
      new Intl.DateTimeFormat("en", { timeZone: i.zone }).format(
        new Date(i.arrival),
      ) !==
        new Intl.DateTimeFormat("en", { timeZone: i.zone }).format(
          new Date(i.wedding),
        ))
  )
    throw Error("Arrival must be on the wedding day, by the Muhurtham.");
  for (const iso of [
    i.wedding,
    ...(i.arrival ? [i.arrival] : []),
    ...i.events.map((e) => e.start),
  ])
    if (!Number.isFinite(Date.parse(iso)) || !/(Z|[+-]\d\d:\d\d)$/.test(iso))
      throw Error("Use ISO timestamps with UTC offset. Check " + iso);
  if (!Number.isInteger(i.durationMinutes) || i.durationMinutes < 1)
    throw Error("Check durationMinutes");
  for (const e of i.events) {
    if (
      e.minutes !== undefined &&
      (!Number.isInteger(e.minutes) || e.minutes < 1)
    )
      throw Error("Invalid event duration");
    if (e.ceremony && Date.parse(e.start) !== Date.parse(i.wedding))
      throw Error("Check wedding ceremony time");
  }
  if (i.show.rsvp && i.rsvp) {
    const whatsapp = i.rsvp.whatsapp?.replaceAll(" ", "");
    if (
      !Number.isInteger(i.rsvp.limit) ||
      i.rsvp.limit < 1 ||
      i.rsvp.limit > 100
    )
      throw Error("Check RSVP guest limit");
    if (i.mode === "production" && /0{10}$/.test(whatsapp ?? ""))
      throw Error("Replace the zeros in rsvp.whatsapp with a real number.");
    if (
      i.mode === "production" &&
      !whatsapp &&
      (!process.env.RSVP_ENDPOINT?.startsWith("https://") ||
        !process.env.RSVP_SECRET ||
        !process.env.SITE_URL?.startsWith("https://"))
    )
      throw Error(
        "Set rsvp.whatsapp, or configure SITE_URL, RSVP_ENDPOINT and RSVP_SECRET for live replies, or disable show.rsvp.",
      );
  }
}
