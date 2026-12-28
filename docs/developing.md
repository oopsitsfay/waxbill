# Developing Waxbill

Start with [Run it yourself](../README.md#run-it-yourself). This page covers everything after that.
Waxbill runs on Stellar testnet. Don't put real money in it.

`npm run setup` also rewrites `deployments/demo.json` and `apps/web/db/examples.json`, because your open
shop has its own vault. To go back to ours, restore those two files with git.

## Tests

| Command | Where | What it covers |
| --- | --- | --- |
| `cargo test` | `contracts/vault` | Every rule in the vault |
| `npm test` | repo root | Signing, and the indexer against a real Postgres |
| `npm run test:testnet` | repo root | The bytes we sign match what the deployed contract returns |
| `npm run build`, then `npm run test:merchant` | `apps/web` | The open shop, with two visitors and real testnet payments |
| `npm run test:e2e` | `apps/web` | The whole journey in a browser, paying a real testnet invoice |
| `npm run test:payouts` | `apps/web` | Payouts and cancelling, and a large payout refused for a bad signature |
| `npm run test:agent` | `apps/web` | The assistant, with a stand-in model that obeys a hostile note |

The browser tests need Playwright installed globally, with `NODE_PATH=$(npm root -g)`.

## Deploy a vault by hand

`npm run keys:new` makes an invoice and a payout key pair in `secrets/`, which git
ignores. Behind a proxy, set `NODE_USE_ENV_PROXY=1` for the commands below.

**Deploy a vault.** Build the contract first. `OWNER_SECRET` is the secret of a funded
testnet account. The token is testnet XLM, and the result goes to
`deployments/testnet.json`.

```bash
OWNER_SECRET=... INVOICE_KEY_FILE=secrets/invoice.pub.hex PAYOUT_KEY_FILE=secrets/payout.pub.hex npm run deploy:testnet
```

**Pay an invoice.** This signs a 50 XLM invoice, sends an altered copy that the contract
rejects, then pays the real one from a new funded account.

```bash
npm run pay:testnet
```

It uses the vault that `npm run setup` made. For the one in `deployments/testnet.json`, set
`INVOICE_SEED_FILE` to its invoice key file.

First run on 22 December 2026:
[altered copy, rejected](https://stellar.expert/explorer/testnet/tx/d45af7daedd69c7b99921d14fcc4a34bebc34c3023591c9a2892d6243767e2b7),
[real invoice, paid](https://stellar.expert/explorer/testnet/tx/138fb2a01a330042afaccd2ae58363b687cb222a47d020761897f8116dbda695).

Uploading can be expensive: when testnet holds more state than its target, rent jumps. On
22 December 2026 the upload cost about 3,900 test XLM. The script pays through a fee-bump
when it has to, and stops if one transaction would cost more than `MAX_FEE_XLM` (5,000).

## Run the app

`npm run setup` in the repo root does all of this for you. To do it by hand with a vault you
deployed, copy `apps/web/.env.example` to `apps/web/.env.local`, fill it in, then run
`npm run db:setup` and `npm run dev` in `apps/web`.

- `/` is the public homepage. Set `DEMO_PAY_TOKEN` to link a sample invoice from it.
- `/dashboard` is for the merchant, behind a password.
- `/pay/<token>` is the public pay page. The browser checks the invoice against the
  vault on Stellar itself, so it doesn't rely on our server being honest.
- `/check` does the same for an invoice file, such as one that arrived by email.

`npm run build && npm run test:e2e` runs the whole journey in a browser and pays a real
testnet invoice. It needs Playwright installed globally, with `NODE_PATH=$(npm root -g)`.
Varial and Albedo are stand-ins there. The test wallet is the real one: a throwaway account
in the browser with free test XLM, so anyone can try paying with nothing installed.

### Payment status

`indexer/sync.ts` reads the token's transfer events from Stellar and saves each one once.
It runs when a dashboard page is open (every 10 seconds) and once a day at `/api/sync`,
because Stellar drops events after about 7 days. Payments that match no invoice are listed
on the dashboard for the merchant to check. `npm test` in `apps/web` tests it against your
Postgres, in a schema of its own.

### Payouts

`/payouts` sends money out of the vault. Up to the daily limit it needs the owner's approval.
Above that it also needs the payout key. Both key files are opened in the merchant's browser
and never sent to the server. `npm run test:payouts` in `apps/web` makes real payouts back to
the owner, and proves the vault refuses a large one with a bad signature. It needs
`OWNER_SECRET` and `PAYOUT_SEED_FILE`. After `npm run setup` those are the contents of
`secrets/owner.secret` and the full path of `secrets/payout.seed.hex`. Don't put those in `.env.local`, and don't run it at the
same time as `test:e2e`: they use the same vault.

**Cancelling.** An unpaid or part-paid invoice has "Cancel this invoice" on its page. The vault's
owner approves it, the vault then refuses payments made through `pay_invoice`, and our server marks
it cancelled only after reading that from Stellar. `npm run test:payouts` covers it.

**With a passkey.** "Make a passkey" on that page creates a smart account on Stellar that obeys
the merchant's fingerprint, face or device PIN. A vault's owner can't be changed, so deploy a new
vault with `VAULT_OWNER` set to the account's address. `OWNER_SECRET` then only pays for the
deployment. OpenZeppelin's relayer pays the fees, through `/api/relay`. A passkey only works on
the web address it was made on. It uses `smart-account-kit`.

To test payouts by passkey, run `test:payouts` with `PASSKEY_FILE` set, which saves a test passkey.
Deploy a vault for it with `RECORD_FILE` set to a scratch file, so the real record isn't replaced.
Then set `NEXT_PUBLIC_VAULT` and `NEXT_PUBLIC_VAULT_LEDGER`, build, and run `test:payouts` again.

### On Vercel

Create a project with `apps/web` as its root directory, connect a Neon database to it, and
add the other settings from `.env.example`. Each build creates or updates the tables and
checks that the invoice key matches the vault. Never add the payout seed or the owner's key.

The test site is https://waxbill.vercel.app. To run the browser test against it, set
`BASE_URL` to that address. Pushing to GitHub doesn't publish by itself.

### The open shop

`/merchant` is a pretend shop that anyone can use without a password. Each visitor sees the examples in
`db/examples.json` and the invoices they made themselves, by a random ID in a cookie. It has its own
vault (`deployments/demo.json`), and its keys are worked out from `SESSION_SECRET`. Its server approves cancelled invoices and payouts of up to
10 XLM for the visitor, so its owner's key is on the server: only for test money. `lib/demo.ts` holds
the daily limits. To make your own, run `scripts/make-demo.mjs`, then set `DEMO_SHOP=on`. `npm run test:merchant` tests it with two visitors. The signed-in dashboard stays at
`/dashboard`, and the site links to it only when the open shop is off.

### Assistant

`/assistant` answers the merchant's questions with Qwen, an open model that Groq runs for free. It lists late, part-paid and overpaid
invoices, drafts invoices and reminders, and explains a rejected invoice file. It has six tools
(`apps/web/agent/tools.ts`). None of them signs, pays, voids, sends or saves anything, and the
verdict on a file comes from the same code as the pay page. The invoices a question needs,
including customer names, are sent to Groq.

Set `AGENT_API_KEY` and `AGENT_MODEL` to switch it on. `npm run test:agent` in `apps/web`
uses a stand-in for the model that obeys a hostile note, and checks that nothing comes of it.

## Current limits

- A transfer sent straight to a W address shows on the dashboard, but the pay page doesn't
  count it and still asks for the full amount.
- The dashboard has one shared password and no limit on attempts, so use a long random one.
- One token per vault.
- Keys can't be changed after deployment.
- `paid` misses tokens sent straight to a W address without `pay_invoice`.
- Cancelling can't be undone, and it can't stop a transfer sent straight to the W address.
- The vault goes dormant about 7 days after it is deployed or last extended. It isn't
  lost, but the next caller pays to restore it. The merchant should run
  `npm run keep-alive:testnet`: on its own it reports the days left and the cost, and
  with `FUNDER_SECRET` set it extends to `DAYS` (30). It isn't built into the contract
  because the rent would then land on whichever customer pays next.
