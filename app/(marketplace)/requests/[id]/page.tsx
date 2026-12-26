"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  OrderStatus,
  PaymentStatus,
  ResponseStatus,
} from "@/lib/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, getErrorMessage } from "@/lib/utils";

interface RequestDetail {
  id: string;
  public_code: string;
  title: string;
  category: string;
  specs: Record<string, unknown>;
  quantity: number;
  urgency: string;
  status: string;
  created_at: string;
}

interface OfferRow {
  offer_id: string;
  alias_label: string;
  distance_band: string;
  price: number | null;
  quantity: number | null;
  mode: string | null;
  condition: string | null;
  eta_minutes: number | null;
  status: ResponseStatus;
  note: string | null;
  verification_summary: {
    match?: string;
    condition?: string;
    confidence?: number;
  } | null;
  created_at: string;
}

interface OrderInfo {
  order_id: string;
  request_id: string;
  public_code: string;
  role: "buyer" | "supplier";
  status: OrderStatus;
  payment_status: PaymentStatus;
  hub_name: string;
  hub_area: string;
  hub_address: string;
  dropoff_code: string | null;
  collect_code: string | null;
  counterpart_label: string;
  created_at: string;
  updated_at: string;
}

const HANDOVER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "accepted", label: "ACCEPTED" },
  { key: "paid_held", label: "PAID (DEMO)" },
  { key: "at_hub", label: "AT HUB" },
  { key: "collected", label: "COLLECTED" },
  { key: "released", label: "RELEASED" },
];

function formatElapsed(createdAt: string, nowMs: number): string {
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAt).getTime()) / 1000)
  );
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

