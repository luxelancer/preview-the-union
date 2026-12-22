import { headers } from "next/headers";
import { invitation } from "@/config/demo";
import { chooseTheme } from "@/config/themes";

// What the link or an earlier visit asked for, as passed on by proxy.ts.
export async function language() {
  const asked = (await headers()).get("x-union-language");
  return asked === "en" || asked === "te" ? asked : invitation.language;
}
export async function theme() {
  return chooseTheme((await headers()).get("x-union-theme"));
}
