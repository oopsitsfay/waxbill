"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelDemoInvoiceAction } from "@/app/merchant/actions";

export default function DemoCancel({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");

  const cancel = () => start(async () => {
    const result = await cancelDemoInvoiceAction(id).catch(() => ({ error: "No answer. Reload the page before you try again." }));
    setError(result.error);
    router.refresh();
  });

  if (!open) return <button type="button" className="quiet" onClick={() => setOpen(true)}>Cancel this invoice</button>;
  return (
    <section className="pay" aria-label="Cancel this invoice">
      <h2>Cancel this invoice?</h2>
      <p>The vault will refuse payments for it, and the pay page will say it&apos;s cancelled. You can&apos;t undo this.</p>
      <p>In a real shop, the owner approves this with a fingerprint or face. Here the shop approves it for you.</p>
      <div className="choices">
        <button type="button" disabled={busy} onClick={cancel}>Yes, cancel it</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => setOpen(false)}>Keep it</button>
      </div>
      {busy && <p role="status">Cancelling the invoice…</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
