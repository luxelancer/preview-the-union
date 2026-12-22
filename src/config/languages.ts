import type { Language } from "./types";
import { invitation } from "./demo";

// While Telugu is switched off, everyone sees English, whatever their link or an
// earlier visit says.
export function chooseLanguage(asked?: string | null): Language {
  if (!invitation.show.telugu) return "en";
  return asked === "en" || asked === "te" ? asked : invitation.language;
}
