import Link from "next/link";
import { isReady } from "@/agent/run";
import Assistant from "./Assistant";

export default function AssistantView({ demo = false }: { demo?: boolean }) {
  return (
    <div className="narrow">
      <p><Link className="back" href={demo ? "/merchant" : "/dashboard"}>Dashboard</Link></p>
      <h1>Assistant</h1>
      <p>It finds late payers, drafts invoices and reminders, and explains why an invoice was rejected. It holds no keys: you sign and send everything yourself.</p>
      {!isReady() && <p className="caution">The assistant isn&apos;t switched on yet. You can still check an invoice file here.</p>}
      <Assistant demo={demo} />
      <p className="due">Your question and the invoices it needs, including customer names, are sent to Groq, which runs the Qwen AI model. Groq says it doesn&apos;t train on them.</p>
    </div>
  );
}
