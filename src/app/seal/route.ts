import { sealInitials } from "@/lib/initials";
import { raisedInitials } from "@/lib/relief";

// The letters on the envelope's seal, drawn once when the site is built.
export const dynamic = "force-static";

export async function GET() {
  const initials = sealInitials();
  if (!initials) return new Response(null, { status: 404 });
  return new Response(
    new Uint8Array(await raisedInitials(initials[0], initials[1])),
    { headers: { "Content-Type": "image/webp" } },
  );
}
