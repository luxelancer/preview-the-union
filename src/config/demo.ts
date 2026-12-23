import data from "../../data.json";
import type { Details, Invitation } from "./types";

// Everything about the couple is in data.json, at the top of the project. This
// only fills in what it need not say twice. check.ts reports what is missing.
export const details = data as unknown as Details;
export const invitation: Invitation = {
  ...details,
  events: (details.events ?? []).map((event) => ({
    ...event,
    // The ceremony starts at the time of the wedding.
    start: event.start ?? details.wedding,
    // An event without its own address is at the main venue.
    venue: event.venue?.address
      ? (event.venue as Invitation["events"][number]["venue"])
      : { ...details.venue, ...event.venue },
  })),
};
