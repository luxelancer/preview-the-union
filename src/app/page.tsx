import type { Metadata } from "next";
import { details, invitation as i } from "@/config/demo";
import { validate } from "@/lib/check";
import { photoShapes } from "@/lib/photo-shapes";
import { language, theme } from "@/lib/preferences";
import { Invitation } from "@/components/Invitation";
validate(details);
export async function generateMetadata(): Promise<Metadata> {
  const l = await language(),
    s = i.seo;
  // The address that guests use. Others may not open the one that Vercel gives
  // to a single deployment, and then a chat has no picture to show.
  const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL } = process.env;
  const host = VERCEL_PROJECT_PRODUCTION_URL || VERCEL_URL;
  const url =
    s.canonical ||
    SITE_URL ||
    (host ? "https://" + host : "http://localhost:3000");
  return {
    metadataBase: new URL(url),
    title: s.title[l],
    description: s.description[l],
    robots: { index: s.index ?? false, follow: s.index ?? false },
    alternates: { canonical: url },
    openGraph: {
      title: (s.shareTitle ?? s.title)[l],
      description: (s.shareDescription ?? s.description)[l],
      images: [s.shareImage ?? { url: "/share", width: 1200, height: 630 }],
      locale: l === "te" ? "te_IN" : "en_IN",
      url,
    },
  };
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cover?: string; photo?: string; venue?: string }>;
}) {
  const [l, look, p, shapes] = await Promise.all([
    language(),
    theme(),
    searchParams,
    photoShapes(i.gallery),
  ]);
  return (
    <Invitation
      initial={l}
      look={look}
      // A demo can be seen as it looks without an opening photograph.
      hero={i.mode === "demo" && p.photo === "0" ? undefined : i.hero}
      // And without one of the venue.
      scenery={i.mode === "demo" && p.venue === "0" ? null : i.venue.photo}
      shapes={shapes}
      cover={p.cover === undefined ? i.opening : p.cover === "1"}
    />
  );
}
