// Sets up a complete copy of Waxbill on this computer: npm run setup
// Makes new keys, a free testnet account and two vaults of your own on Stellar, then the database
// and apps/web/.env.local. Needs Postgres, from docker compose up -d or your own DATABASE_URL.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { Address, Keypair, Operation, nativeToScVal } from "@stellar/stellar-sdk";
import { path, send, server } from "./lib/testnet.mjs";

const file = (p) => fileURLToPath(path(p));
const settings = file("apps/web/.env.local");
if (existsSync(settings)) {
  console.log("Already set up. To start again, delete apps/web/.env.local and secrets/.");
  process.exit(0);
}

const databaseUrl = process.env.DATABASE_URL ?? "postgres://waxbill:waxbill@localhost:5433/waxbill";
const db = new pg.Client({ connectionString: databaseUrl });
try {
  await db.connect();
  await db.end();
} catch (error) {
  console.error(`Can't reach the database (${error.code ?? error.message}). Run "docker compose up -d" and wait a few seconds, or set DATABASE_URL.`);
  process.exit(1);
}

function run(script, env = {}) {
  const { status } = spawnSync(process.execPath, [file(script)], { stdio: "inherit", env: { ...process.env, ...env } });
  if (status !== 0) {
    console.error(`${script} didn't finish, so setup stopped. Run npm run setup to try again.`);
    process.exit(1);
  }
}

mkdirSync(file("secrets"), { recursive: true, mode: 0o700 });
if (!existsSync(file("secrets/payout.pub.hex"))) run("scripts/new-keys.mjs");

// This account pays for the vaults and owns the first one.
const account = Keypair.random();
writeFileSync(file("secrets/owner.secret"), account.secret(), { mode: 0o600 });
console.log("Getting free test money from Stellar's friendbot");
await server.fundAddress(account.publicKey());

const sessionSecret = randomBytes(32).toString("hex");
// Use the code that's already on testnet: the pay page knows it, and nobody needs Rust to try the app.
const { wasmSha256 } = JSON.parse(readFileSync(file("deployments/testnet.json"), "utf8"));
const shared = { OWNER_SECRET: account.secret(), WASM_HASH: wasmSha256, VAULT_OWNER: account.publicKey() };

console.log("\nYour vault");
const record = file("secrets/vault.json");
run("scripts/deploy-testnet.mjs", {
  ...shared, RECORD_FILE: record, INVOICE_KEY_FILE: file("secrets/invoice.pub.hex"), PAYOUT_KEY_FILE: file("secrets/payout.pub.hex"),
});
// Some test money, so there is something to pay out.
const { vault, token } = JSON.parse(readFileSync(record, "utf8"));
const filled = await send("Put 500 test XLM in it", account, (auth) => Operation.invokeContractFunction({
  contract: token, function: "transfer", auth,
  args: [new Address(account.publicKey()).toScVal(), new Address(vault).toScVal(), nativeToScVal(500_0000000n, { type: "i128" })],
}));

console.log("\nThe open shop, with four example invoices");
run("scripts/make-demo.mjs", { ...shared, SESSION_SECRET: sessionSecret });

const password = randomBytes(9).toString("base64url");
const env = {
  DATABASE_URL: databaseUrl, MERCHANT_NAME: "My shop", MERCHANT_WEBSITE: "example.com", DASHBOARD_PASSWORD: password,
  SESSION_SECRET: sessionSecret, INVOICE_KEY_SEED: readFileSync(file("secrets/invoice.seed.hex"), "utf8").trim(),
  DEMO_SHOP: "on", NEXT_PUBLIC_VAULT: vault, // Payments are read from just after that transfer, which isn't for any invoice.
  NEXT_PUBLIC_VAULT_LEDGER: String(filled.ledger + 1),
};
run("apps/web/db/setup.mjs", env);
writeFileSync(settings, Object.entries(env).map(([name, value]) => `${name}=${value}\n`).join(""), { mode: 0o600 });

console.log(`
Done. Start it with: npm run dev
  http://localhost:3000            the homepage
  http://localhost:3000/merchant   the open shop, no password
  http://localhost:3000/dashboard  your own shop. The password is DASHBOARD_PASSWORD in apps/web/.env.local`);
