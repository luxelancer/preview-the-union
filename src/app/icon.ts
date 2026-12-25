import { sealIcon } from "@/lib/envelope-picture";

// The seal in the tab of the browser, for ordinary and for sharp screens.
const contentType = "image/png";
export const generateImageMetadata = () =>
  [32, 96].map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType,
  }));

export default async function Icon({ id }: { id: Promise<string> }) {
  return new Response(new Uint8Array(await sealIcon(Number(await id))), {
    headers: { "Content-Type": contentType },
  });
}
