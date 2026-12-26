import Link from "next/link";
import { markReviewedAction, signOutAction } from "@/app/actions";
import { fingerprint } from "@invoice-vault/signing";
import { explorer } from "@/lib/config";
import { fromHex } from "@/lib/document";
import { formatAmount, formatDate, shorten } from "@/lib/format";
import { getMerchant, listInvoices } from "@/lib/invoices";
import { listUnmatched, refreshBriefly } from "@/lib/payments";
import type { Shop } from "@/lib/shop";
import { STATUS_TEXT, statusOf } from "@/lib/status";
import KeepFresh from "./KeepFresh";
import NewInvoice from "./NewInvoice";
import SyncNotice from "./SyncNotice";

// Call requireMerchant() before showing the signed-in merchant's shop.
export default async function Dashboard({ shop }: { shop: Shop }) {
  const demo = shop.visitors !== null;
  await refreshBriefly(shop);
  const [merchant, invoices, unmatched] = await Promise.all([getMerchant(shop), listInvoices(shop), demo ? [] : listUnmatched(shop)]);
  const now = BigInt(Math.floor(Date.now() / 1000));
  return (
    <>
      <div className="bar">
        <h1>{merchant.name}</h1>
        <div className="choices">
          <Link href={`${shop.base}/payouts`} className="button">Pay out</Link>
          <Link href={`${shop.base}/assistant`} className="button quiet">Assistant</Link>
          {!demo && <form action={signOutAction}><button className="quiet">Sign out</button></form>}
        </div>
      </div>
      {demo && (
        <p className="caution">
          You&apos;re the merchant here. It&apos;s a pretend shop with test money, so try anything: create an invoice, pay it,
          cancel it, take money out. Only you see the invoices you make, in this browser. Don&apos;t use real names.
        </p>
      )}
      <div className="columns">
        <NewInvoice demo={demo} />
        <section>
          <KeepFresh />
          <h2>Invoices</h2>
          <SyncNotice shop={shop} />
          {invoices.length === 0 ? <p>No invoices yet. Create one and it will show here.</p> : (
            <ul className="invoices">
              {invoices.map((invoice) => {
                const [amount, received, expires] = [invoice.amount, invoice.received, invoice.expires_at].map(BigInt);
                const status = statusOf(amount, received, invoice.void);
                const late = status !== "cancelled" && received < amount && expires < now;
                return (
                  <li key={invoice.id}>
                    <Link href={`${shop.base}/invoices/${invoice.id}`}>
                      <span className="name">{invoice.customer}{invoice.visitor === "example" && " (example)"}</span>
                      <span className="amount">{formatAmount(amount)} XLM</span>
                      <span className="due">{late ? "Expired" : "Pay by"} {formatDate(expires)}</span>
                      <span className={`status ${status}`}>
                        {STATUS_TEXT[status]}
                        {(status === "part-paid" || status === "overpaid" || (status === "cancelled" && received > 0n)) && `, ${formatAmount(received)} XLM received`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {unmatched.length > 0 && (
            <form action={markReviewedAction} className="unmatched">
              <h2>Payments that need a look</h2>
              <p>This money reached your vault, but it doesn&apos;t match any invoice here.</p>
              <ul className="payments">
                {unmatched.map((p) => (
                  <li key={p.event_id}>
                    <input type="hidden" name="event" value={p.event_id} />
                    <span>{formatAmount(BigInt(p.amount))} XLM from {shorten(p.payer)}</span>
                    <a href={explorer("tx", p.tx_hash)} target="_blank" rel="noreferrer">See it on Stellar</a>
                    <span className="due">{p.invoice_id ? `Invoice ID ${p.invoice_id}` : "No invoice ID"}</span>
                  </li>
                ))}
              </ul>
              <button className="quiet">I&apos;ve checked these</button>
            </form>
          )}
          <h2>Your vault</h2>
          <p>
            {demo ? "A real merchant publishes both of these on its own website" : `Publish both of these on ${merchant.website}`}, so
            customers can check that an invoice is yours.
          </p>
          <dl className="proof">
            <dt>Vault</dt><dd>{merchant.vault}</dd>
            <dt>Key fingerprint</dt><dd>{fingerprint(fromHex(merchant.invoice_public_key))}</dd>
          </dl>
        </section>
      </div>
    </>
  );
}
