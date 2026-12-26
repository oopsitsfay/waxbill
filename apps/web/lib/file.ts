import "server-only";
import { getInvoice, toDocument } from "./invoices";
import type { Shop } from "./shop";

export async function invoiceFile(id: string, shop: Shop): Promise<Response> {
  const invoice = await getInvoice(id, shop);
  if (!invoice) return new Response("Not found", { status: 404 });
  return new Response(JSON.stringify(toDocument(invoice), null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="invoice-${invoice.id}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
