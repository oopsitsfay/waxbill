import InvoiceView from "@/components/InvoiceView";
import { demoShop } from "@/lib/demo";

export const maxDuration = 60; // cancelling waits for Stellar
export const metadata = { title: "Invoice" };

export default async function MerchantInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return <InvoiceView id={(await params).id} shop={await demoShop()} />;
}
