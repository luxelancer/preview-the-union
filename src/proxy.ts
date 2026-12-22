import { NextRequest, NextResponse } from "next/server";
export function proxy(request: NextRequest) {
  const value = request.nextUrl.searchParams.get("lang");
  const selected = value === "te" || value === "en" ? value : null;
  const headers = new Headers(request.headers);
  headers.set(
    "x-union-language",
    selected ?? request.cookies.get("union-lang")?.value ?? "",
  );
  const response = NextResponse.next({ request: { headers } });
  if (selected)
    response.cookies.set("union-lang", selected, {
      sameSite: "lax",
      maxAge: 31536000,
      path: "/",
    });
  return response;
}
export const config = { matcher: "/" };
