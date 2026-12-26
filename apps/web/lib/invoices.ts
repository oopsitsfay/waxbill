import "server-only";
import { randomBytes } from "node:crypto";
import {
  buildMessage, checkInvoice, invoiceAddress, keysFromSeed, networkId, newInvoiceId, newSalt, signInvoice,
} from "@invoice-vault/signing";
import { PASSPHRASE, XLM } from "./config";
import { db } from "./db";
import { fromHex, toFields, toHex, type Details, type InvoiceDocument } from "./document";
import { MINE, type Shop } from "./shop";
import { isVoid } from "./verify";

export interface Merchant { vault: string; name: string; website: string; invoice_public_key: string }

export interface InvoiceRow {
  id: string; vault: string; link_token: string; address: string; token: string; amount: string;
  expires_at: string; customer: string; details: string; salt: string; signature: string; void: boolean;
  created_at: Date; received: string;
  visitor: string | null; // in the open shop, who made it
}

// "received" adds up what the indexer saw arrive for each invoice.
const SELECT = `SELECT i.*, (SELECT coalesce(sum(p.amount::numeric), 0)::text FROM payments p
  WHERE p.vault = i.vault AND p.invoice_id = i.id) AS received FROM invoices i`;

export async function getMerchant(shop = MINE): Promise<Merchant> {
  const { rows } = await db().query<Merchant>("SELECT * FROM merchants WHERE vault = $1", [shop.vault]);
  if (!rows[0]) throw new Error("No merchant yet. Run npm run db:setup");
  return rows[0];
}

// A shop's visitors only see their own invoices and the examples.
const SEEN = "($2::text[] IS NULL OR i.visitor = ANY($2))";

export const listInvoices = async (shop: Shop) =>
  (await db().query<InvoiceRow>(`${SELECT} WHERE i.vault = $1 AND ${SEEN} ORDER BY i.created_at DESC LIMIT 200`, [shop.vault, shop.visitors])).rows;

export const getInvoice = async (id: string, shop: Shop) =>
  (await db().query<InvoiceRow>(`${SELECT} WHERE i.vault = $1 AND ${SEEN} AND i.id = $3`, [shop.vault, shop.visitors, id])).rows[0];

export const getInvoiceByLink = async (token: string) =>
  (await db().query<InvoiceRow>(`${SELECT} WHERE i.link_token = $1`, [token])).rows[0];

// Marks an invoice cancelled only if the vault on Stellar says so. Cancelling can't be undone.
export async function noteIfCancelled(id: string, shop: Shop): Promise<boolean> {
  if (!(await isVoid(shop.vault, BigInt(id)))) return false;
  await db().query("UPDATE invoices SET void = true WHERE vault = $1 AND id = $2", [shop.vault, id]);
  return true;
}

export const toDocument = (row: InvoiceRow): InvoiceDocument => ({
  version: 1, network: "testnet", vault: row.vault, id: row.id, token: row.token, amount: row.amount,
  expiresAt: row.expires_at, details: row.details, salt: row.salt, signature: row.signature,
});

export async function createInvoice(input: Omit<Details, "merchant"> & { expiresAt: bigint }, shop: Shop, visitor: string | null = null): Promise<string> {
  const merchant = await getMerchant(shop);
  const seed = process.env[shop.seedName]?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(seed)) throw new Error(`${shop.seedName} is not set correctly`);
  const keys = keysFromSeed(fromHex(seed));

  const id = newInvoiceId();
  const details: Details = {
    merchant: { name: merchant.name, website: merchant.website },
    customer: input.customer, lines: input.lines, note: input.note,
  };
  const unsigned = {
    version: 1 as const, network: "testnet" as const, vault: shop.vault, id: id.toString(), token: XLM,
    amount: input.lines.reduce((sum, line) => sum + BigInt(line.amount), 0n).toString(),
    expiresAt: input.expiresAt.toString(), details: JSON.stringify(details), salt: toHex(newSalt()), signature: "",
  };
  const fields = toFields(unsigned);
  const message = buildMessage(networkId(PASSPHRASE), shop.vault, fields);
  const signature = signInvoice(message, keys.secretKey);
  // Catches a seed that isn't the one this vault was set up with.
  if (!checkInvoice(signature, message, fromHex(merchant.invoice_public_key))) {
    throw new Error(`${shop.seedName} doesn't match this vault`);
  }

  await db().query(
    `INSERT INTO invoices (id, vault, link_token, address, token, amount, expires_at, customer, details, salt,
       details_hash, signature, visitor) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      unsigned.id, shop.vault, randomBytes(18).toString("base64url"), invoiceAddress(shop.vault, id), XLM, unsigned.amount,
      unsigned.expiresAt, input.customer, unsigned.details, unsigned.salt, toHex(fields.details_hash),
      Buffer.from(signature).toString("base64"), visitor,
    ],
  );
  return unsigned.id;
}
