// Makes the open shop: its vault, its example invoices, two real payments and some test XLM to pay out.
// Needs SESSION_SECRET (the site's own) and OWNER_SECRET, which pays. Writes deployments/demo.json
// and apps/web/db/examples.json. No key is printed or saved.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Address, Keypair, Networks, Operation, nativeToScVal } from "@stellar/stellar-sdk";
import {
  buildMessage, hashDetails, invoiceAddress, keysFromSeed, networkId, newInvoiceId, newSalt, signInvoice, toStruct,
} from "@invoice-vault/signing";
import { demoKey } from "../apps/web/lib/demo-key.mjs";
import { path, required, send, server } from "./lib/testnet.mjs";

const XLM = 10_000_000n;
const funder = Keypair.fromSecret(required("OWNER_SECRET"));
const owner = Keypair.fromRawEd25519Seed(Buffer.from(demoKey("owner"))).publicKey();
const keys = keysFromSeed(demoKey("invoice"));
// The owner's approval only counts once its account exists.
await server.getAccount(owner).catch(() => server.fundAddress(owner));

const folder = mkdtempSync(join(tmpdir(), "demo-")); // public keys only
const publicKey = (name) => {
  const file = join(folder, name);
  writeFileSync(file, Buffer.from(keysFromSeed(demoKey(name)).publicKey).toString("hex"));
  return file;
};
const { status } = spawnSync(process.execPath, [fileURLToPath(path("scripts/deploy-testnet.mjs"))], {
  stdio: "inherit",
  env: {
    ...process.env, VAULT_OWNER: owner, RECORD_FILE: fileURLToPath(path("deployments/demo.json")),
    INVOICE_KEY_FILE: publicKey("invoice"), PAYOUT_KEY_FILE: publicKey("payout"),
  },
});
rmSync(folder, { recursive: true });
if (status !== 0) throw new Error("The vault wasn't deployed");
const { vault, token } = JSON.parse(readFileSync(path("deployments/demo.json"), "utf8"));

// Customer, items in XLM, days to pay, XLM already paid
const EXAMPLES = [
  ["Ada's Bakery", [["Menu design", 40n]], 365, 40n],
  ["Northside Yoga", [["Website, first half", 80n], ["Photos", 40n]], 365, 50n],
  ["Riverside Books", [["Shop sign", 75n]], -3, 0n],
  ["Corner Cafe", [["Loyalty cards", 60n]], 365, 0n],
];
const i128 = (n) => nativeToScVal(n, { type: "i128" });
const me = new Address(funder.publicKey()).toScVal();
const documents = [];
for (const [customer, items, days, paid] of EXAMPLES) {
  const [id, salt] = [newInvoiceId(), newSalt()];
  const lines = items.map(([description, xlm]) => ({ description, amount: String(xlm * XLM) }));
  const details = JSON.stringify({ merchant: { name: "Demo Shop", website: "waxbill.vercel.app/merchant" }, customer, lines, note: "" });
  const fields = {
    id, token, amount: items.reduce((sum, [, xlm]) => sum + xlm * XLM, 0n),
    expires_at: BigInt(Math.floor(Date.now() / 1000) + days * 86_400), details_hash: hashDetails(details, salt),
  };
  const signature = signInvoice(buildMessage(networkId(Networks.TESTNET), vault, fields), keys.secretKey);
  documents.push({
    version: 1, network: "testnet", vault, id: String(id), token, amount: String(fields.amount), expiresAt: String(fields.expires_at),
    details, salt: Buffer.from(salt).toString("hex"), signature: Buffer.from(signature).toString("base64"),
  });
  if (paid) {
    await send(`Pay ${customer}`, funder, (auth) => Operation.invokeContractFunction({
      contract: vault, function: "pay_invoice", auth,
      args: [me, new Address(invoiceAddress(vault, id)).toScVal(), toStruct(fields), i128(paid * XLM), nativeToScVal(signature)],
    }));
  }
}
writeFileSync(path("apps/web/db/examples.json"), JSON.stringify(documents, null, 2) + "\n");
await send("Fill the vault", funder, (auth) => Operation.invokeContractFunction({
  contract: token, function: "transfer", auth, args: [me, new Address(vault).toScVal(), i128(1500n * XLM)],
}));
console.log("Ready. Set DEMO_SHOP=on, and run npm run keep-alive:testnet with FUNDER_SECRET.");
