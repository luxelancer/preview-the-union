import type { Viewport } from "next";
import { language, theme } from "@/lib/preferences";
import { themes } from "@/config/themes";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/bodoni-moda/latin-400.css";
import "@fontsource-variable/jost";
import "@fontsource/italianno/latin-400.css";
import "@fontsource/noto-serif-telugu/telugu-400.css";
import "./globals.css";
import "./first.css";
import "./envelope.css";
import "./motion.css";
import "./stamp.css";
import "./celebrations.css";
import "./monogram.css";
import "./venue-map.css";
import "./album.css";
import "./arrow.css";
import "./reply.css";
export async function generateViewport(): Promise<Viewport> {
  return { viewportFit: "cover", themeColor: themes[await theme()].bar };
}
export default async function Root({
  children,
}: {
  children: React.ReactNode;
}) {
  const [l, look] = await Promise.all([language(), theme()]);
  return (
    <html lang={l} data-theme={look}>
      <body>{children}</body>
    </html>
  );
}
