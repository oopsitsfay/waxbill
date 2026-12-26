import InvoiceView from "@/components/InvoiceView";
import { requireMerchant } from "@/lib/session";
import { MINE } from "@/lib/shop";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireMerchant();
  return <InvoiceView id={(await params).id} shop={MINE} />;
}
