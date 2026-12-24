import { invitation } from "@/config/demo";
import { chooseLanguage } from "@/config/languages";
import { calendar } from "@/lib/dates";
export function GET(req: Request) {
  const l = chooseLanguage(new URL(req.url).searchParams.get("lang"));
  const all = new URL(req.url).searchParams.get("all") === "1";
  return new Response(calendar(invitation, l, all), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition":
        // Shown by the calendar of an iPhone, not kept as a file.
        'inline; filename="' +
        invitation.slug +
        (all ? "-celebrations" : "") +
        '.ics"',
    },
  });
}
