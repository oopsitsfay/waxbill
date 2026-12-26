"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recordCancelledAction } from "@/app/actions";
import { submitCall, type Ready } from "@/lib/call";
import { approveWithPasskey, loadKit, readPasskey, type Passkey } from "@/lib/passkey";
import { prepareCancel, readOwner } from "@/lib/payout";
import { loadAlbedo, type Wallet } from "@/lib/wallet";
import OwnerKey, { checkOwner } from "./OwnerKey";

export default function CancelInvoice({ id, received }: { id: string; received: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState("");
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [passkey, setPasskey] = useState<Passkey | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function run(label: string, step: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await step();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. The invoice is still open.");
    }
    setBusy("");
  }

  // Everything slow happens here, because phones only show the passkey prompt straight after a tap.
  const start = () =>
    run("Reading the vault", async () => {
      setOpen(true);
      setReady(null);
      const found = await readOwner().catch(() => { throw new Error("Couldn't read the vault from Stellar. Try again."); });
      setOwner(found);
      if (found.startsWith("C")) {
        const [key] = await Promise.all([readPasskey(found), loadKit()]);
        setPasskey(key);
        setReady(await prepareCancel(found, id));
      } else {
        await loadAlbedo().catch(() => { /* tried again on tap */ });
        if (wallet) setReady(await prepareCancel(found, id));
      }
    });

  const connect = (how: () => Promise<Wallet>) =>
    run("Waiting for the owner's key", async () => {
      setWallet(checkOwner(await how(), owner));
      setReady(await prepareCancel(owner, id));
    });

  const cancel = () =>
    run(passkey ? "Waiting for your passkey" : `Approve it in ${wallet!.name}`, async () => {
      const sending = () => setBusy("Cancelling the invoice");
      if (passkey) {
        await approveWithPasskey(ready!.xdr, ready!.ledger, passkey, sending, { name: "cancellation", nothing: "The invoice is still open." });
      } else {
        const signed = await wallet!.sign(ready!.xdr);
        sending();
        await submitCall(signed);
      }
      if (!(await recordCancelledAction(id))) throw new Error("It's cancelled on Stellar, but this page hasn't caught up. Reload it in a moment.");
      router.refresh();
    });

  if (!open) return <button type="button" className="quiet" onClick={start}>Cancel this invoice</button>;
  return (
    <section className="pay" aria-label="Cancel this invoice">
      {owner && !passkey && !wallet ? (
        <OwnerKey owner={owner} why="Only the vault's owner can cancel an invoice." busy={!!busy} connect={connect} />
      ) : (
        <>
          <h2>Cancel this invoice?</h2>
          <p>The vault will refuse payments for it, and the pay page will say it&apos;s cancelled. You can&apos;t undo this.</p>
          {received && <p>The {received} XLM already paid stays in your vault. To give it back, use Pay out.</p>}
        </>
      )}
      <div className="choices">
        {ready && <button type="button" disabled={!!busy} onClick={cancel}>Yes, cancel it</button>}
        {!ready && !busy && error && <button type="button" onClick={start}>Try again</button>}
        <button type="button" className="quiet" disabled={!!busy} onClick={() => { setOpen(false); setError(""); }}>Keep it</button>
      </div>
      {busy && <p role="status">{busy}…</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
