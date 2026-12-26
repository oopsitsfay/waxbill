import "server-only";
import { after } from "next/server";
import { rpc } from "@stellar/stellar-sdk";
import { syncPayments } from "@/indexer/sync";
import { RPC_URL, XLM } from "./config";
import { db } from "./db";
import type { Shop } from "./shop";

export interface PaymentRow { event_id: string; invoice_id: string | null; payer: string; amount: string; tx_hash: string; paid_at: Date }

const server = new rpc.Server(RPC_URL);

// Never throws. SyncNotice warns when this hasn't worked for a while.
export async function refreshPayments(shop: Shop) {
  try {
    await syncPayments(db(), server, { vault: shop.vault, token: XLM, since: shop.since });
  } catch (error) {
    console.error(error);
  }
}

// For pages: waits a moment for new payments, then lets a slow check finish on its own.
export async function refreshBriefly(shop: Shop) {
  const work = refreshPayments(shop);
  after(() => work);
  await Promise.race([work, new Promise((resolve) => setTimeout(resolve, 3_000))]);
}

export const getSyncState = async (shop: Shop) =>
  (await db().query<{ synced_at: Date | null; gap_since: Date | null; behind: boolean }>(
    "SELECT synced_at, gap_since, synced_at IS NULL OR synced_at < now() - interval '1 minute' AS behind FROM sync_state WHERE vault = $1", [shop.vault],
  )).rows[0];

export const listPayments = async (invoiceId: string, shop: Shop) =>
  (await db().query<PaymentRow>(
    "SELECT * FROM payments WHERE vault = $1 AND invoice_id = $2 ORDER BY event_id", [shop.vault, invoiceId],
  )).rows;

// Money that arrived without naming one of our invoices.
export const listUnmatched = async (shop: Shop) =>
  (await db().query<PaymentRow>(
    `SELECT p.* FROM payments p LEFT JOIN invoices i ON i.vault = p.vault AND i.id = p.invoice_id
     WHERE p.vault = $1 AND i.id IS NULL AND NOT p.reviewed ORDER BY p.event_id DESC LIMIT 100`, [shop.vault],
  )).rows;

export const markReviewed = (eventIds: string[], shop: Shop) =>
  db().query("UPDATE payments SET reviewed = true WHERE vault = $1 AND event_id = ANY($2)", [shop.vault, eventIds]);
