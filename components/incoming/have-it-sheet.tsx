"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Loader2, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PartCondition, ResponseMode } from "@/lib/supabase/types";
import {
  CONTACT_SCRUB_NOTICE,
  hasContactInfo,
} from "@/lib/utils/scrub";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, getErrorMessage } from "@/lib/utils";

export interface IncomingTargetItem {
  target_id: string;
  request_id: string;
  public_code: string;
  match_reason: string;
  seen_at: string | null;
  title: string;
  category: string;
  specs: Record<string, unknown>;
  quantity: number;
  urgency: string;
  status: string;
  created_at: string;
  distance_band: string;
  my_response_status: string | null;
  my_price: number | null;
  my_eta_minutes: number | null;
}

interface HaveItSheetProps {
  target: IncomingTargetItem | null;
  onClose: () => void;
  onSubmitted: () => void;
}

const ETA_PRESETS = [15, 30, 60];

export function HaveItSheet({
  target,
  onClose,
  onSubmitted,
}: HaveItSheetProps) {
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [mode, setMode] = useState<ResponseMode>("sell");
  const [condition, setCondition] = useState<PartCondition>("new");
  const [etaMinutes, setEtaMinutes] = useState(30);
  const [note, setNote] = useState("");
  const [addToStock, setAddToStock] = useState(true);

  const [verifyPhotoPath, setVerifyPhotoPath] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [verifyBadge, setVerifyBadge] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setPrice(target.my_price !== null ? String(target.my_price) : "");
    setQuantity(target.quantity || 1);
    setMode("sell");
    setCondition("new");
    setEtaMinutes(target.my_eta_minutes ?? 30);
    setNote("");
    setAddToStock(true);
    setVerifyPhotoPath(null);
    setVerifyBadge(null);
    setError(null);
  }, [target]);

  if (!target) return null;

  async function handleVerifyPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    setVerifyBadge(null);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/photo/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        setError(data.error || "Could not upload verification photo.");
        return;
      }
      setVerifyPhotoPath(data.path);
    } catch {
      setError("Could not upload verification photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target) return;

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const parsedPrice = price.trim() ? Number(price) : null;

      const { data: responseId, error: respErr } = await supabase.rpc(
        "respond_to_request",
        {
          p_request_id: target.request_id,
          p_status: "have_it",
          p_price:
            parsedPrice !== null && !Number.isNaN(parsedPrice)
              ? parsedPrice
              : null,
          p_quantity: quantity,
          p_mode: mode,
          p_condition: condition,
          p_eta_minutes: etaMinutes,
          p_note: note.trim() || null,
          p_add_to_stock: addToStock,
        }
      );

      if (respErr) throw respErr;

      if (verifyPhotoPath && responseId) {
        try {
          const verifyRes = await fetch("/api/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              responseId,
              requestId: target.request_id,
              photoPath: verifyPhotoPath,
            }),
          });
          if (verifyRes.ok) {
            const vData = (await verifyRes.json()) as {
              match?: string;
              confidence?: number;
            };
            setVerifyBadge(
              vData.match === "match" ? "VERIFIED MATCH" : "UNVERIFIED"
            );
          } else {
            setVerifyBadge("UNVERIFIED");
          }
        } catch {
          setVerifyBadge("UNVERIFIED");
        }
      }

      onSubmitted();
      if (!verifyPhotoPath) {
        onClose();
      }
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Could not submit response."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center md:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-h-[92vh] overflow-y-auto rounded-[2px] border border-black bg-card p-5 shadow-[4px_4px_0_#000] md:max-w-lg md:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-black pb-3">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              {target.public_code} · {target.distance_band}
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

        {verifyBadge ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 border border-black bg-secondary p-4">
              <ShieldCheck className="h-6 w-6 shrink-0 text-[#FF5B00]" />
              <div>
                <Badge
                  variant={
                    verifyBadge === "VERIFIED MATCH" ? "status" : "outline"
                  }
                >
                  {verifyBadge}
                </Badge>
                <p className="mt-1 font-mono text-xs text-neutral-600">
                  Response sent. Your photo is kept private and never shown to
                  the buyer.
                </p>
              </div>
            </div>
            <Button onClick={onClose} className="w-full">
              DONE
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Sell / Lend 2-segment toggle */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>MODE</Label>
                <div className="grid grid-cols-2 border border-black">
                  {(["sell", "lend"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={cn(
                        "border-r border-black py-2 font-mono text-xs font-bold uppercase tracking-widest last:border-r-0 transition-colors",
                        mode === m
                          ? "bg-black text-white"
                          : "bg-card text-black hover:bg-muted"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="have-condition">CONDITION</Label>
                <select
                  id="have-condition"
                  value={condition}
                  onChange={(e) =>
                    setCondition(e.target.value as PartCondition)
                  }
                  className="flex h-[38px] w-full rounded-[2px] border border-black bg-card px-2.5 font-mono text-xs font-bold uppercase text-black"
                >
                  <option value="new">NEW</option>
                  <option value="used">USED</option>
                  <option value="refurbished">REFURBISHED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="have-price">PRICE (₹)</Label>
                <Input
                  id="have-price"
                  type="number"
                  min={0}
                  placeholder="Optional"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="have-qty">QUANTITY</Label>
                <Input
                  id="have-qty"
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="have-eta">ETA (ROUNDED TO 15 MIN)</Label>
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
                        : "bg-card text-black hover:bg-muted"
                    )}
                  >
                    {mins}m
                  </button>
                ))}
                <Input
                  id="have-eta"
                  type="number"
                  min={15}
                  step={15}
                  value={etaMinutes}
                  onChange={(e) =>
                    setEtaMinutes(Math.max(15, Number(e.target.value) || 30))
                  }
                  className="w-24 text-right"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="have-note">NOTE (OPTIONAL)</Label>
              <Input
                id="have-note"
                placeholder="No names or phone numbers. They are removed automatically."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              {hasContactInfo(note) && (
                <p className="font-mono text-[10px] font-bold uppercase text-[#FF5B00]">
                  {CONTACT_SCRUB_NOTICE}
                </p>
              )}
            </div>

            {/* Optional verification photo of supplier's actual part */}
            <div className="space-y-1.5">
              <Label>PHOTO OF YOUR ACTUAL PART (OPTIONAL)</Label>
              <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-black bg-secondary px-3 py-2.5 font-mono text-xs font-bold uppercase hover:bg-muted">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleVerifyPhoto}
                  className="hidden"
                />
                {uploadingPhoto ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    UPLOADING...
                  </>
                ) : verifyPhotoPath ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-[#FF5B00]" />
                    PHOTO ATTACHED — WILL VERIFY ON SEND
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4" />
                    ATTACH FOR AI VERIFICATION
                  </>
                )}
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 border border-black bg-secondary px-3 py-2.5 font-mono text-xs font-bold uppercase tracking-wider">
              <input
                type="checkbox"
                checked={addToStock}
                onChange={(e) => setAddToStock(e.target.checked)}
                className="h-4 w-4 accent-black"
              />
              Add to my stock
            </label>

            {error && (
              <div className="border border-black bg-muted p-3 font-mono text-xs font-bold">
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="signal"
              size="lg"
              className="h-14 w-full text-sm"
              disabled={submitting || uploadingPhoto}
            >
              {submitting ? "SENDING QUOTE..." : "CONFIRM & SEND"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
