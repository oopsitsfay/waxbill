![Waxbill, an invoicing and payments app on Stellar](docs/images/banner.jpg)

# Waxbill

**Waxbill is invoicing and payments infrastructure on Stellar.** Every invoice gets its own Stellar
address and is signed by the merchant with an ML-DSA signature. The contract checks that signature
before it takes a payment, so an altered invoice is rejected.

**[Open the live site](https://waxbill.vercel.app)** ·
**[Use it as the merchant](https://waxbill.vercel.app/merchant)** ·
**[Check an invoice file](https://waxbill.vercel.app/check)** ·
**[Run it yourself](#run-it-yourself)**

Live on Stellar testnet. You don't need an account, a wallet or a password to try it.

## The problem

Businesses that collect from many people face two problems.

- **Who paid for what?** Fifty people pay into one account, and someone has to match each payment to
  an invoice by hand. People forget the reference, or type the wrong one.
- **Has this invoice been changed?** Someone edits the amount or the payment details before the
  invoice reaches the customer, and the customer can't tell.

Waxbill is for merchants and payroll services that collect from many payers. Each payment arrives
already matched to its invoice, and a changed invoice can't be paid through the contract.

## How it works

![An invoice is created, signed, checked, paid, marked paid and paid out](docs/images/flow.gif)

1. **Create.** The merchant enters the customer, the items and the amount.
2. **Sign.** The invoice gets a random 64-bit ID, a W address built from it, and an ML-DSA-65 signature.
3. **Check.** The customer's own browser checks the signature against the vault on Stellar.
4. **Pay.** `pay_invoice` checks everything again, then moves the money into the vault.
5. **Paid.** The indexer reads the transfer and the dashboard shows paid, part-paid or overpaid.
6. **Pay out.** Small payouts need the merchant's passkey. Large ones also need a second ML-DSA key.

An AI assistant finds late payers and drafts invoices and reminders. It holds no keys, so it can't move money.

![One invoice says Verified, the same invoice with a changed amount says Do not pay](docs/images/verified-or-not.jpg)

## Built on Protocol 30

| Feature | What Waxbill does with it | Where |
| --- | --- | --- |
| Muxed contract addresses (CAP-84) | The invoice ID lives inside the address, so one vault serves every invoice and each payment names its own | [`signing.mjs`](packages/signing/signing.mjs) |
| ML-DSA-65 verification (CAP-87) | The contract checks the merchant's signature inside the call that takes the payment | [`pay_invoice`](contracts/vault/src/lib.rs) |

## See it on Stellar

![The altered invoice rejected by the contract, then the real one paid](docs/images/rejected-and-paid.jpg)

| What | Link |
| --- | --- |
| An invoice with a changed amount, rejected by the contract | [`d45af7da…`](https://stellar.expert/explorer/testnet/tx/d45af7daedd69c7b99921d14fcc4a34bebc34c3023591c9a2892d6243767e2b7) |
| The real invoice, paid five seconds later | [`138fb2a0…`](https://stellar.expert/explorer/testnet/tx/138fb2a01a330042afaccd2ae58363b687cb222a47d020761897f8116dbda695) |
| The merchant's vault | [`CD45BY3I…`](https://stellar.expert/explorer/testnet/contract/CD45BY3ILJEINMDSUII3V4UJDXDLK7EJ7TGBGF7UVPXQQFSQ6GHOQ43C) |
| The open shop's vault | [`CDTWF4FS…`](https://stellar.expert/explorer/testnet/contract/CDTWF4FSBSBFI7ISLWIRKOSZBDGWB6IGOFF7XNFEY6MCJ6FOQPPTYLLS) |

The two transactions ran on 22 December 2026, on an earlier vault with the same rules.
After setup, `npm run pay:testnet` repeats the test with your own vault and prints both links.

## Run it yourself

You need Node 22 and Docker, and Rust only if you want to build the contract.

```bash
git clone https://github.com/oopsitsfay/waxbill.git
cd waxbill
npm install
docker compose up -d --wait
npm run setup
npm run dev
```

Then open http://localhost:3000/merchant.

`npm run setup` takes about a minute. It makes your own keys, gets free test money, puts two vaults
of your own on Stellar testnet and fills the database. If you have Postgres already, skip Docker and
set `DATABASE_URL` for that command.

**Test the app:**

```bash
npm test
```

**Build and test the contract** (Rust 1.91 or newer with the `wasm32v1-none` target, and Stellar CLI 30.0.1 or newer):

```bash
cd contracts/vault
cargo test
stellar contract build
sha256sum target/wasm32v1-none/release/invoice_vault.wasm
```

Built with Rust 1.97.0 and Stellar CLI 30.1.0, the hash is the same as `wasmSha256` in
[`deployments/testnet.json`](deployments/testnet.json): the code here is the code on Stellar.

## Layout

| Folder | What's in it |
| --- | --- |
| [`contracts/vault`](contracts/vault) | The Soroban vault in Rust, with 24 tests |
| [`packages/signing`](packages/signing) | Builds and signs the invoice message, and the W address |
| [`apps/web`](apps/web) | The site: pay page, dashboard, indexer, payouts and assistant |
| [`scripts`](scripts) | Setup, deploying, a test payment and storage upkeep |
| [`docs/developing.md`](docs/developing.md) | Settings, every test, design decisions and current limits |

## Licence

[MIT](LICENSE)
