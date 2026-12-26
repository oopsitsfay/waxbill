import { invoiceFile } from "@/lib/file";
import { requireMerchant } from "@/lib/session";
import { MINE } from "@/lib/shop";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireMerchant();
  return invoiceFile((await params).id, MINE);
}
