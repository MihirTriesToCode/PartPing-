"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleDot, Cog, Cpu, Hexagon, MapPin, Package, ScanLine, Search, Settings2, Volleyball } from "lucide-react";
import { ListingRequest } from "@/components/listing-request";
import { createClient } from "@/lib/supabase/client";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import { PART_CATEGORIES, type PartCategory } from "@/lib/draft-request";
import { stockPreview, type StockItem } from "@/lib/stock-preview";
import { hasBackend } from "@/lib/env";
import { cn } from "@/lib/utils";

const icons = {
  Bearings: CircleDot, Belts: Volleyball, Motors: Cog, Electrical: Cpu,
  Valves: Settings2, Sensors: ScanLine, Fasteners: Hexagon, Other: Package,
};
const preview = !hasBackend && process.env.NODE_ENV === "development";

export function StockBrowser() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [zoneId, setZoneId] = useState(NAGPUR_ZONES[0].id);
  const [items, setItems] = useState<StockItem[]>([]);
  const [selected, setSelected] = useState<StockItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
  }, []);

  useEffect(() => {
    const zone = NAGPUR_ZONES.find((z) => z.id === zoneId) ?? NAGPUR_ZONES[0];
    let cancelled = false;
    async function load() {
      try {
        if (preview) {
          setItems(stockPreview(query, category, zone.id));
          return;
        }
        const { data, error } = await createClient().rpc("search_nearby_stock", {
          p_query: query.trim() || null, p_category: category || null,
          p_lat: zone.lat, p_lng: zone.lng,
        });
        if (error) throw error;
        if (!cancelled) setItems(data ?? []);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(load, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [category, query, zoneId, retry]);

  return (
    <section id="stock" aria-label="Stock search" className="space-y-5">
      <div className="grid border border-black bg-white shadow-hard sm:grid-cols-[1fr_205px]">
        <label className="flex items-center gap-3 px-4 focus-within:ring-2 focus-within:ring-inset focus-within:ring-orange-600">
          <Search className="shrink-0" size={21}/>
          <input type="search" placeholder="Search by part, supplier or model" aria-label="Search parts"
            value={query} onChange={(e) => setQuery(e.target.value)}
            className="h-14 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-neutral-500"/>
        </label>
        <label className="flex items-center gap-2 border-t px-4 sm:border-l sm:border-t-0">
          <MapPin className="shrink-0 text-orange-700" size={18}/>
          <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} aria-label="Search from"
            className="h-11 w-full bg-white text-sm font-semibold">
            {NAGPUR_ZONES.map((zone) => <option key={zone.id} value={zone.id}>{zone.shortLabel}</option>)}
          </select>
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Filter by category">
        {["", ...PART_CATEGORIES].map((cat) => {
          const Icon = icons[cat as PartCategory];
          return (
            <button key={cat} type="button" aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={cn("flex shrink-0 items-center gap-2 border px-3 py-2 text-sm font-semibold transition-colors",
                category === cat ? "bg-black text-white" : "border-neutral-300 hover:border-black")}>
              {Icon && <Icon size={16}/>} {cat || "All parts"}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">{category || "All parts"}
          {!loading && !failed && <span className="ml-2 font-mono text-sm text-neutral-500">({items.length})</span>}
        </h2>
        <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-600">
          {preview ? "Local preview · sample stock only" : "Confirm availability with the supplier"}
        </span>
      </div>
      {loading ? <p role="status" className="py-8">Checking stock…</p> :
        failed ? <div role="alert" className="border p-6">Stock search is unavailable.
          <button onClick={() => setRetry(retry + 1)} className="ml-2 underline">Try again</button></div> :
        !items.length ? <div className="border border-dashed py-12 text-center">
          <p className="mb-4">No matches. A supplier may still have it on the shelf.</p>
          <Link href="/need-a-part" className="font-bold underline">Send a nearby request</Link>
        </div> :
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const group = PART_CATEGORIES.find((cat) => item.category.includes(cat)) ??
              (item.category.includes("Switchgear") ? "Electrical" : "Other");
            const Icon = icons[group];
            return (
              <button type="button" key={item.listing_id} onClick={() => setSelected(item)}
                className="group flex min-w-0 flex-col border border-neutral-300 bg-white p-5 text-left transition hover:border-black hover:shadow-hard-sm">
                <span className="mb-4 flex w-full items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wide">
                  <Icon size={19} className="text-orange-700"/>{group}
                  <span className="ml-auto text-neutral-500">{item.mode === "both" ? "Sell / lend" : item.mode}</span>
                </span>
                <span className="text-lg font-bold leading-snug tracking-tight [overflow-wrap:anywhere]">{item.listing_name}</span>
                <span className="mt-1 text-sm text-neutral-600 [overflow-wrap:anywhere]">{item.org_name}</span>
                <span className="mb-5 mt-2 text-xs text-neutral-600">{item.industrial_area}
                  {item.distance_km !== null && ` · ${item.distance_km} km`}
                  {item.updated_at && ` · Updated ${new Date(item.updated_at).toLocaleDateString("en-IN")}`}
                </span>
                <span className="mt-auto flex w-full items-center justify-between gap-1 border-t border-neutral-200 pt-4">
                  <span className="text-base font-semibold">{item.price === null ? "Ask price" : `₹${item.price.toLocaleString("en-IN")}`}
                    <span className="ml-2 text-xs font-normal text-neutral-600">{item.quantity} listed</span>
                  </span>
                  <span className="flex items-center gap-1 text-sm font-bold group-hover:underline">
                    {item.can_request ? "Request" : "Details"}<ArrowUpRight size={16}/>
                  </span>
                </span>
              </button>
            );
          })}
        </div>}
      {selected && <ListingRequest item={selected} onClose={() => setSelected(null)}/>}
    </section>
  );
}
