import Link from "next/link";
import { notFound } from "next/navigation";
import PayInvoice from "@/components/PayInvoice";
import { demoShop } from "@/lib/demo";
import { getInvoiceByLink, toDocument } from "@/lib/invoices";
import { payUrl, qrSvg } from "@/lib/link";

export const metadata = { title: "Pay an invoice" };

// Public. It only hands over the signed invoice: the browser does the checking.
export default async function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const invoice = await getInvoiceByLink((await params).token);
  if (!invoice) notFound();
  const made = invoice.visitor !== null && (await demoShop()).visitors!.includes(invoice.visitor);
  const url = await payUrl(invoice.link_token);
  return (
    <>
      {made && <p className="return"><Link href={`/merchant/invoices/${invoice.id}`}>Back to the merchant&apos;s side</Link></p>}
      <PayInvoice document={toDocument(invoice)} cancelled={invoice.void} sample={invoice.link_token === process.env.DEMO_PAY_TOKEN} />
      <details className="phone">
        <summary>Pay on your phone instead</summary>
        <div className="qr" role="img" aria-label="QR code for this page" dangerouslySetInnerHTML={{ __html: await qrSvg(url) }} />
      </details>
    </>
  );
}
