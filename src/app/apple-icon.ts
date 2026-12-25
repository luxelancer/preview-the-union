import { sealIcon } from "@/lib/envelope-picture";

// The seal on the home screen of an iPhone.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  return new Response(new Uint8Array(await sealIcon(size.width, true)), {
    headers: { "Content-Type": contentType },
  });
}