function formatVerificationBadge(
  summary: OfferRow["verification_summary"]
): { label: string; verified: boolean } {
  if (!summary || summary.match !== "match") {
    return { label: "UNVERIFIED", verified: false };
  }
  const cond = summary.condition ? String(summary.condition).toUpperCase() : "";
  const pct =
    typeof summary.confidence === "number"
      ? `${Math.round(summary.confidence * 100)}%`
      : "";
  const parts = ["VERIFIED MATCH", cond, pct].filter(Boolean);
  return { label: parts.join(" · "), verified: true };
}

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const requestId = params.id;

  const [request, setRequest] = useState<RequestDetail | null>(null);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const supabase = createClient();

      // Try loading own request (buyer view)
      const { data: reqData } = await supabase
        .from("requests")
        .select(
          "id, public_code, title, category, specs, quantity, urgency, status, created_at"
        )
        .eq("id", requestId)
        .maybeSingle();

      if (reqData) {
        setRequest(reqData as RequestDetail);
        const { data: offerRows } = await supabase.rpc("get_request_offers", {
          p_request_id: requestId,
        });
        setOffers((offerRows ?? []) as OfferRow[]);
      } else {
        setRequest(null);
        setOffers([]);
      }

      // Role-aware order / handover view (buyer OR accepted supplier)
      const { data: orderRows } = await supabase.rpc("get_order", {
        p_request_id: requestId,
      });
      if (orderRows && orderRows.length > 0) {
        setOrder(orderRows[0] as OrderInfo);
      } else {
        setOrder(null);
      }
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Could not load work order."));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Realtime signal subscription ONLY on sanitised request_events
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`request-events-${requestId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "request_events",
          filter: `request_id=eq.${requestId}`,
        },
        () => {
          void loadData();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [requestId, loadData]);

  async function handleAccept(offerId: string) {
    if (!request) return;
    setAcceptingId(offerId);
    setError(null);
    try {
      const supabase = createClient();
      const { error: rpcErr } = await supabase.rpc("accept_offer", {
        p_request_id: request.id,
        p_offer_id: offerId,
      });

      if (rpcErr) throw rpcErr;
      await loadData();
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Could not accept offer."));
    } finally {
      setAcceptingId(null);
    }
  }

  async function handleDemoPay() {
    if (!order) return;
    setPaying(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: payErr } = await supabase.rpc("demo_pay", {
        p_order_id: order.order_id,
      });
      if (payErr) throw payErr;
      await loadData();
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Could not simulate payment."));
    } finally {
      setPaying(false);
    }
  }

  if (loading) {
    return (
      <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
        LOADING WORK ORDER...
      </p>
    );
  }

  if (!request && !order) {
    return (
      <Card>
        <CardContent className="space-y-4 py-10 text-center">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
            {error || "WORK ORDER NOT FOUND OR ACCESS DENIED."}
          </p>
          <Link href="/requests">
            <Button size="sm">MY REQUESTS</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const publicCode = request?.public_code ?? order?.public_code ?? "PP-0000";
  const isBuyer = Boolean(request) || order?.role === "buyer";
  const specEntries = Object.entries(request?.specs ?? {});

  const currentOrderIdx = order
    ? order.status === "collected" && order.payment_status === "released"
      ? 4
      : HANDOVER_STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="space-y-6">
      {/* Live LINE DOWN Timer Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-black bg-black px-4 py-3 text-white">
        <div className="flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-widest">
          <span className="h-2.5 w-2.5 bg-[#FF5B00]" />
          {request?.urgency === "critical" ? "LINE DOWN" : "WORK ORDER"} ·{" "}
          {publicCode}
        </div>
        {request && (
          <div className="font-mono text-lg font-bold tracking-widest text-[#FF5B00]">
            {formatElapsed(request.created_at, nowMs)}
          </div>
        )}
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            {publicCode}
            {request
              ? ` · ${request.category} · QTY ${request.quantity}`
              : ` · ${order?.counterpart_label}`}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {request?.title ?? `Order ${publicCode}`}
          </h1>
          <p className="mt-1 inline-block border border-black bg-secondary px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest">
            DOUBLE-BLIND · IDENTITIES HIDDEN
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={order ? "status" : "default"}>
            {order?.status ?? request?.status}
          </Badge>
          <Link href={isBuyer ? "/requests" : "/incoming"}>
            <Button variant="outline" size="sm">
              {isBuyer ? "MY REQUESTS" : "INCOMING"}
            </Button>
          </Link>
        </div>
      </div>

      {/* Spec Sheet Table (Buyer view) */}
      {specEntries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
              SPECIFICATION SHEET
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-black font-mono text-xs">
              {specEntries.map(([k, v]) => (
                <div
                  key={k}
                  className="grid grid-cols-[150px_1fr] items-center"
                >
                  <div className="border-r border-black bg-secondary px-3 py-2 font-bold uppercase tracking-wider">
                    {k}
                  </div>
                  <div className="px-3 py-2">{String(v)}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Neutral Hub Handover Panel (replaces old contacts/phone/WhatsApp/map) */}
      {order && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
                NEUTRAL HUB HANDOVER · {order.counterpart_label.toUpperCase()}
              </CardTitle>
              <Badge variant="outline">
                PAYMENT: {order.payment_status.toUpperCase()} (SIMULATED)
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Status Timeline */}
            <div className="grid grid-cols-2 border border-black sm:grid-cols-5">
              {HANDOVER_STEPS.map((step, idx) => {
                const isActive = idx === currentOrderIdx;
                const isDone = idx < currentOrderIdx;
                return (
                  <div
                    key={step.key}
                    className={cn(
                      "border-b border-r border-black px-2 py-2 text-center font-mono text-[10px] font-bold uppercase tracking-wider last:border-r-0 sm:border-b-0",
                      isActive
                        ? "bg-[#FF5B00] text-white"
                        : isDone
                        ? "bg-black text-white"
                        : "bg-card text-neutral-400"
                    )}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 border border-black bg-secondary p-4 font-mono text-xs">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                  RELAY HUB LOCATION
                </p>
                <p className="text-sm font-bold text-black">{order.hub_name}</p>
                <p className="text-neutral-700">{order.hub_address}</p>
              </div>

              <div className="space-y-2 border border-black bg-card p-4 text-center font-mono">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                  {order.role === "buyer"
                    ? "YOUR COLLECTION CODE"
                    : "YOUR DROP-OFF CODE"}
                </p>
                <p className="text-4xl font-bold tracking-[0.2em] text-black">
                  {order.role === "buyer"
                    ? order.collect_code ?? "------"
                    : order.dropoff_code ?? "------"}
                </p>
                <p className="text-[10px] uppercase text-neutral-500">
                  SHOW THIS CODE AT THE HUB DESK
                </p>
              </div>
            </div>

            {order.role === "buyer" && order.payment_status === "pending" && (
              <div className="space-y-2 border-t border-black pt-4">
                <Button
                  variant="signal"
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={paying}
                  onClick={handleDemoPay}
                >
                  {paying ? "PROCESSING..." : "PAY (DEMO)"}
                </Button>
                <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                  Simulated escrow hold — no real money is charged.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="border border-black bg-muted p-3 font-mono text-xs font-bold">
          {error}
        </div>
      )}

      {/* Buyer Offers List */}
      {isBuyer && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
              ANONYMOUS OFFERS ({offers.length})
            </h2>
            <Badge variant="status">LIVE</Badge>
          </div>

          {offers.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
                  WAITING FOR SUPPLIER OFFERS.
                </p>
              </CardContent>
            </Card>
          ) : (
            offers.map((offer) => {
              const isAccepted = offer.status === "accepted";
              const isDeclined = offer.status === "declined";
              const badge = formatVerificationBadge(offer.verification_summary);

              return (
                <Card
                  key={offer.offer_id}
                  className={cn(isDeclined && "opacity-60")}
                >
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold">
                          {offer.alias_label}
                        </span>
                        <span className="font-mono text-xs text-neutral-600">
                          {offer.distance_band}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            isAccepted
                              ? "status"
                              : offer.status === "have_it"
                              ? "default"
                              : "muted"
                          }
                        >
                          {offer.status.replace("_", " ")}
                        </Badge>
                        {offer.mode && (
                          <Badge variant="outline">{offer.mode}</Badge>
                        )}
                        {offer.condition && (
                          <Badge variant="outline">{offer.condition}</Badge>
                        )}
                        <Badge variant={badge.verified ? "status" : "muted"}>
                          <ShieldCheck className="mr-1 h-3 w-3" />
                          {badge.label}
                        </Badge>
                      </div>

                      <p className="font-mono text-sm font-bold">
                        {offer.price !== null ? `₹${offer.price}` : "PRICE TBD"}
                        {offer.quantity !== null
                          ? ` · QTY ${offer.quantity}`
                          : ""}
                        {offer.eta_minutes !== null
                          ? ` · ETA ${offer.eta_minutes} MIN`
                          : ""}
                      </p>
                      {offer.note && (
                        <p className="font-mono text-xs text-neutral-600">
                          {offer.note}
                        </p>
                      )}
                    </div>

                    {request?.status === "open" &&
                      offer.status === "have_it" && (
                        <Button
                          variant="signal"
                          size="sm"
                          disabled={acceptingId === offer.offer_id}
                          onClick={() => handleAccept(offer.offer_id)}
                        >
                          {acceptingId === offer.offer_id
                            ? "ACCEPTING..."
                            : "ACCEPT"}
                        </Button>
                      )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
