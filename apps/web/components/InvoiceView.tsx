import Link from "next/link";
import { notFound } from "next/navigation";
import { explorer } from "@/lib/config";
import { parseDetails } from "@/lib/document";
import { formatAmount, formatDate, shorten } from "@/lib/format";
import { getInvoice, noteIfCancelled } from "@/lib/invoices";
import { payUrl, qrSvg } from "@/lib/link";
import { listPayments, refreshBriefly } from "@/lib/payments";
import type { Shop } from "@/lib/shop";
import { STATUS_TEXT, statusOf } from "@/lib/status";
import CancelInvoice from "./CancelInvoice";
import CopyLink from "./CopyLink";
import DemoCancel from "./DemoCancel";
import KeepFresh from "./KeepFresh";
import SyncNotice from "./SyncNotice";

// Call requireMerchant() before showing the signed-in merchant's shop.
export default async function InvoiceView({ id, shop }: { id: string; shop: Shop }) {
  await refreshBriefly(shop);
  const invoice = await getInvoice(id, shop);
  if (!invoice) notFound();
  const details = parseDetails(invoice.details);
  const url = await payUrl(invoice.link_token);
  const payments = await listPayments(invoice.id, shop);
  const [amount, received] = [BigInt(invoice.amount), BigInt(invoice.received)];
  // Catches an invoice that was cancelled while the page that did it was closed.
  const cancelled = invoice.void || (received < amount && await noteIfCancelled(invoice.id, shop).catch(() => false));
  const status = statusOf(amount, received, cancelled);
  const example = invoice.visitor === "example";
  const open = !example && received < amount && !cancelled && BigInt(invoice.expires_at) * 1000n > BigInt(Date.now());
  const sharing = !cancelled && !example && (!shop.visitors || received < amount);
  const about = example ? "This is an example, and it's the same for everyone. Create your own invoice to try paying it or cancelling it."
    : cancelled ? "This invoice is cancelled. Anyone who opens the link is told not to pay."
    : shop.visitors && received >= amount ? "This invoice is paid in full. You can see the payment on Stellar."
    : shop.visitors ? "Open the pay page to be the customer. The free test wallet there pays it, and it turns to paid here."
    : "Your customer scans this or opens the link. Anyone with the link can read the invoice.";
  return (
    <>
      <p><Link className="back" href={shop.home}>All invoices</Link></p>
      <div className="bar"><h1>{invoice.customer}</h1><p className="big">{formatAmount(BigInt(invoice.amount))} XLM</p></div>
      <div className="columns">
        <section className="panel share">
          {sharing && <div className="qr" role="img" aria-label="QR code for the pay page" dangerouslySetInnerHTML={{ __html: await qrSvg(url) }} />}
          <p>{about}</p>
          <div className="choices">
            {!example && <a className={shop.visitors && sharing ? "button" : "button quiet"} href={url}>Open pay page</a>}
            {sharing && <CopyLink url={url} />}
            <a className="button quiet" href={`${shop.base}/invoices/${invoice.id}/file`}>Download signed file</a>
          </div>
        </section>
        <section>
          <KeepFresh />
          <h2>Payments</h2>
          <SyncNotice shop={shop} />
          <p className={`status ${status}`} role="status">
            {STATUS_TEXT[status]}
            {status === "part-paid" && `, ${formatAmount(amount - received)} XLM left`}
            {status === "cancelled" && received > 0n && `, ${formatAmount(received)} XLM received`}
            {status === "overpaid" && ` by ${formatAmount(received - amount)} XLM`}
          </p>
          {payments.length > 0 && (
            <ul className="payments">
              {payments.map((p) => (
                <li key={p.event_id}>
                  <span>{formatAmount(BigInt(p.amount))} XLM from {shorten(p.payer)}</span>
                  <a href={explorer("tx", p.tx_hash)} target="_blank" rel="noreferrer">See it on Stellar</a>
                  <span className="due">{formatDate(BigInt(Math.floor(p.paid_at.getTime() / 1000)))}</span>
                </li>
              ))}
            </ul>
          )}
          <h2>Details</h2>
          <table>
            <tbody>
              {details.lines.map((line, i) => (
                <tr key={i}><td>{line.description}</td><td>{formatAmount(BigInt(line.amount))}</td></tr>
              ))}
            </tbody>
          </table>
          {details.note && <p className="note">{details.note}</p>}
          <dl className="proof">
            <dt>Pay by</dt><dd>{formatDate(BigInt(invoice.expires_at))}</dd>
            <dt>Invoice ID</dt><dd>{invoice.id}</dd>
            <dt>Invoice address</dt><dd>{invoice.address}</dd>
          </dl>
          {open && (shop.visitors ? <DemoCancel id={invoice.id} /> : <CancelInvoice id={invoice.id} received={received > 0n ? formatAmount(received) : ""} />)}
        </section>
      </div>
    </>
  );
}
