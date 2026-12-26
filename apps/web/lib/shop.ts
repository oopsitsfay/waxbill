import "server-only";
import { VAULT, VAULT_LEDGER } from "./config";
import { fromHex } from "./document";

// Whose invoices a page works on: the signed-in merchant's, or the open shop at /merchant.
export interface Shop {
  vault: string;
  since: number; // the ledger its vault was made in
  home: string;
  base: string; // comes before /invoices, /payouts and /assistant
  seed: () => Uint8Array; // its invoice key
  // Only in the open shop: whose invoices this visitor may see. Everyone sees the examples.
  visitors: string[] | null;
}

function mySeed() {
  const seed = process.env.INVOICE_KEY_SEED?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(seed)) throw new Error("INVOICE_KEY_SEED is not set correctly");
  return fromHex(seed);
}

export const MINE: Shop = { vault: VAULT, since: VAULT_LEDGER, home: "/dashboard", base: "", seed: mySeed, visitors: null };
