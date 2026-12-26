import Link from "next/link";
import { notFound } from "next/navigation";
import DemoPayout from "@/components/DemoPayout";
import { isDemoReady, DEMO_VAULT, PAYOUT_MAX } from "@/lib/demo";
import { formatAmount } from "@/lib/format";
import { readVault } from "@/lib/payout";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // a payout waits for Stellar
export const metadata = { title: "Pay out" };

export default async function MerchantPayoutsPage() {
  if (!isDemoReady()) notFound();
  const vault = await readVault(DEMO_VAULT).catch(() => null);
  return (
    <div className="narrow">
      <p><Link href="/merchant" className="back">Dashboard</Link></p>
      <h1>Pay out</h1>
      {vault ? (
        <dl className="totals">
          <div><dt>In the vault</dt><dd>{formatAmount(vault.balance)} XLM</dd></div>
          <div><dt>Small payouts left today</dt><dd>{formatAmount(vault.smallLeft)} XLM</dd></div>
        </dl>
      ) : <p className="caution">Couldn&apos;t read the vault from Stellar. Reload the page to try again.</p>}
      <DemoPayout max={formatAmount(PAYOUT_MAX)} />
      <p className="due">
        In a real shop, the owner approves every payout with a fingerprint or face, and a large one also needs a second,
        post-quantum key. Here the shop approves small ones for you, and large ones are off.
      </p>
    </div>
  );
}
