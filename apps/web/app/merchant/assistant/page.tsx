import { notFound } from "next/navigation";
import AssistantView from "@/components/AssistantView";
import { isDemoReady } from "@/lib/demo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assistant" };

export default function MerchantAssistantPage() {
  if (!isDemoReady()) notFound();
  return <AssistantView demo />;
}
