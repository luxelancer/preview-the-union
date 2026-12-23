import type { Invitation } from "@/config/types";

/** The celebrations on show, in their order. */
export const celebrations = (i: Invitation) =>
  i.show.events ? i.events.filter((e) => e.enabled !== false) : [];

/** Those a guest chooses from in the reply. One alone needs no question. */
export function choices(i: Invitation) {
  const shown = celebrations(i);
  return shown.length > 1 ? shown : [];
}
