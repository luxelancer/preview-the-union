import type { Metadata } from "next";
import { headers } from "next/headers";
import { invitation as i } from "@/config/demo";
import { validate } from "@/lib/check";
import { Invitation } from "@/components/Invitation";
validate(i);
async function language() {
  const preferred = (await headers()).get("x-union-language");
  return preferred === "en" || preferred === "te" ? preferred : i.language;
}
export async function generateMetadata(): Promise<Metadata> {
  const l = await language(),
    s = i.seo;
  const url =
    s.canonical ||
    process.env.SITE_URL ||
    (process.env.VERCEL_URL
      ? "https://" + process.env.VERCEL_URL
      : "http://localhost:3000");
  return {
    metadataBase: new URL(url),
    title: s.title[l],
    description: s.description[l],
    robots: { index: s.index ?? false, follow: s.index ?? false },
    alternates: { canonical: url },
    openGraph: {
      title: (s.shareTitle ?? s.title)[l],
      description: (s.shareDescription ?? s.description)[l],
      images: [s.shareImage ?? "/share"],
      locale: l === "te" ? "te_IN" : "en_IN",
      url,
    },
  };
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cover?: string }>;
}) {
  const [l, p] = await Promise.all([language(), searchParams]);
  return (
    <Invitation
      initial={l}
      cover={p.cover === undefined ? i.opening : p.cover === "1"}
    />
  );
}
