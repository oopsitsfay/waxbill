// The open shop at /merchant, used by two strangers in real browsers, with real testnet payments.
// Needs a build, npm run db:setup, and both DEMO_ settings in .env.local. BASE_URL tests a site that is online.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 3117;
const BASE = process.env.BASE_URL || `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS;
const errors = [];
let app, browser, ann, ben, paid;

async function visitor() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const button = (page, name) => page.getByRole("button", { name });

async function create(page, customer, amount) {
  await page.goto(`${BASE}/merchant`);
  await page.getByLabel("Customer").fill(customer);
  await page.getByLabel("Item 1 description").fill("A logo");
  await page.getByLabel("Item 1 amount in XLM").fill(amount);
  await button(page, "Create and sign").click();
  await page.waitForURL(/\/merchant\/invoices\/\d+$/);
  return page.url();
}

before(async () => {
  if (!process.env.BASE_URL) app = spawn("npx", ["next", "start", "-p", String(PORT)], { stdio: ["ignore", "ignore", "inherit"], detached: true });
  browser = await chromium.launch();
  for (let i = 0; i < 100 && !(await fetch(`${BASE}/login`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200));
  [ann, ben] = await Promise.all([visitor(), visitor()]);
});
after(async () => {
  await browser?.close();
  if (app) process.kill(-app.pid);
});

test("anyone can create an invoice, pay it and see it turn to paid", async () => {
  await ann.goto(BASE);
  await ann.getByRole("navigation").getByRole("link", { name: "Merchant" }).click();
  await ann.getByRole("heading", { name: "Demo Shop" }).waitFor();
  assert.equal(await ann.getByText("(example)").count(), 4);
  await shot(ann, "merchant");
  paid = await create(ann, "Ann's customer", "3");
  await shot(ann, "merchant-invoice");
  await ann.getByRole("link", { name: "Open pay page" }).click();
  await ann.getByRole("heading", { name: "Verified" }).waitFor();
  await button(ann, /^(Pay|Continue)/).first().click();
  await button(ann, /test wallet/i).click();
  await button(ann, /^Pay 3/).click();
  await ann.getByText(/See it on Stellar/).first().waitFor();
  await ann.getByRole("link", { name: "Back to the merchant's side" }).click();
  await ann.locator(".status.paid").waitFor();
  await shot(ann, "merchant-paid");
});

test("one visitor never sees or cancels another's invoice", async () => {
  const mine = await create(ben, "Ben's customer", "4");
  await ben.goto(`${BASE}/merchant`);
  assert.equal(await ben.getByText("Ben's customer").count(), 1);
  assert.equal(await ben.getByText("Ann's customer").count(), 0);
  for (const path of [paid, `${paid}/file`]) assert.equal((await ben.goto(path).catch(() => ({ status: () => 0 }))).status(), 404);

  // Ben swaps in Ann's invoice ID while cancelling his own.
  const theirs = await create(ann, "Ann's second", "2");
  await ben.goto(mine);
  await button(ben, "Cancel this invoice").click();
  await ben.route("**/merchant/invoices/**", (route) => {
    const body = route.request().postData();
    return body ? route.continue({ postData: body.replace(mine.split("/").pop(), theirs.split("/").pop()) }) : route.continue();
  });
  await button(ben, "Yes, cancel it").click();
  await ben.getByText("You can only cancel an invoice you made").waitFor();
  await ben.unroute("**/merchant/invoices/**");

  await button(ben, "Yes, cancel it").click();
  await ben.locator(".status.cancelled").waitFor({ timeout: 60_000 });
  await ann.reload();
  assert.equal(await ann.locator(".status.cancelled").count(), 0);
});

test("the shop pays out small amounts and nothing bigger", async () => {
  await ann.goto(`${BASE}/merchant/payouts`);
  await button(ann, "Make a test address for me").click();
  await ann.waitForFunction(() => /^G/.test(document.querySelector(".pay input").value));
  await ann.getByLabel("Amount in XLM").fill("11");
  await button(ann, "Send").click();
  await ann.getByText("one payout can be up to 10.00 XLM").waitFor();
  await ann.getByLabel("Amount in XLM").fill("1");
  await button(ann, "Send").click();
  await ann.getByText("Sent 1 XLM.").waitFor({ timeout: 60_000 });
  await shot(ann, "merchant-payout");
});

test("the signed-in merchant's pages stay closed", async () => {
  for (const path of ["/dashboard", "/payouts", "/assistant", new URL(paid).pathname.replace("/merchant", "")]) {
    await ann.goto(`${BASE}${path}`);
    assert.equal(new URL(ann.url()).pathname, "/login", path);
  }
  assert.equal(await ann.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
});
