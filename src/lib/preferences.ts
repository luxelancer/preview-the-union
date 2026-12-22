import { headers } from "next/headers";
import { chooseLanguage } from "@/config/languages";
import { chooseTheme } from "@/config/themes";

// What the link or an earlier visit asked for, as passed on by proxy.ts.
export async function language() {
  return chooseLanguage((await headers()).get("x-union-language"));
}
export async function theme() {
  return chooseTheme((await headers()).get("x-union-theme"));
}
