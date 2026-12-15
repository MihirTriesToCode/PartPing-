"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Truck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AuthGateSheet } from "@/components/auth/auth-gate-sheet";
import type { StockItem } from "@/lib/stock-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ListingRequest({ item, onClose }: { item: StockItem; onClose: () => void }) {
  const router = useRouter();
  const modal = useRef<HTMLDialogElement>(null);
  const operation = useRef<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [urgency, setUrgency] = useState("today");
  const [gate, setGate] = useState<"auth" | "onboarding" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [gate]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (pending || !item.can_request) return;
    setPending(true);
    setError("");
    try {
      const client = createClient();
      const { data: { user } } = await client.auth.getUser();
      if (!user) return setGate("auth");
      const { data: org, error: orgError } = await client.from("organizations")
        .select("id").eq("owner_id", user.id).maybeSingle();
      if (orgError) throw new Error("Could not load your organization. Please retry.");
      if (!org) return setGate("onboarding");
      operation.current ??= crypto.randomUUID();
      const { data, error: issue } = await client.rpc("send_ping", {
        p_id: operation.current, p_org: org.id, p_listing: item.listing_id,
        p_draft: { quantity, urgency },
      });
      if (issue || !data) throw new Error(issue?.code === "23514" ? issue.message :
        "Could not confirm submission. Check My requests before retrying.");
      router.push(`/requests/${data}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your connection and retry.");
    } finally {
      setPending(false);
    }
  }

  if (gate) return (
    <AuthGateSheet open initialStep={gate}
      redirectPath={`/nearby-stock?q=${encodeURIComponent(item.listing_name)}`}
      onClose={() => setGate(null)}
      onReady={() => { setGate(null); router.refresh(); }} />
  );

  return (
    <dialog ref={modal} aria-labelledby="quote-title" onCancel={onClose}
      className="m-auto max-h-[90dvh] w-[min(92vw,460px)] border border-black bg-white p-6 text-black shadow-hard backdrop:bg-black/50">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-wider">{item.category}</span>
        <button onClick={onClose} aria-label="Close" className="p-2 hover:bg-neutral-100"><X size={18}/></button>
      </div>
      <h2 id="quote-title" className="break-words text-2xl font-bold tracking-tight">{item.listing_name}</h2>
      <p className="mt-1 text-sm">{item.org_name} · {item.industrial_area}</p>
      {item.specs && typeof item.specs === "object" && (
        <dl className="mt-3 grid grid-cols-2 gap-1 text-sm">
          {Object.entries(item.specs).map(([key, value]) => (
            <div key={key} className="break-words border-t py-1">
              <dt className="text-neutral-500">{key.replaceAll("_", " ")}</dt>
              <dd className="font-semibold">{String(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <form onSubmit={send} className="mt-5 space-y-5">
        <div className="grid grid-cols-2 gap-4 text-sm font-semibold">
          <label>Units (max {item.quantity})
            <Input type="number" className="mt-1" required min={1} max={item.quantity} value={quantity || ""}
              onChange={(e) => setQuantity(Number(e.target.value))}/>
          </label>
          <label>Urgency
            <select value={urgency} onChange={(e) => setUrgency(e.target.value)}
              className="mt-1 h-10 w-full border bg-white px-2">
              <option value="critical">Line down</option><option value="today">Today</option>
              <option value="this_week">This week</option>
            </select>
          </label>
        </div>
        <div className="flex items-start gap-3 bg-neutral-100 p-4 text-sm">
          <Truck size={20} className="shrink-0"/>
          <p>Only this supplier gets your request. They confirm availability, total cost and either pickup or delivery. You review before accepting.</p>
        </div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        {item.can_request ? (
          <Button disabled={pending} type="submit" className="w-full">
            {pending ? "Checking…" : "Request quote"} <ArrowUpRight size={16} className="ml-2"/>
          </Button>
        ) : <p className="text-sm">Preview or own listing. No request can be sent to this desk.</p>}
      </form>
    </dialog>
  );
}
