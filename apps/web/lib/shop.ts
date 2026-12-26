import "server-only";
import { VAULT, VAULT_LEDGER } from "./config";

// Whose invoices a page works on: the signed-in merchant's, or the open shop at /merchant.
export interface Shop {
  vault: string;
  since: number; // the ledger its vault was made in
  home: string;
  base: string; // comes before /invoices, /payouts and /assistant
  seedName: string; // the setting that holds its invoice key
  // Only in the open shop: whose invoices this visitor may see. Everyone sees the examples.
  visitors: string[] | null;
}

export const MINE: Shop = { vault: VAULT, since: VAULT_LEDGER, home: "/dashboard", base: "", seedName: "INVOICE_KEY_SEED", visitors: null };
