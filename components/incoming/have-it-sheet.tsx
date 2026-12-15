"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Fulfillment, ResponseMode } from "@/lib/supabase/types";
import { formatWorkOrderId } from "@/lib/draft-request";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface IncomingTargetItem {
  target_id: string;
  request_id: string;
  match_reason: string;
  seen_at: string | null;
  target_created_at: string;
  title: string;
  category: string;
  specs: Record<string, unknown>;
  quantity: number;
  urgency: string;
  photo_url: string | null;
  status: string;
  request_created_at: string;
  requester_area: string;
  distance_km: number;
  my_response_status: string | null;
  my_response_price: number | null;
  my_response_eta: number | null;
}

interface HaveItSheetProps {
  target: IncomingTargetItem | null;
  orgId: string | null;
  onClose: () => void;
  onSubmitted: () => void;
}

const ETA_PRESETS = [15, 30, 60];

export function HaveItSheet({
  target,
  orgId,
  onClose,
  onSubmitted,
}: HaveItSheetProps) {
  const [price, setPrice] = useState("");
  const [method, setMethod] = useState<Fulfillment>("pickup");
  const [checked, setChecked] = useState(false);
  const [mode, setMode] = useState<ResponseMode>("sell");
  const [etaMinutes, setEtaMinutes] = useState(30);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setPrice(
      target.my_response_price !== null ? String(target.my_response_price) : ""
    );
    setMethod("pickup");
    setChecked(false);
    setMode("sell");
    setEtaMinutes(target.my_response_eta ?? 30);
    setNote("");
    setError(null);
  }, [target]);

  if (!target || !orgId) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target || !orgId) return;

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const parsedPrice = price.trim() ? Number(price) : null;

      const { error: respErr } = await supabase.rpc("reply_to_ping", {
        p_request: target.request_id,
        p_org: orgId,
        p_status: "have_it",
        p_price: parsedPrice,
        p_mode: mode,
        p_eta: etaMinutes,
        p_note: note.trim() || null,
        p_method: method,
        p_checked: checked,
      });
      if (respErr) throw new Error(respErr.message);

      onSubmitted();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit response."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center md:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-h-[92vh] overflow-y-auto rounded-[2px] border border-black bg-white p-5 shadow-[4px_4px_0_#000] md:max-w-lg md:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-black pb-3">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              {formatWorkOrderId(target.request_id)} · {target.distance_km} KM
            </p>
            <h2 className="mt-0.5 text-xl font-bold tracking-tight">
              {target.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="border border-transparent p-1 text-neutral-600 hover:border-black hover:text-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sell / Lend 2-segment toggle */}
          <div className="space-y-1.5">
            <Label>MODE</Label>
            <div className="grid grid-cols-2 border border-black">
              {(["sell", "lend"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={cn(
                    "border-r border-black py-2.5 font-mono text-xs font-bold uppercase tracking-widest last:border-r-0 transition-colors",
                    mode === m
                      ? "bg-black text-white"
                      : "bg-white text-black hover:bg-neutral-100"
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="have-price">BATCH TOTAL (₹)</Label>
              <Input
                id="have-price"
                type="number"
                min={0}
                step="0.01"
                placeholder="Agree by phone"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <p className="font-mono text-xs font-bold">FULL QUANTITY</p>
              <p className="py-2 font-bold">{target.quantity} units</p>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="font-mono text-xs font-bold">HANDOFF</legend>
            <div className="flex gap-2">
              {(["pickup", "delivery"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={method === value}
                  onClick={() => setMethod(value)}
                  className={cn("flex-1 border border-black px-2 py-3 text-sm font-bold",
                    method === value && "bg-black text-white")}>
                  {value === "pickup" ? "Buyer collects" : "We deliver"}
                </button>
              ))}
            </div>
            <p className="text-sm text-neutral-600">
              {method === "pickup" ? "The buyer sends someone to your counter." :
                `Deliver to ${target.requester_area} with your own transport. Include delivery in the total.`}
            </p>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="have-eta">{method === "pickup" ? "READY FOR PICKUP" : "ARRIVAL AT BUYER"} (MINUTES)</Label>
            <div className="flex items-center gap-2">
              {ETA_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setEtaMinutes(mins)}
                  className={cn(
                    "rounded-[2px] border border-black px-3 py-2 font-mono text-xs font-bold",
                    etaMinutes === mins
                      ? "bg-black text-white"
                      : "bg-white text-black hover:bg-neutral-100"
                  )}
                >
                  {mins}m
                </button>
              ))}
              <Input
                id="have-eta"
                type="number"
                min={1}
                max={10080}
                required
                value={etaMinutes}
                onChange={(e) =>
                  setEtaMinutes(Math.max(1, Number(e.target.value) || 30))
                }
                className="w-24 text-right"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="have-note">NOTE (OPTIONAL)</Label>
            <Input
              id="have-note"
              maxLength={300}
              placeholder="Include full marking and any terms"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 border border-black bg-neutral-50 px-3 py-2.5 font-mono text-xs font-bold uppercase tracking-wider">
            <input
              type="checkbox"
              required
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
            I physically checked the marking and can supply all {target.quantity} units.
          </label>

          <p className="text-xs text-neutral-600">This quote stays private. Publish surplus separately in My stock.</p>

          {error && (
            <div className="border border-black bg-neutral-100 p-3 font-mono text-xs font-bold">
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="signal"
            size="lg"
            className="h-14 w-full text-sm"
            disabled={submitting}
          >
            {submitting ? "SENDING QUOTE..." : "CONFIRM & SEND"}
          </Button>
        </form>
      </div>
    </div>
  );
}
