"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import { PART_CATEGORIES } from "@/lib/draft-request";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface StockRow {
  listing_id: string;
  listing_name: string;
  category: string;
  specs: Record<string, unknown>;
  quantity: number;
  price: number | null;
  mode: string;
  org_id: string;
  org_name: string;
  org_type: string;
  industrial_area: string;
  verified: boolean;
  distance_km: number | null;
}

export default function NearbyStockPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("");
  const [zoneId, setZoneId] = useState<string>(NAGPUR_ZONES[0].id);
  const [items, setItems] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [rpcError, setRpcError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const zone = NAGPUR_ZONES.find((z) => z.id === zoneId) ?? NAGPUR_ZONES[0];

    async function load() {
      setLoading(true);
      setRpcError(null);
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("search_nearby_stock", {
          p_query: query.trim() || null,
          p_category: category || null,
          p_lat: zone.lat,
          p_lng: zone.lng,
        });
        if (!cancelled) {
          if (error) {
            setRpcError(error.message);
            setItems([]);
          } else if (Array.isArray(data)) {
            setItems(data as StockRow[]);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setRpcError(err instanceof Error ? err.message : "Query failed.");
          setItems([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const timer = setTimeout(load, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, category, zoneId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            READ-ONLY INVENTORY DIRECTORY
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            Nearby stock
          </h1>
        </div>
        <Link href="/need-a-part">
          <Button variant="signal" size="sm">
            SNAP / PING A PART
          </Button>
        </Link>
      </div>

      {/* Search + Zone */}
      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500" />
          <Input
            placeholder="SEARCH SKF 6205, V-BELT, FESTO, HINGNA..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={zoneId}
          onChange={(e) => setZoneId(e.target.value)}
          className="h-10 w-full rounded-[2px] border border-black bg-white px-3 font-mono text-xs font-bold uppercase"
        >
          {NAGPUR_ZONES.map((z) => (
            <option key={z.id} value={z.id}>
              FROM: {z.shortLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Square Toggle Category Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={cn(
            "rounded-[2px] border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors",
            category === ""
              ? "bg-black text-white"
              : "bg-white text-black hover:bg-neutral-100"
          )}
        >
          ALL
        </button>
        {PART_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "rounded-[2px] border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors",
              category === cat
                ? "bg-black text-white"
                : "bg-white text-black hover:bg-neutral-100"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {rpcError && (
        <div className="border border-black bg-neutral-100 p-3 font-mono text-xs">
          DB QUERY NOTE: {rpcError}
        </div>
      )}

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          SEARCHING NAGPUR STOCK...
        </p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 py-10 text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
              NO MATCHING STOCK FOUND FOR THIS FILTER.
            </p>
            <div>
              <Link href="/need-a-part">
                <Button variant="signal" size="sm">
                  PING NEARBY SHOPS INSTEAD
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <Card key={item.listing_id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                      {item.category}
                    </p>
                    <CardTitle className="mt-0.5 text-base font-bold leading-snug">
                      {item.listing_name}
                    </CardTitle>
                  </div>
                  <Badge variant="outline">{item.mode}</Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-neutral-200 font-mono text-xs">
                  <div className="flex items-center justify-between px-4 py-2">
                    <span className="text-neutral-500">ORG</span>
                    <span className="font-bold text-black">
                      {item.org_name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2">
                    <span className="text-neutral-500">AREA</span>
                    <span>
                      {item.industrial_area}
                      {item.distance_km !== null
                        ? ` · ${item.distance_km} KM`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2">
                    <span className="text-neutral-500">STOCK / PRICE</span>
                    <span className="font-bold">
                      QTY {item.quantity}
                      {item.price !== null ? ` · ₹${item.price}` : ""}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
