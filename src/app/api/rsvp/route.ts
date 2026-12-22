import { accept } from "@/lib/responses";
import { invitation } from "@/config/demo";
export async function POST(req: Request) {
  return accept(req, invitation);
}
