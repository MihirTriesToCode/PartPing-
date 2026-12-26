"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { SupplierBand } from "@/lib/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface MarketPulseRow {
  category: string;
  supplier_band: SupplierBand;
}

const BAND_LABEL: Record<SupplierBand, string> = {
  few: "FEW SUPPLIERS",
  several: "SEVERAL SUPPLIERS",
  many: "MANY SUPPLIERS",
};

export default function NearbyStockPage() {
  const [pulse, setPulse] = useState<MarketPulseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_market_pulse");
        if (!cancelled && !error && Array.isArray(data)) {
          setPulse(data as MarketPulseRow[]);
        }
      } catch {
        if (!cancelled) setPulse([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            ANONYMOUS NETWORK COVERAGE
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            Market Pulse
          </h1>
          <p className="mt-1 font-mono text-xs text-neutral-600">
            Categories are shown only when 3+ distinct shops hold stock. No org
            names or stock lists are exposed.
          </p>
        </div>
        <Link href="/need-a-part">
          <Button variant="signal" size="sm">
            SNAP / PING A PART
          </Button>
        </Link>
      </div>

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          LOADING COVERAGE...
        </p>
      ) : pulse.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 py-10 text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
              COVERAGE DATA HIDDEN BELOW PRIVACY THRESHOLD.
            </p>
            <Link href="/need-a-part">
              <Button variant="signal" size="sm">
                SEND AN ANONYMOUS PING
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pulse.map((row) => (
            <Card key={row.category}>
              <CardHeader className="pb-2">
                <CardTitle className="text-xl font-bold">
                  {row.category}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                <Badge
                  variant={row.supplier_band === "many" ? "status" : "default"}
                >
                  {BAND_LABEL[row.supplier_band] ?? "FEW SUPPLIERS"}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
