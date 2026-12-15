"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ListingMode } from "@/lib/supabase/types";
import { PART_CATEGORIES } from "@/lib/draft-request";
import { AuthGateSheet } from "@/components/auth/auth-gate-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ListingItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  price: number | null;
  mode: ListingMode;
}

export default function MyStockPage() {
  const [orgId, setOrgId] = useState<string | null>(null);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(PART_CATEGORIES[0]);
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState("");
  const [mode, setMode] = useState<ListingMode>("sell");
  const [saving, setSaving] = useState(false);

  const loadStock = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: org } = await supabase
        .from("organizations")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (!org?.id) {
        setNeedsOnboarding(true);
        return;
      }

      setOrgId(org.id);
      setNeedsOnboarding(false);

      const { data } = await supabase
        .from("listings")
        .select("id, name, category, quantity, price, mode")
        .eq("org_id", org.id)
        .order("updated_at", { ascending: false });

      setListings((data ?? []) as ListingItem[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  async function handleAddListing(e: FormEvent) {
    e.preventDefault();
    if (!orgId) {
      setNeedsOnboarding(true);
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const parsedPrice = price.trim() ? Number(price) : null;
      await supabase.from("listings").insert({
        org_id: orgId,
        name: name.trim(),
        category,
        quantity,
        price: parsedPrice,
        mode,
        source: "manual",
      });

      setName("");
      setPrice("");
      setQuantity(1);
      await loadStock();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from("listings").delete().eq("id", id);
    await loadStock();
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-black pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
          INVENTORY SHEET
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
          My stock
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
            ADD SPARE PART TO INVENTORY
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <form onSubmit={handleAddListing} className="divide-y divide-black">
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
              <div className="border-b border-black bg-neutral-50 px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest sm:border-b-0 sm:border-r">
                PART NAME *
              </div>
              <div className="p-1.5">
                <Input
                  required
                  placeholder="e.g. SKF 6205-2RS1"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="border-0"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
              <div className="border-b border-black bg-neutral-50 px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest sm:border-b-0 sm:border-r">
                CATEGORY
              </div>
              <div className="p-1.5">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-10 w-full bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-black"
                >
                  {PART_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 divide-y divide-black sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                  QTY
                </span>
                <Input
                  type="number"
                  min={0}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value) || 0)}
                  className="w-20 text-right"
                />
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                  PRICE ₹
                </span>
                <Input
                  type="number"
                  placeholder="380"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-24 text-right"
                />
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                  MODE
                </span>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ListingMode)}
                  className="h-9 rounded-[2px] border border-black bg-white px-2 font-mono text-xs font-bold uppercase"
                >
                  <option value="sell">SELL</option>
                  <option value="lend">LEND</option>
                  <option value="both">BOTH</option>
                </select>
              </div>
            </div>

            <div className="bg-neutral-50 p-3">
              <Button type="submit" disabled={saving}>
                {saving ? "SAVING..." : "ADD TO STOCK"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          LOADING INVENTORY...
        </p>
      ) : listings.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
              NO INVENTORY ITEMS LISTED YET. ADD YOUR FIRST PART ABOVE.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {listings.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="font-bold">{item.name}</p>
                  <p className="font-mono text-xs text-neutral-600">
                    {item.category} · QTY {item.quantity}
                    {item.price !== null ? ` · ₹${item.price}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{item.mode}</Badge>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete listing"
                    className="border border-transparent p-2 text-neutral-500 hover:border-black hover:text-black"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AuthGateSheet
        open={needsOnboarding}
        initialStep="onboarding"
        redirectPath="/my-stock"
        onClose={() => setNeedsOnboarding(false)}
        onReady={() => {
          void loadStock();
        }}
      />
    </div>
  );
}
