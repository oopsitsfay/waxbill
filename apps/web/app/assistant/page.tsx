import AssistantView from "@/components/AssistantView";
import { requireMerchant } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assistant" };

export default async function AssistantPage() {
  await requireMerchant();
  return <AssistantView />;
}
