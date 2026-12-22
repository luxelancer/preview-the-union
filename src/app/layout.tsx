import type { Viewport } from "next";
import { headers } from "next/headers";
import { invitation as i } from "@/config/demo";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/bodoni-moda/latin-400.css";
import "@fontsource-variable/jost";
import "@fontsource/italianno/latin-400.css";
import "@fontsource/ntr/telugu-400.css";
import "@fontsource/noto-serif-telugu/telugu-400.css";
import "./globals.css";
import "./heirloom.css";
import "./first.css";
import "./envelope.css";
import "./motion.css";
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#f5f3ee",
};
export default async function Root({
  children,
}: {
  children: React.ReactNode;
}) {
  const l = (await headers()).get("x-union-language");
  return (
    <html lang={l === "te" || l === "en" ? l : i.language}>
      <body>{children}</body>
    </html>
  );
}
