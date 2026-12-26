import { notFound } from "next/navigation";
import Dashboard from "@/components/Dashboard";
import { demoShop, isDemoReady } from "@/lib/demo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Merchant" };

export default async function MerchantPage() {
  if (!isDemoReady()) notFound();
  return <Dashboard shop={await demoShop()} />;
}
