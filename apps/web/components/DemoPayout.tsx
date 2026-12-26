"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { payOutDemoAction } from "@/app/merchant/actions";
import { explorer } from "@/lib/config";
import { createTestWallet } from "@/lib/wallet";

export default function DemoPayout({ max }: { max: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("5");
  const [sent, setSent] = useState<{ hash: string; amount: string } | null>(null);
  const [error, setError] = useState("");

  const makeAddress = () => start(async () => {
    setError("");
    try { setTo((await createTestWallet()).address); } catch (e) { setError((e as Error).message); }
  });
  const send = () => start(async () => {
    setError("");
    setSent(null);
    const result = await payOutDemoAction(to, amount).catch(() => ({ error: "No answer. Reload the page before you try again.", hash: undefined }));
    if (result.hash) { setSent({ hash: result.hash, amount }); router.refresh(); }
    setError(result.error);
  });

  return (
    <section className="pay">
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <h2>New payout</h2>
        <label>
          Send to
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="G…" autoComplete="off" spellCheck={false} required />
        </label>
        <p><button type="button" className="quiet" disabled={busy} onClick={makeAddress}>Make a test address for me</button></p>
        <label>
          Amount in XLM, up to {max}
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </label>
        <button disabled={busy}>Send</button>
      </form>
      {busy && !sent && <p role="status">Working on Stellar…</p>}
      {sent && (
        <p role="status">
          Sent {sent.amount} XLM. <a href={explorer("tx", sent.hash)} target="_blank" rel="noreferrer">See it on Stellar</a>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
