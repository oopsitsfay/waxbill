import Image from "next/image";
import Link from "next/link";
import Dots from "@/components/Dots";
import SealDemo from "@/components/SealDemo";
import { explorer, REPO, VAULT, XLM } from "@/lib/config";
import assistant from "./shots/assistant.webp";
import dashboard from "./shots/dashboard.webp";
import pay from "./shots/pay.webp";
import payouts from "./shots/payouts.webp";
import s from "./home.module.css";

// The two transactions from the first run on testnet. See the README.
const REJECTED = "d45af7daedd69c7b99921d14fcc4a34bebc34c3023591c9a2892d6243767e2b7";
const PAID = "138fb2a01a330042afaccd2ae58363b687cb222a47d020761897f8116dbda695";
const file = (path: string) => `${REPO}/blob/HEAD/${path}`;

const MERCHANT = [
  { image: dashboard, alt: "The dashboard, with invoices marked paid, part paid and not paid", title: "See who paid", text: "Every invoice has its own address, so each payment finds its own invoice. Paid, part paid and overpaid show by themselves." },
  { image: assistant, alt: "The assistant, with a drafted invoice waiting for approval", title: "Hand off the chasing", text: "The assistant finds late payers and drafts invoices and reminders. It holds no keys. You sign and send." },
  { image: payouts, alt: "The payouts page, showing the vault's money and what's left of today's limit", title: "Take the money out", text: "Small payouts need your fingerprint or face. Large ones also need a second, post-quantum key that never touches our server." },
];

