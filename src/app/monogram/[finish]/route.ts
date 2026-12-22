import { sealInitials } from "@/lib/initials";
import { monogram, type Finish } from "@/lib/monogram";

// The raised initials of an opening without a photograph, drawn once when the
// site is built.
export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = (): { finish: Finish }[] => [
  { finish: "gilt" },
  { finish: "plain" },
];

export async function GET(
  _: Request,
  { params }: { params: Promise<{ finish: string }> },
) {
  const initials = sealInitials();
  if (!initials) return new Response(null, { status: 404 });
  const { finish } = await params;
  return new Response(
    new Uint8Array(await monogram(initials[0], initials[1], finish as Finish)),
    { headers: { "Content-Type": "image/webp" } },
  );
}
