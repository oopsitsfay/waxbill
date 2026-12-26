"use client";

import { shorten } from "@/lib/format";
import { connectAlbedo, connectVarial, openOwnerKey, type Wallet } from "@/lib/wallet";

// For a vault whose owner is an ordinary key, not a passkey.
export default function OwnerKey({ owner, why, busy, connect }: {
  owner: string; why: string; busy: boolean; connect: (how: () => Promise<Wallet>) => void;
}) {
  return (
    <>
      <h2>Open the owner&apos;s key</h2>
      <p>{why} Owner: {shorten(owner)}</p>
      <label>
        Owner key file
        <input type="file" disabled={busy} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) connect(async () => openOwnerKey(await file.text()));
        }} />
      </label>
      <p>The key stays in this tab. It isn&apos;t sent to us, and it&apos;s gone when you close the page.</p>
      <p>Or use a wallet that holds the owner&apos;s key:</p>
      <div className="choices">
        <button type="button" className="quiet" disabled={busy} onClick={() => connect(connectAlbedo)}>Albedo<small>Works on phones</small></button>
        <button type="button" className="quiet" disabled={busy} onClick={() => connect(connectVarial)}>Varial<small>Was Freighter</small></button>
      </div>
    </>
  );
}

export function checkOwner(wallet: Wallet, owner: string): Wallet {
  if (wallet.address !== owner) throw new Error(`That's ${shorten(wallet.address)}. This vault's owner is ${shorten(owner)}.`);
  return wallet;
}
