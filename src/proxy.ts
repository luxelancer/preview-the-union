import { NextRequest, NextResponse } from "next/server";
import { chooseTheme } from "@/config/themes";
export function proxy(request: NextRequest) {
  const value = request.nextUrl.searchParams.get("lang");
  const selected = value === "te" || value === "en" ? value : null;
  const headers = new Headers(request.headers);
  headers.set(
    "x-union-language",
    selected ?? request.cookies.get("union-lang")?.value ?? "",
  );
  // preferences.ts ignores a name it does not know.
  const theme = request.nextUrl.searchParams.get("theme");
  headers.set(
    "x-union-theme",
    theme ?? request.cookies.get("union-theme")?.value ?? "",
  );
  const response = NextResponse.next({ request: { headers } });
  const keep = { sameSite: "lax", maxAge: 31536000, path: "/" } as const;
  if (selected) response.cookies.set("union-lang", selected, keep);
  if (theme && theme === chooseTheme(theme))
    response.cookies.set("union-theme", theme, keep);
  return response;
}
export const config = { matcher: "/" };
