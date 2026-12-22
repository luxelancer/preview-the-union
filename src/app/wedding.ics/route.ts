import { invitation } from "@/config/demo";
import { calendar } from "@/lib/dates";
export function GET(req: Request) {
  const l = new URL(req.url).searchParams.get("lang") === "te" ? "te" : "en";
  const all = new URL(req.url).searchParams.get("all") === "1";
  return new Response(calendar(invitation, l, all), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="' +
        invitation.slug +
        (all ? "-celebrations" : "") +
        '.ics"',
    },
  });
}
