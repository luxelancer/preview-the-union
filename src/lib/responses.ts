import type { Invitation } from "@/config/types";
import { choices } from "./celebrations";

// `offered` are the English titles of the celebrations a guest chooses from.
export function validReply(
  data: unknown,
  limit: number,
  offered: string[] = [],
) {
  if (!data || typeof data !== "object") return null;
  const {
    name,
    choice,
    count,
    message,
    requestId,
    celebrations = [],
  } = data as Record<string, unknown>;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 100 ||
    typeof message !== "string" ||
    message.length > 500
  )
    return null;
  if (typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId))
    return null;
  if (
    typeof choice !== "boolean" ||
    typeof count !== "number" ||
    !Number.isInteger(count)
  )
    return null;
  if (choice ? count < 1 || count > limit : count !== 0) return null;
  if (
    !Array.isArray(celebrations) ||
    new Set(celebrations).size !== celebrations.length ||
    !celebrations.every((title) => offered.includes(title)) ||
    // A guest who is coming comes to at least one of them.
    !!celebrations.length !== (choice && offered.length > 0)
  )
    return null;
  return {
    name: name.trim(),
    attending: choice,
    guests: count,
    celebrations: celebrations as string[],
    message: message.trim(),
    requestId,
  };
}
const status = (code: number) =>
  new Response(null, {
    status: code,
    headers: { "Cache-Control": "no-store" },
  });
export async function accept(req: Request, i: Invitation) {
  const endpoint = process.env.REPLY_ENDPOINT,
    key = process.env.REPLY_SECRET;
  if (i.mode !== "production" || !i.show.reply || !i.reply) return status(404);
  if (!endpoint?.startsWith("https://") || !key || !process.env.SITE_URL)
    return status(503);
  if (req.headers.get("origin") !== new URL(process.env.SITE_URL).origin)
    return status(403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return status(415);
  const size = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1 || size > 8192)
    return status(413);
  const reply = validReply(
    await req.json().catch(() => null),
    i.reply.limit,
    choices(i).map((e) => e.title.en),
  );
  if (!reply) return status(400);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
        "Idempotency-Key": i.id + "-" + reply.requestId,
      },
      body: JSON.stringify({ invitationId: i.id, ...reply }),
    });
    if (response.status === 429) return status(429);
    if (!response.ok) return status(502);
    const receipt = await response.json();
    return status(
      receipt?.persisted === true && receipt?.requestId === reply.requestId
        ? 204
        : 502,
    );
  } catch {
    return status(503);
  }
}
