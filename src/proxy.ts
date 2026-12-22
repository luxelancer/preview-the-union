import { NextRequest, NextResponse } from "next/server";
import { chooseLanguage } from "@/config/languages";
import { chooseTheme } from "@/config/themes";
export function proxy(request: NextRequest) {
  // preferences.ts ignores a language or theme it does not know.
  const lang = request.nextUrl.searchParams.get("lang");
  const headers = new Headers(request.headers);
  headers.set(
    "x-union-language",
    lang ?? request.cookies.get("union-lang")?.value ?? "",
  );
  const theme = request.nextUrl.searchParams.get("theme");
  headers.set(
    "x-union-theme",
    theme ?? request.cookies.get("union-theme")?.value ?? "",
  );
  const response = NextResponse.next({ request: { headers } });
  const keep = { sameSite: "lax", maxAge: 31536000, path: "/" } as const;
  if (lang && lang === chooseLanguage(lang))
    response.cookies.set("union-lang", lang, keep);
  if (theme && theme === chooseTheme(theme))
    response.cookies.set("union-theme", theme, keep);
  return response;
}
export const config = { matcher: "/" };
