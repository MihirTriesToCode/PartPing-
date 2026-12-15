import Link from "next/link";
import { StockBrowser } from "@/components/stock-browser";
import { buttonVariants } from "@/components/ui/button";

export default function NearbyStockPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Nearby stock</h1>
        <Link href="/need-a-part" className={buttonVariants()}>Request a part</Link>
      </div>
      <StockBrowser />
    </div>
  );
}
