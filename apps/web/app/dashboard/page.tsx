import Dashboard from "@/components/Dashboard";
import { requireMerchant } from "@/lib/session";
import { MINE } from "@/lib/shop";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireMerchant();
  return <Dashboard shop={MINE} />;
}