// Say only what works today. Anything else belongs under "Next".
export default function Home() {
  const token = process.env.DEMO_PAY_TOKEN;
  const sample = token ? `/pay/${encodeURIComponent(token)}` : "/check";
  return (
    <div className="home">
      <section className={s.hero}>
        <Dots src="/bird.webp" ratio={728 / 623} className={s.bird} alt="A waxbill, a small bird, carrying a letter closed with a wax seal" />
        <h1>Waxbill</h1>
        <p className={s.tag}>An Invoicing and Payments App on Stellar</p>
        <p className={s.what}>Every invoice gets its own Stellar address and is signed by the merchant, so you know who paid for what, and an altered invoice is rejected.</p>
        <div className={s.pills}>
          <Link className={s.white} href={sample}>{token ? "Pay a sample invoice" : "Check an invoice"}</Link>
          <a className={s.night} href="#how">See how it works</a>
        </div>
        <p className={s.small}><a href={explorer("contract", VAULT)}>Live on Stellar testnet</a></p>
      </section>

      <section className={s.proof} aria-labelledby="why">
        <h2 id="why">Two problems, when many people pay you</h2>
        <p>Waxbill is for a merchant or payroll service that collects from many payers.</p>
        <div className={s.why}>
          <div>
            <h3>Who paid for what?</h3>
            <p>Fifty people pay into one account, and someone has to match every payment to an invoice.</p>
            <p><b>With Waxbill,</b> every invoice gets its own address, so each payment says which invoice it is for.</p>
          </div>
          <div>
            <h3>Has this invoice been changed?</h3>
            <p>Someone edits the amount or the payment details, and the customer can&apos;t tell.</p>
            <p><b>With Waxbill,</b> the merchant signs each invoice. Change it and the pay page says &quot;Do not pay&quot;, and the contract rejects the payment.</p>
          </div>
        </div>
      </section>

      <section className={s.paper} id="how">
        <div className={s.head}><h2>How it works</h2></div>
        <ol className={s.tour}>
          <li><h3>Create</h3><p>The merchant fills in the customer, the items, the amount and the days to pay.</p></li>
          <li><h3>Sign</h3><p>The invoice gets its own Stellar address and the merchant&apos;s post-quantum signature (ML-DSA).</p></li>
          <li><h3>Pay</h3><p>The customer opens the link, sees it&apos;s verified and pays. The contract checks the signature again before it takes the money.</p></li>
          <li><h3>Done</h3><p>The invoice turns to paid, part paid or overpaid on the dashboard by itself.</p></li>
        </ol>
      </section>

      <section className={s.blue}>
        <div className={s.split}>
          <div>
            <h2>The customer checks before they pay</h2>
            <p>
              They open the link, and their own browser checks the invoice against the vault on Stellar, not against our
              server. Green means it&apos;s exactly what the merchant signed. Red means don&apos;t pay.
            </p>
            {token && <p>Try it with the free test wallet. There&apos;s nothing to install, and your payment shows up on Stellar.</p>}
            <div className={s.pills}>
              {token && <Link className={s.white} href={sample}>Pay a sample invoice</Link>}
              <Link className={token ? s.night : s.white} href="/check">Check an invoice file</Link>
            </div>
          </div>
          <Shot image={pay} alt="The pay page saying Verified above an invoice" />
        </div>
      </section>

      <section className={s.paper}>
        <div className={s.head}>
          <h2>What the merchant gets</h2>
          <p>All the money lands in one vault, controlled by a contract on Stellar. These pages show sample customers.</p>
        </div>
        <div className={s.shots} tabIndex={0} role="group" aria-label="Merchant pages">
          {MERCHANT.map(({ image, alt, title, text }) => (
            <article key={title}>
              <Shot image={image} alt={alt} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={s.paper} id="try">
        <div className={s.head}>
          <h2>See what happens when an invoice is changed</h2>
          <p>Sign one as the merchant. Then edit it and see what the customer sees.</p>
        </div>
        <SealDemo vault={VAULT} token={XLM} />
      </section>

      <section className={s.proof} aria-labelledby="proof">
        <h2 id="proof">It happened on Stellar</h2>
        <p>The same 50 XLM invoice, sent twice on 22 December 2026. First an altered copy, then the real one. The contract checked both.</p>
        <div className={s.pair}>
          <a href={explorer("tx", REJECTED)}><strong>Rejected</strong><span>The altered copy. No money moved.</span><u>See it on Stellar</u></a>
          <a href={explorer("tx", PAID)}><strong>Paid</strong><span>The real invoice, five seconds later.</span><u>See it on Stellar</u></a>
        </div>
      </section>

      <section className={s.paper} id="technology">
        <div className={s.hood}>
          <h2>The technology</h2>
          <div>
            <More title="An address for every invoice">
              A muxed contract address (W…) is the vault&apos;s address with a 64-bit ID packed inside. The ID is the invoice
              ID, so thousands of invoices share one vault and every payment still says which one it is for.
            </More>
            <More title="A post-quantum signature, checked by the contract">
              ML-DSA-65 is a signature standard (NIST FIPS 204) built to resist quantum computers. The contract checks it
              inside <code>pay_invoice</code>, before any money moves. It covers the network, the vault, the amount, the
              expiry and a hash of the details. Stellar&apos;s own network signatures are still Ed25519.
            </More>
            <More title="A pay page that doesn't trust our server">
              The payer&apos;s browser reads the merchant&apos;s key from the vault on Stellar and checks the signature itself. If it
              can&apos;t finish, it never says Verified. <a href={file("apps/web/lib/verify.ts")}>Read verify.ts</a>
            </More>
            <More title="Two keys, and a daily limit">
              The invoice key signs every day on a server. The payout key stays with the merchant. Small payouts need the
              owner&apos;s passkey and stop at a daily limit. Anything larger needs both.
            </More>
            <More title="An assistant that can't move money">
              It runs on Qwen, an open model. It has six tools, and none of them signs, pays, cancels or sends. Text inside
              an invoice is treated as data, never as an instruction.
            </More>
            <More title="Private details stay offchain">
              Payments are public. Names and line items stay in the database, and only a salted hash goes onchain.
            </More>
            <More title="What a signature can't tell you">
              A signature proves a key, not a business. A scammer can make their own vault. Merchants publish their vault
              address and key fingerprint on their own site, and the pay page warns when a vault is new to the payer.
            </More>
          </div>
        </div>

        <div className={s.hood}>
          <h2>Where it stands</h2>
          <div className={s.lists}>
            <div>
              <h3>Works on testnet</h3>
              <ul>
                <li>The vault contract and invoice signing</li>
                <li>Pay page, for full or part payments</li>
                <li>Checking an invoice file</li>
                <li>Dashboard that marks invoices paid by itself</li>
                <li>Small and large payouts, with a passkey</li>
                <li>AI assistant that holds no keys</li>
              </ul>
            </div>
            <div>
              <h3>Next</h3>
              <ul><li>Cancelling an invoice from the dashboard</li></ul>
              <h3>Not yet</h3>
              <ul><li>It hasn&apos;t been audited. Don&apos;t put real money in it.</li></ul>
            </div>
          </div>
        </div>
      </section>

      <section className={`${s.blue} ${s.end}`}>
        <h2>Got an Invoice? Check It Before You Pay</h2>
        <div className={s.pills}>
          <Link className={s.white} href="/check">Check an invoice</Link>
          <a className={s.night} href={REPO}>Read the code</a>
        </div>
        <Link className={s.under} href="/login">Merchant sign in</Link>
        <p className={s.small}>Waxbill runs on Stellar testnet and is not audited.</p>
      </section>
    </div>
  );
}

function Shot({ image, alt }: { image: React.ComponentProps<typeof Image>["src"]; alt: string }) {
  return <div className={s.phone}><Image src={image} alt={alt} sizes="(max-width: 52rem) 80vw, 370px" /></div>;
}

function More({ title, children }: { title: string; children: React.ReactNode }) {
  return <details className={s.more}><summary>{title}</summary><p>{children}</p></details>;
}
