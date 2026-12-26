// Creates the tables and the merchant row. Safe to run again.
// Checks that INVOICE_KEY_SEED is the key the vault onchain expects.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { Keypair, Networks, contract } from "@stellar/stellar-sdk";
import { fingerprint, hashDetails, invoiceAddress, keysFromSeed } from "@invoice-vault/signing";
import { demoKey } from "../lib/demo-key.mjs";

const required = (name) => process.env[name] || (() => { throw new Error(`Set ${name}`); })();
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const deployment = JSON.parse(read("../../../deployments/testnet.json"));
const vault = process.env.NEXT_PUBLIC_VAULT || deployment.vault;
const seed = required("INVOICE_KEY_SEED").trim();
if (!/^[0-9a-f]{64}$/i.test(seed)) throw new Error("INVOICE_KEY_SEED is not 32 bytes of hex");
const publicKey = Buffer.from(keysFromSeed(Uint8Array.from(Buffer.from(seed, "hex"))).publicKey);

const client = await contract.Client.from({
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: Networks.TESTNET,
  contractId: vault,
});
const onchain = Buffer.from((await client.invoice_key()).result);
if (!onchain.equals(publicKey)) throw new Error("INVOICE_KEY_SEED doesn't match the vault's invoice key");

const demo = JSON.parse(read("../../../deployments/demo.json"));
if (process.env.DEMO_SHOP === "on") {
  const reader = await contract.Client.from({ rpcUrl: "https://soroban-testnet.stellar.org", networkPassphrase: Networks.TESTNET, contractId: demo.vault });
  const key = Buffer.from(keysFromSeed(demoKey("invoice")).publicKey);
  const owner = Keypair.fromRawEd25519Seed(Buffer.from(demoKey("owner"))).publicKey();
  if (!Buffer.from((await reader.invoice_key()).result).equals(key) || owner !== demo.owner) {
    throw new Error("The vault in deployments/demo.json wasn't made with this SESSION_SECRET. Run scripts/make-demo.mjs, or remove DEMO_SHOP");
  }
  demo.key = key.toString("hex");
}

const db = new pg.Client({ connectionString: required("DATABASE_URL") });
await db.connect();
await db.query(read("schema.sql"));
const saveMerchant = (...values) => db.query(
  `INSERT INTO merchants (vault, name, website, invoice_public_key) VALUES ($1, $2, $3, $4)
   ON CONFLICT (vault) DO UPDATE SET name = $2, website = $3, invoice_public_key = $4`, values,
);
await saveMerchant(vault, required("MERCHANT_NAME"), required("MERCHANT_WEBSITE"), publicKey.toString("hex"));

// The open shop and the example invoices every visitor sees. Two of them were really paid.
if (demo.key) {
  const examples = JSON.parse(read("examples.json"));
  const { name, website } = JSON.parse(examples[0].details).merchant;
  await saveMerchant(demo.vault, name, website, demo.key);
  for (const [i, e] of examples.entries()) {
    const fromHex = (text) => Uint8Array.from(Buffer.from(text, "hex"));
    await db.query(
      `INSERT INTO invoices (id, vault, link_token, address, token, amount, expires_at, customer, details, salt, details_hash, signature, visitor, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'example', timestamptz '2026-12-27' - make_interval(hours => $13)) ON CONFLICT DO NOTHING`,
      [e.id, e.vault, randomBytes(18).toString("base64url"), invoiceAddress(e.vault, BigInt(e.id)), e.token, e.amount, e.expiresAt,
        JSON.parse(e.details).customer, e.details, e.salt, Buffer.from(hashDetails(e.details, fromHex(e.salt))).toString("hex"), e.signature, i],
    );
  }
}
await db.end();
console.log(`Ready. Publish these on ${process.env.MERCHANT_WEBSITE}:`);
console.log(`  Vault ${vault}\n  Key   ${fingerprint(publicKey)}`);
