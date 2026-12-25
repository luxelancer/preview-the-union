import { envelopePicture } from "@/lib/envelope-picture";

// What a chat shows beside the link, drawn once when the site is built.
export const dynamic = "force-static";

export async function GET() {
  return new Response(new Uint8Array(await envelopePicture()), {
    headers: { "Content-Type": "image/jpeg" },
  });
}
