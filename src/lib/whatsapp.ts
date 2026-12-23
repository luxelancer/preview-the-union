import type { Invitation, Language } from "@/config/types";
import { format } from "./dates";

export interface Reply {
  name: string;
  attending: boolean;
  guests: number;
  // Named in the guest's language. None when the page does not ask.
  celebrations: string[];
  message: string;
}
// A link that opens WhatsApp with the reply written out. The guest presses send.
// Asterisks make words bold there.
export function whatsappReply(
  i: Invitation,
  number: string,
  l: Language,
  { name, attending, guests, celebrations, message }: Reply,
) {
  const en = l === "en";
  const couple = i.bride.name[l] + " & " + i.groom.name[l];
  const line = (label: string, value: string) => "*" + label + ":* " + value;
  const text = [
    en ? "*" + couple + "’s wedding*" : "*" + couple + " వివాహం*",
    format(i.wedding, i.zone, l),
    "",
    line(en ? "Name" : "పేరు", name.trim()),
    attending
      ? line(en ? "Attending" : "హాజరు", en ? "Yes, with joy" : "సంతోషంగా వస్తాను")
      : line(
          en ? "Attending" : "హాజరు",
          en
            ? "Sadly, I can’t make it. My warmest wishes to you both"
            : "రాలేకపోతున్నాను. మీ ఇద్దరికీ నా శుభాకాంక్షలు",
        ),
    ...(attending && celebrations.length
      ? [line(en ? "Celebrations" : "వేడుకలు", celebrations.join(", "))]
      : []),
    ...(attending ? [line(en ? "Guests" : "మొత్తం అతిథులు", String(guests))] : []),
    ...(message.trim() ? [line(en ? "Message" : "సందేశం", message.trim())] : []),
  ].join("\n");
  // Unlike encodeURIComponent, this accepts an emoji cut in half by the limit.
  const query = new URLSearchParams({ text }).toString().replaceAll("+", "%20");
  return "https://wa.me/" + number.replace(/\D/g, "") + "?" + query;
}
