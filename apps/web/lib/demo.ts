import "server-only";
import { randomBytes } from "node:crypto";
import { Address, Keypair, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, type xdr } from "@stellar/stellar-sdk";
import { cookies } from "next/headers";
import deployment from "../../../deployments/demo.json";
import { prepareCall } from "./call";
import { PASSPHRASE, XLM } from "./config";
import { db } from "./db";
import { formatAmount } from "./format";
import { getInvoice, noteIfCancelled } from "./invoices";
import { checkRequest, explain, readVault } from "./payout";
import { relay } from "./relayer";
import type { Shop } from "./shop";
import { server } from "./verify";

// The open shop: anyone may use it without a password. It has its own vault, its own keys and
// only test money. It never touches the signed-in merchant's vault, key or invoices.
export const DEMO_VAULT = deployment.vault;
export const EXAMPLE = "example"; // marks the invoices everyone sees
export const PAYOUT_MAX = 10n * 10_000_000n;

const COOKIE = "visitor";
const LIFETIME = 30 * 24 * 60 * 60; // seconds
export const isDemoReady = () => !!process.env.DEMO_INVOICE_KEY_SEED && !!process.env.DEMO_OWNER_SECRET;

async function readVisitor(): Promise<string | null> {
  const id = (await cookies()).get(COOKIE)?.value ?? "";
  return /^[\w-]{24}$/.test(id) ? id : null;
}

const shopFor = (visitor: string | null): Shop => ({
  vault: DEMO_VAULT, since: deployment.deployLedger, home: "/merchant", base: "/merchant", seedName: "DEMO_INVOICE_KEY_SEED",
  visitors: visitor ? [EXAMPLE, visitor] : [EXAMPLE],
});

export const demoShop = async (): Promise<Shop> => shopFor(await readVisitor());

// For actions, which may set a cookie. Pages may not.
export async function enterDemo(): Promise<{ shop: Shop; visitor: string }> {
  if (!isDemoReady()) throw new Error("The demo isn't switched on");
  let visitor = await readVisitor();
  if (!visitor) {
    visitor = randomBytes(18).toString("base64url");
    (await cookies()).set(COOKIE, visitor, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: LIFETIME, path: "/",
    });
  }
  return { shop: shopFor(visitor), visitor };
}

// How often a day: one visitor, and everyone together. Clearing cookies gets around the first only.
const LIMITS = { invoice: [20, 500], cancel: [10, 200], payout: [3, 30], ask: [10, 100] } as const;

export async function useUp(kind: keyof typeof LIMITS, visitor: string) {
  const [each, all] = LIMITS[kind];
  await db().query("DELETE FROM demo_use WHERE at < now() - interval '1 day'");
  const { rowCount } = await db().query(
    `INSERT INTO demo_use (kind, visitor) SELECT $1, $2
     WHERE (SELECT count(*) FROM demo_use WHERE kind = $1) < $4 AND (SELECT count(*) FROM demo_use WHERE kind = $1 AND visitor = $2) < $3`,
    [kind, visitor, each, all],
  );
  if (!rowCount) throw new Error("The demo has reached today's limit for this. Try again tomorrow.");
}

// Old visitors' invoices go, so the table can't grow forever. The examples stay.
export const tidyDemo = () =>
  db().query("DELETE FROM invoices WHERE vault = $1 AND visitor <> $2 AND created_at < now() - interval '30 days'", [DEMO_VAULT, EXAMPLE]);

// In a real shop the owner approves with a passkey. This shop approves for whoever is trying it,
// so its owner's key is on the server. Never do this with a vault that matters.
async function approve(name: "void_invoice" | "payout_small", args: xdr.ScVal[], problem: (error: string) => string): Promise<string> {
  // A contract as the source makes the network ask for the owner's own signature.
  const ready = await prepareCall(DEMO_VAULT, DEMO_VAULT, name, args, problem);
  const [operation] = TransactionBuilder.fromXDR(ready.xdr, PASSPHRASE).operations;
  if (operation.type !== "invokeHostFunction" || operation.auth?.length !== 1) throw new Error("Unexpected call. Nothing was sent.");
  const owner = Keypair.fromSecret(process.env.DEMO_OWNER_SECRET!.trim());
  const auth = await authorizeEntry(operation.auth[0], owner, ready.ledger + 60, PASSPHRASE);
  const { hash, error } = await relay(operation.func.toXDR("base64"), [auth.toXDR("base64")]);
  if (!hash) throw new Error(error ?? "The fee service refused this. Nothing was sent.");
  const { status } = await server.pollTransaction(hash, { attempts: 30 });
  if (status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error("Stellar hasn't confirmed this. Reload the page before you try again.");
  return hash;
}

export async function cancelDemoInvoice(shop: Shop, visitor: string, id: string) {
  const invoice = await getInvoice(id, shop);
  if (invoice?.visitor !== visitor) throw new Error("You can only cancel an invoice you made");
  await useUp("cancel", visitor);
  await approve("void_invoice", [nativeToScVal(BigInt(id), { type: "u64" })], () => "The network refused to cancel this.");
  for (let i = 0; i < 6 && !(await noteIfCancelled(id, shop).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 1_000));
}

export async function payOutFromDemo(visitor: string, to: string, amount: bigint): Promise<string> {
  if (amount > PAYOUT_MAX) throw new Error(`In the demo, one payout can be up to ${formatAmount(PAYOUT_MAX)} XLM.`);
  await checkRequest(await readVault(DEMO_VAULT), to, amount, DEMO_VAULT);
  await useUp("payout", visitor);
  return approve("payout_small", [
    new Address(XLM).toScVal(), new Address(to).toScVal(), nativeToScVal(amount, { type: "i128" }),
  ], explain);
}
