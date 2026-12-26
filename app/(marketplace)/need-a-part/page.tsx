"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, Loader2, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { RequestUrgency } from "@/lib/supabase/types";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import {
  CATEGORY_SPEC_FIELDS,
  PART_CATEGORIES,
  clearDraftRequest,
  loadDraftRequest,
  saveDraftRequest,
  type DraftRequest,
  type PartCategory,
} from "@/lib/draft-request";
import { AuthGateSheet } from "@/components/auth/auth-gate-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, getErrorMessage } from "@/lib/utils";

const URGENCY_OPTIONS: { value: RequestUrgency; label: string; sub: string }[] = [
  { value: "critical", label: "CRITICAL", sub: "LINE DOWN" },
  { value: "today", label: "TODAY", sub: "WITHIN HOURS" },
  { value: "this_week", label: "THIS WEEK", sub: "PLANNED" },
];

/**
 * Downscales an image file in the browser to max 1024px (width or height)
 * and encodes as JPEG at quality 0.75.
 */
async function downscaleImageToJpeg(
  file: File,
  maxDim = 1024,
  quality = 0.75
): Promise<{ blob: Blob; base64: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("JPEG encoding failed."))),
        "image/jpeg",
        quality
      );
    });

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        resolve(res.split(",")[1] || "");
      };
      reader.onerror = () => reject(new Error("Failed to read JPEG blob."));
      reader.readAsDataURL(blob);
    });

    return { blob, base64 };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function NeedAPartPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const manualFormRef = useRef<HTMLFormElement>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PartCategory>("Bearings");
  const [specValues, setSpecValues] = useState<Record<string, string>>({});
  const [extraSpecs, setExtraSpecs] = useState<{ key: string; value: string }[]>([]);
  const [aiFilledFields, setAiFilledFields] = useState<Set<string>>(new Set());
  const [quantity, setQuantity] = useState(1);
  const [urgency, setUrgency] = useState<RequestUrgency>("critical");
  const [zoneId, setZoneId] = useState(NAGPUR_ZONES[0].id);
  const [radiusKm, setRadiusKm] = useState(10);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [aiExtracted, setAiExtracted] = useState<Record<string, unknown> | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractElapsedSec, setExtractElapsedSec] = useState(0);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [multipleItems, setMultipleItems] = useState(false);
  const [reachBand, setReachBand] = useState<"none" | "few" | "several" | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [gateOpen, setGateOpen] = useState(false);
  const [gateStep, setGateStep] = useState<"auth" | "onboarding">("auth");

  const fixedFields = CATEGORY_SPEC_FIELDS[category];

  // Elapsed-seconds counter while READING PART...
  useEffect(() => {
    if (!extracting) {
      setExtractElapsedSec(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      setExtractElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 250);
    return () => clearInterval(timer);
  }, [extracting]);

  const specsRecord = useCallback((): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const f of CATEGORY_SPEC_FIELDS[category]) {
      const v = specValues[f.key]?.trim();
      if (v) out[f.key] = v;
    }
    for (const row of extraSpecs) {
      const k = row.key.trim();
      const v = row.value.trim();
      if (k && v) out[k] = v;
    }
    return out;
  }, [category, extraSpecs, specValues]);

  // Live reach band via /api/reach: NONE / A FEW / SEVERAL SHOPS
  useEffect(() => {
    let cancelled = false;
    const zone = NAGPUR_ZONES.find((z) => z.id === zoneId) ?? NAGPUR_ZONES[0];

    async function fetchReach() {
      try {
        const params = new URLSearchParams({
          category,
          lat: String(zone.lat),
          lng: String(zone.lng),
          radius: String(radiusKm),
        });
        if (title.trim()) params.set("query", title.trim());

        const res = await fetch(`/api/reach?${params.toString()}`);
        if (!res.ok) {
          if (!cancelled) setReachBand(null);
          return;
        }
        const data = (await res.json()) as { band?: string };
        if (
          !cancelled &&
          (data.band === "none" || data.band === "few" || data.band === "several")
        ) {
          setReachBand(data.band);
        }
      } catch {
        if (!cancelled) setReachBand(null);
      }
    }

    const timer = setTimeout(fetchReach, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [zoneId, category, title, radiusKm]);

  const submitRequestForOrg = useCallback(
    async (_orgId: string, draftOverride?: DraftRequest) => {
      setSubmitting(true);
      setSubmitError(null);

      try {
        const supabase = createClient();
        const payload = draftOverride ?? {
          title: title.trim(),
          category,
          specs: specsRecord(),
          quantity,
          urgency,
          radius_km: radiusKm,
          zone_id: zoneId,
          photo_url: uploadedPhotoUrl,
          ai_extracted: aiExtracted,
          autoSubmitPending: false,
        };

        const { data: createdRows, error: reqError } = await supabase.rpc(
          "create_request",
          {
            p_title: payload.title,
            p_category: payload.category,
            p_specs: payload.specs,
            p_quantity: payload.quantity,
            p_urgency: payload.urgency,
            p_photo_path: payload.photo_url,
            p_radius_km: payload.radius_km,
            p_ai_extracted: payload.ai_extracted as never,
          }
        );

        if (reqError) throw reqError;
        const created = Array.isArray(createdRows) ? createdRows[0] : null;
        if (!created?.request_id) {
          throw new Error("Could not create request.");
        }

        clearDraftRequest();
        setGateOpen(false);
        router.push(`/requests/${created.request_id}`);
        router.refresh();
      } catch (err) {
        console.error(err);
        setSubmitError(getErrorMessage(err, "Could not send request."));
      } finally {
        setSubmitting(false);
      }
    },
    [
      aiExtracted,
      category,
      quantity,
      radiusKm,
      router,
      specsRecord,
      title,
      uploadedPhotoUrl,
      urgency,
      zoneId,
    ]
  );

  // Restore draft on mount (e.g. after Google OAuth redirect)
  useEffect(() => {
    const draft = loadDraftRequest();
    if (!draft) return;

    setTitle(draft.title);
    const cat = PART_CATEGORIES.includes(draft.category as PartCategory)
      ? (draft.category as PartCategory)
      : "Other";
    setCategory(cat);

    const fixedKeys = new Set(CATEGORY_SPEC_FIELDS[cat].map((f) => f.key));
    const nextFixed: Record<string, string> = {};
    const nextExtra: { key: string; value: string }[] = [];
    for (const [k, v] of Object.entries(draft.specs || {})) {
      if (fixedKeys.has(k)) nextFixed[k] = v;
      else nextExtra.push({ key: k, value: v });
    }
    setSpecValues(nextFixed);
    setExtraSpecs(nextExtra);

    setQuantity(draft.quantity || 1);
    setUrgency(draft.urgency || "critical");
    setRadiusKm(draft.radius_km || 10);
    if (draft.zone_id) setZoneId(draft.zone_id);
    if (draft.photo_url) {
      setUploadedPhotoUrl(draft.photo_url);
      if (/^https?:\/\//i.test(draft.photo_url) || draft.photo_url.startsWith("blob:")) {
        setPhotoPreviewUrl(draft.photo_url);
      }
    }
    if (draft.ai_extracted) setAiExtracted(draft.ai_extracted);

    if (!draft.autoSubmitPending) return;

    (async () => {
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
          setGateStep("onboarding");
          setGateOpen(true);
          return;
        }

        await submitRequestForOrg(org.id, draft);
      } catch {
        // Ignore if env placeholders
      }
    })();
  }, [submitRequestForOrg]);

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Clear all previous AI-filled fields, tags, confidence, warnings, and badge
    setTitle("");
    setSpecValues({});
    setExtraSpecs([]);
    setAiFilledFields(new Set());
    setAiExtracted(null);
    setConfidence(null);
    setMultipleItems(false);
    setExtractNotice(null);
    setReachBand(null);
    setUploadedPhotoUrl(null);
    setExtracting(true);

    const resetAttachmentAndForm = () => {
      setPhotoPreviewUrl(null);
      setUploadedPhotoUrl(null);
      setTitle("");
      setSpecValues({});
      setExtraSpecs([]);
      setAiFilledFields(new Set());
      setAiExtracted(null);
      setConfidence(null);
      setMultipleItems(false);
      setReachBand(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    };

    try {
      // 1. Downscale to max 1024px JPEG quality 0.75
      const { blob, base64 } = await downscaleImageToJpeg(file, 1024, 0.75);
      setPhotoPreviewUrl(URL.createObjectURL(blob));

      // 2. Call /api/extract before keeping photo attachment
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: "image/jpeg",
        }),
      });

      const data = await res.json();
      if (res.status === 422 || data.error === "not_a_part" || data.is_industrial_part === false) {
        resetAttachmentAndForm();
        setExtractNotice(
          "THIS DOESN'T LOOK LIKE A SPARE PART. TRY ANOTHER PHOTO OR ENTER DETAILS MANUALLY."
        );
        return;
      }

      if (!res.ok) {
        setExtractNotice(
          res.status === 503 || res.status === 429
            ? String(data.error || "AUTO-IDENTIFY IS UNAVAILABLE")
            : "AUTO-IDENTIFY IS UNAVAILABLE"
        );
        return;
      }

      // 3. Upload valid part photo via /api/photo/upload (metadata stripped, private bucket)
      try {
        const formData = new FormData();
        formData.append("file", blob, "part.jpg");
        const uploadRes = await fetch("/api/photo/upload", {
          method: "POST",
          body: formData,
        });
        if (uploadRes.ok) {
          const uploadData = (await uploadRes.json()) as { path?: string };
          if (uploadData.path) {
            setUploadedPhotoUrl(uploadData.path);
          }
        }
      } catch {
        // Continue with extraction even if upload fails
      }

      const filled = new Set<string>();

      if (data.name && String(data.name).trim()) {
        setTitle(String(data.name).trim());
        filled.add("title");
      }

      const nextCat = PART_CATEGORIES.includes(data.category as PartCategory)
        ? (data.category as PartCategory)
        : "Other";
      setCategory(nextCat);

      if (data.specs && typeof data.specs === "object") {
        const nextSpecVals: Record<string, string> = {};
        for (const [k, v] of Object.entries(
          data.specs as Record<string, unknown>
        )) {
          const strVal = v !== null && v !== undefined ? String(v).trim() : "";
          if (strVal) {
            nextSpecVals[k] = strVal;
            filled.add(k);
          }
        }
        setSpecValues(nextSpecVals);
      }

      setAiFilledFields(filled);
      setMultipleItems(Boolean(data.multiple_items));
      setConfidence(typeof data.confidence === "number" ? data.confidence : 0.7);
      setAiExtracted(data);
    } catch {
      setExtractNotice("AUTO-IDENTIFY IS UNAVAILABLE");
    } finally {
      setExtracting(false);
    }
  }

  async function handleSendRequest(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!title.trim()) {
      setSubmitError("PART NAME IS REQUIRED BEFORE SENDING.");
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        saveDraftRequest({
          title: title.trim(),
          category,
          specs: specsRecord(),
          quantity,
          urgency,
          radius_km: radiusKm,
          zone_id: zoneId,
          photo_url: uploadedPhotoUrl,
          ai_extracted: aiExtracted,
          autoSubmitPending: true,
        });
        setGateStep("auth");
        setGateOpen(true);
        return;
      }

      const { data: org } = await supabase
        .from("organizations")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (!org?.id) {
        saveDraftRequest({
          title: title.trim(),
          category,
          specs: specsRecord(),
          quantity,
          urgency,
          radius_km: radiusKm,
          zone_id: zoneId,
          photo_url: uploadedPhotoUrl,
          ai_extracted: aiExtracted,
          autoSubmitPending: true,
        });
        setGateStep("onboarding");
        setGateOpen(true);
        return;
      }

      await submitRequestForOrg(org.id);
    } catch (err) {
      console.error(err);
      setSubmitError(getErrorMessage(err, "Could not process request."));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            WORK ORDER / NEW PING
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            Need a part
          </h1>
          <p className="mt-1.5 inline-block border border-black bg-secondary px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest">
            ANONYMOUS. SUPPLIERS NEVER SEE WHO YOU ARE.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {reachBand !== null && (
            <Badge variant={reachBand === "none" ? "muted" : "status"}>
              {reachBand === "none"
                ? "NONE"
                : reachBand === "few"
                ? "A FEW"
                : "SEVERAL SHOPS"}
            </Badge>
          )}
          <Link href="/requests">
            <Button variant="outline" size="sm">
              MY REQUESTS
            </Button>
          </Link>
        </div>
      </div>

      {/* Top Primary Capture CTA + Manual link */}
      <div className="space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhotoChange}
          className="hidden"
        />

        <Button
          type="button"
          variant="signal"
          size="lg"
          className="h-14 w-full text-sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={extracting}
        >
          {extracting ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              READING PART... {extractElapsedSec}S
            </>
          ) : (
            <>
              <Camera className="mr-2 h-5 w-5" />
              {photoPreviewUrl ? "RETAKE / REPLACE PHOTO" : "SNAP A PHOTO"}
            </>
          )}
        </Button>

        <div className="text-center">
          <button
            type="button"
            onClick={() =>
              manualFormRef.current?.scrollIntoView({ behavior: "smooth" })
            }
            className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600 underline underline-offset-4 hover:text-black"
          >
            Or enter manually ↓
          </button>
        </div>

        {photoPreviewUrl && (
          <div className="flex items-center gap-4 border border-black bg-secondary p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoPreviewUrl}
              alt="Captured part"
              className="h-20 w-20 border border-black object-cover"
            />
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold uppercase">
                PHOTO ATTACHED
              </p>
              {confidence !== null && (
                <p className="font-mono text-[11px] text-neutral-600">
                  CONFIDENCE: {Math.round(confidence * 100)}%
                </p>
              )}
            </div>
          </div>
        )}

        {multipleItems && !extractNotice && (
          <div className="flex items-start gap-2 border border-black bg-[#FF5B00]/10 p-3 font-mono text-xs font-bold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5B00]" />
            <span>MULTIPLE PARTS IN PHOTO. CHECK DETAILS.</span>
          </div>
        )}

        {confidence !== null && confidence < 0.6 && !extractNotice && (
          <div className="flex items-start gap-2 border border-black bg-[#FF5B00]/10 p-3 font-mono text-xs font-bold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5B00]" />
            <span>CHECK DETAILS, LOW CONFIDENCE</span>
          </div>
        )}

        {extractNotice && (
          <div className="flex items-start gap-2 border border-black bg-muted p-3 font-mono text-xs font-bold uppercase">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5B00]" />
            <span>{extractNotice}</span>
          </div>
        )}
      </div>

      {/* Work Order Spec Sheet Form */}
      <form ref={manualFormRef} onSubmit={handleSendRequest} className="space-y-6">
        {/* Square Toggle Category Grid */}
        <div className="space-y-2">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest">
            01 / CATEGORY
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PART_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "rounded-[2px] border border-black px-3 py-2.5 text-left font-mono text-xs font-bold uppercase tracking-wider transition-colors",
                  category === cat
                    ? "bg-black text-white"
                    : "bg-card text-black hover:bg-muted"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Bordered Spec Sheet Table */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
                02 / PART SPECIFICATION SHEET
              </CardTitle>
              <span className="font-mono text-[11px] uppercase text-neutral-500">
                {category}
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-black">
              {/* Part Name Row */}
              <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr]">
                <div className="flex items-center justify-between border-b border-black bg-secondary px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest sm:border-b-0 sm:border-r">
                  <span>PART NAME *</span>
                  {aiFilledFields.has("title") && (
                    <span className="border border-black bg-card px-1 py-0.5 text-[9px] font-bold">
                      AI
                    </span>
                  )}
                </div>
                <div className="p-1.5">
                  <Input
                    required
                    placeholder="e.g. SKF 6205-2RS1 Bearing"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="border-0 focus-visible:ring-1"
                  />
                </div>
              </div>

              {/* Fixed Labeled Spec Rows for Category */}
              {fixedFields.map((field) => (
                <div
                  key={field.key}
                  className="grid grid-cols-1 sm:grid-cols-[170px_1fr]"
                >
                  <div className="flex items-center justify-between border-b border-black bg-secondary px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest sm:border-b-0 sm:border-r">
                    <span>{field.label}</span>
                    {aiFilledFields.has(field.key) && (
                      <span className="border border-black bg-card px-1 py-0.5 text-[9px] font-bold">
                        AI
                      </span>
                    )}
                  </div>
                  <div className="p-1.5">
                    <Input
                      placeholder={field.placeholder}
                      value={specValues[field.key] ?? ""}
                      onChange={(e) =>
                        setSpecValues((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      className="border-0 focus-visible:ring-1"
                    />
                  </div>
                </div>
              ))}

              {/* Optional Extra Specs */}
              {extraSpecs.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[170px_1fr_auto] items-center"
                >
                  <div className="border-r border-black bg-secondary p-1.5">
                    <Input
                      placeholder="KEY"
                      value={row.key}
                      onChange={(e) =>
                        setExtraSpecs((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: e.target.value } : item
                          )
                        )
                      }
                      className="border-0 bg-transparent text-xs uppercase"
                    />
                  </div>
                  <div className="p-1.5">
                    <Input
                      placeholder="VALUE"
                      value={row.value}
                      onChange={(e) =>
                        setExtraSpecs((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, value: e.target.value }
                              : item
                          )
                        )
                      }
                      className="border-0"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExtraSpecs((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove spec"
                    className="px-3 text-neutral-500 hover:text-black"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}

              {/* Quantity & Area & Radius Row */}
              <div className="grid grid-cols-1 divide-y divide-black sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                    QTY
                  </span>
                  <Input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-20 border-black text-right"
                  />
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                    ZONE
                  </span>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className="h-9 rounded-[2px] border border-black bg-card px-2 font-mono text-xs font-bold"
                  >
                    {NAGPUR_ZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
                    RADIUS
                  </span>
                  <div className="grid grid-cols-3 border border-black">
                    {([5, 10, 25] as const).map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() => setRadiusKm(km)}
                        className={cn(
                          "border-r border-black px-2 py-1.5 font-mono text-[11px] font-bold uppercase last:border-r-0 transition-colors",
                          radiusKm === km
                            ? "bg-black text-white"
                            : "bg-card text-black hover:bg-muted"
                        )}
                      >
                        {km} km
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-black bg-secondary px-3 py-2">
              <button
                type="button"
                onClick={() =>
                  setExtraSpecs((prev) => [...prev, { key: "", value: "" }])
                }
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-widest hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add spec
              </button>
            </div>
          </CardContent>
        </Card>

        {/* 3-Segment Urgency Control */}
        <div className="space-y-2">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest">
            03 / URGENCY
          </p>
          <div className="grid grid-cols-3 border border-black">
            {URGENCY_OPTIONS.map((opt) => {
              const selected = urgency === opt.value;
              const isCritical = opt.value === "critical";

              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setUrgency(opt.value)}
                  className={cn(
                    "border-r border-black p-3 text-left last:border-r-0 transition-colors",
                    selected && isCritical
                      ? "bg-[#FF5B00] text-white"
                      : selected
                      ? "bg-black text-white"
                      : "bg-card text-black hover:bg-muted"
                  )}
                >
                  <p className="font-mono text-xs font-bold uppercase tracking-wider">
                    {opt.label}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 font-mono text-[10px] uppercase tracking-widest",
                      selected ? "text-white/80" : "text-neutral-500"
                    )}
                  >
                    {opt.sub}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {submitError && (
          <div className="border border-black bg-muted p-3 font-mono text-xs font-bold">
            {submitError}
          </div>
        )}

        <Button
          type="submit"
          variant="signal"
          size="lg"
          className="h-14 w-full text-sm"
          disabled={submitting || extracting}
        >
          {submitting ? "DISPATCHING PING..." : "SEND REQUEST"}
        </Button>
      </form>

      <AuthGateSheet
        open={gateOpen}
        initialStep={gateStep}
        redirectPath="/need-a-part"
        onClose={() => setGateOpen(false)}
        onReady={(orgId) => {
          void submitRequestForOrg(orgId);
        }}
      />
    </div>
  );
}
