import { answer } from "@/agent/answer";
import { requireMerchant } from "@/lib/session";
import { MINE } from "@/lib/shop";

export const maxDuration = 300;

export async function POST(request: Request) {
  await requireMerchant();
  return answer(request, MINE);
}
