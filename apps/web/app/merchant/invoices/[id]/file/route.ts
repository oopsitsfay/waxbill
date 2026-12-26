import { demoShop } from "@/lib/demo";
import { invoiceFile } from "@/lib/file";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return invoiceFile((await params).id, await demoShop());
}
