"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Fulfillment, ResponseStatus } from "@/lib/supabase/types";
import { formatWorkOrderId } from "@/lib/draft-request";
import { formatTelUrl, formatWhatsAppUrl } from "@/lib/utils/phone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface RequestDetail {
  id: string;
  title: string;
  category: string;
  specs: Record<string, unknown>;
  quantity: number;
  urgency: string;
  status: string;
  radius_km: number;
  accepted_response_id: string | null;
  requester_org_id: string;
  created_at: string;
}

interface ResponseRow {
  id: string;
  request_id: string;
  org_id: string;
  org_name: string;
  industrial_area: string;
  distance_km: number;
  status: ResponseStatus;
  fulfillment: Fulfillment | null;
  price: number | null;
  quantity: number | null;
  mode: string | null;
  eta_minutes: number | null;
  note: string | null;
  created_at: string;
}

interface AcceptedContact {
  requester_org_name: string;
  requester_contact_name: string | null;
  requester_phone: string | null;
  responder_org_name: string;
  responder_contact_name: string | null;
  responder_phone: string | null;
  responder_address: string | null;
  responder_industrial_area: string;
  responder_lat: number;
  responder_lng: number;
}

const STEPPER_STEPS = ["open", "accepted", "fulfilled"] as const;

const BOUNDS = {
  minLat: 20.89,
  maxLat: 21.27,
  minLng: 78.88,
  maxLng: 79.12,
};

function clamp(val: number, min: number, max: number) {
  return Math.min(Math.max(val, min), max);
}

function toPercent(lat: number, lng: number) {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 100;
  const y = ((BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 100;
  return { x: clamp(x, 6, 94), y: clamp(y, 10, 90) };
}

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

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const requestId = params.id;

  const [request, setRequest] = useState<RequestDetail | null>(null);
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [pingedCount, setPingedCount] = useState(0);
  const [contacts, setContacts] = useState<AcceptedContact | null>(null);
  const [myOrgId, setMyOrgId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const latestLoad = useRef(0);
  const [reviewed, setReviewed] = useState("");
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [fulfilling, setFulfilling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const loadData = useCallback(async () => {
    const load = ++latestLoad.current;
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error("Sign in again to view this request.");
      const { data: org } = await supabase
        .from("organizations")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();
      if (load !== latestLoad.current) return;
      setMyOrgId(org?.id ?? null);

      const { data: reqData, error: reqErr } = await supabase
        .from("requests")
        .select(
          "id, title, category, specs, quantity, urgency, status, radius_km, accepted_response_id, requester_org_id, created_at"
        )
        .eq("id", requestId)
        .single();

      if (reqErr) throw new Error("Request unavailable.");

      const { count: targetCount } = await supabase
        .from("request_targets")
        .select("id", { count: "exact", head: true })
        .eq("request_id", requestId);

      const { data: respData, error: responseError } = await supabase.rpc("get_request_responses", {
        p_request_id: requestId,
      });

      if (responseError) throw new Error("Could not refresh quotes.");
      const { data: contacts, error: contactError } = reqData.status === "accepted"
        ? await supabase.rpc("get_accepted_contacts", { p_request_id: requestId })
        : { data: [], error: null };
      if (load !== latestLoad.current) return;
      setRequest(reqData as RequestDetail);
      setPingedCount(targetCount ?? 0);
      setResponses(respData ?? []);
      setContacts(contacts?.[0] ?? null);
      setError(contactError ? "Contact refresh failed. Please reload." : null);
    } catch (err) {
      if (load !== latestLoad.current) return;
      setContacts(null);
      setRequest(null);
      setError(err instanceof Error ? err.message : "Could not load request details.");
    } finally {
      if (load === latestLoad.current) setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadData();
    function refresh() {
      if (document.hidden) {
        latestLoad.current++;
        setContacts(null);
      } else void loadData();
    }
    const invalidate = () => { latestLoad.current++; };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      invalidate();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadData]);

  // Realtime updates for responses, targets, and request status
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`request-track-${requestId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "responses",
          filter: `request_id=eq.${requestId}`,
        },
        () => {
          void loadData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "request_targets",
          filter: `request_id=eq.${requestId}`,
        },
        () => {
          void loadData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "requests",
          filter: `id=eq.${requestId}`,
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

  async function handleAccept(response: ResponseRow) {
    if (!request) return;
    setAcceptingId(response.id);
    setError(null);
    try {
      const supabase = createClient();
      const { error: rpcErr } = await supabase.rpc("accept_request_response", {
        p_request_id: request.id,
        p_response_id: response.id,
        p_quoted_at: response.created_at,
        p_reviewed: reviewed === response.id + response.created_at,
      });

      if (rpcErr) {
        await loadData();
        setReviewed("");
        throw new Error(rpcErr.message);
      }
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not accept response."
      );
    } finally {
      setAcceptingId(null);
    }
  }

  async function handleClose() {
    if (!request || (request.status !== "open" && request.status !== "accepted")) return;
    if (!window.confirm(request.status === "open"
      ? "Cancel this request and stop accepting quotes?" : "Confirm you have received the full batch? Contact details will close.")) return;
    setFulfilling(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase.rpc("close_ping", {
        p_request: request.id,
        p_expected: request.status,
        p_result: request.status === "open" ? "cancelled" : "fulfilled",
      });
      if (updateErr) throw new Error(updateErr.message);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not close this request."
      );
    } finally {
      setFulfilling(false);
    }
  }

  if (loading) {
    return (
      <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
        LOADING WORK ORDER...
      </p>
    );
  }

  if (!request) {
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

  const workOrderId = formatWorkOrderId(request.id);
  const isRequester = myOrgId === request.requester_org_id;
  const activeStepIdx = STEPPER_STEPS.indexOf(
    request.status as (typeof STEPPER_STEPS)[number]
  );

  const counterpartyName = isRequester
    ? contacts?.responder_contact_name || contacts?.responder_org_name
    : contacts?.requester_contact_name || contacts?.requester_org_name;
  const counterpartyOrg = isRequester
    ? contacts?.responder_org_name
    : contacts?.requester_org_name;
  const counterpartyPhone = isRequester
    ? contacts?.responder_phone
    : contacts?.requester_phone;

  const waMessage = `Hi${
    counterpartyName ? ` ${counterpartyName}` : ""
  }, regarding PartPing ${workOrderId} — "${request.title}" (Qty: ${
    request.quantity
  }).`;

  const delivery = responses.find((r) => r.id === request.accepted_response_id)?.fulfillment === "delivery";
  const dealerPin =
    !delivery && contacts && contacts.responder_lat && contacts.responder_lng
      ? toPercent(contacts.responder_lat, contacts.responder_lng)
      : null;

  const specEntries = Object.entries(request.specs ?? {});

  return (
    <div className="space-y-6">
      {/* Live LINE DOWN Timer Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-black bg-black px-4 py-3 text-white">
        <div className="flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-widest">
          <span className="h-2.5 w-2.5 bg-[#FF5B00]" />
          {request.urgency === "critical" ? "LINE DOWN" : "WORK ORDER"} ·{" "}
          {workOrderId}
        </div>
        <div className="font-mono text-lg font-bold tracking-widest text-[#FF5B00]">
          {activeStepIdx === 0 || activeStepIdx === 1 ? formatElapsed(request.created_at, nowMs) : request.status.toUpperCase()}
        </div>
      </div>

      {/* Status Stepper (Open -> Accepted -> Fulfilled) */}
      {request.status !== "cancelled" && <div className="grid grid-cols-3 border border-black bg-white">
        {STEPPER_STEPS.map((step, idx) => {
          const isCurrent = request.status === step;
          const isCompleted = activeStepIdx > idx;
          return (
            <div
              key={step}
              className={cn(
                "border-r border-black px-1 py-2.5 font-mono text-center text-[11px] font-bold uppercase sm:tracking-widest last:border-r-0",
                isCurrent
                  ? "bg-[#FF5B00] text-white"
                  : isCompleted
                  ? "bg-black text-white"
                  : "bg-white text-neutral-400"
              )}
            >
              0{idx + 1} / {step}
            </div>
          );
        })}
      </div>}

      {/* Header + Live Pinged/Responded Counter */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            {workOrderId} · {request.category} · QTY {request.quantity}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {request.title}
          </h1>
          <p className="mt-2 font-mono text-xs font-bold uppercase tracking-wider text-black">
            {pingedCount} {pingedCount === 1 ? "SHOP" : "SHOPS"} PINGED,{" "}
            {responses.length} RESPONDED
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/requests">
            <Button variant="outline" size="sm">
              MY REQUESTS
            </Button>
          </Link>
          {isRequester && request.status === "open" && (
            <Button variant="outline" size="sm" disabled={fulfilling || !!acceptingId} onClick={handleClose}>
              Cancel request
            </Button>
          )}
          {isRequester && request.status === "accepted" && (
            <Button
              variant="signal"
              size="sm"
              disabled={fulfilling}
              onClick={handleClose}
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              {fulfilling ? "UPDATING..." : "CONFIRM RECEIPT"}
            </Button>
          )}
        </div>
      </div>

      {/* Spec Sheet Table */}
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
                  <div className="border-r border-black bg-neutral-50 px-3 py-2 font-bold uppercase tracking-wider">
                    {k}
                  </div>
                  <div className="px-3 py-2">{String(v)}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Unlocked Contact + Dealer Address & Map Pin */}
      {contacts && counterpartyPhone && (
        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
              {delivery ? "SUPPLIER DELIVERY" : "BUYER PICKUP"} &amp; CONTACT · {workOrderId}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 font-mono text-xs">
                <p className="text-sm font-bold">{counterpartyOrg}</p>
                <p className="text-neutral-700">
                  CONTACT: <span className="font-bold">{counterpartyName}</span>
                </p>
                <p className="text-neutral-700">
                  PHONE:{" "}
                  <span className="font-bold text-black">
                    {counterpartyPhone}
                  </span>
                </p>
                <p className="text-neutral-700">
                  {delivery ? "Confirm your delivery gate and arrival time by phone." : "Pickup at "}
                  <span className="font-bold text-black">
                    {!delivery && (contacts.responder_address || contacts.responder_industrial_area)}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <a href={formatTelUrl(counterpartyPhone)}>
                    <Button variant="signal" size="sm">
                      <Phone className="mr-1.5 h-4 w-4" />
                      CALL
                    </Button>
                  </a>
                  <a
                    href={formatWhatsAppUrl(counterpartyPhone, waMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" variant="outline">
                      <MessageCircle className="mr-1.5 h-4 w-4" />
                      WHATSAPP
                    </Button>
                  </a>
                </div>
              </div>

              {/* Dealer Map Pin */}
              {dealerPin && (
                <div className="space-y-2">
                  <div className="relative h-36 w-full overflow-hidden border border-black bg-neutral-100">
                    <div
                      className="pointer-events-none absolute inset-0 opacity-40"
                      style={{
                        backgroundImage:
                          "linear-gradient(to right, #000 1px, transparent 1px), linear-gradient(to bottom, #000 1px, transparent 1px)",
                        backgroundSize: "28px 28px",
                      }}
                    />
                    <div
                      style={{
                        left: `${dealerPin.x}%`,
                        top: `${dealerPin.y}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-full"
                    >
                      <div className="flex h-7 w-7 items-center justify-center border border-black bg-[#FF5B00] text-white shadow-[2px_2px_0_#000]">
                        <MapPin className="h-4 w-4" />
                      </div>
                    </div>
                    <span className="absolute bottom-1.5 left-2 border border-black bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                      {contacts.responder_industrial_area}
                    </span>
                  </div>
                  <a
                    href={`https://maps.google.com/?q=${contacts.responder_lat},${contacts.responder_lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase underline"
                  >
                    OPEN IN GOOGLE MAPS
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="border border-black bg-neutral-100 p-3 font-mono text-xs font-bold">
          {error}
        </div>
      )}

      {/* Live Responses */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
            LIVE SHOP RESPONSES ({responses.length})
          </h2>
          <Badge variant="status">REALTIME</Badge>
        </div>

        {responses.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
                {!isRequester ? "No quote submitted." : request.status !== "open" ? "Request closed." :
                pingedCount ? `Waiting for responses from ${pingedCount} supplier(s).` :
                  "No active desks reached. Try a wider radius or call your usual contacts."}
              </p>
            </CardContent>
          </Card>
        ) : (
          responses.map((resp) => {
            const isAccepted =
              resp.status === "accepted" ||
              request.accepted_response_id === resp.id;
            const isDeclined = resp.status === "declined";

            return (
              <Card
                key={resp.id}
                className={cn(isDeclined && "opacity-60")}
              >
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold">
                        {resp.org_name}
                      </span>
                      <span className="font-mono text-xs text-neutral-600">
                        {resp.industrial_area} · {resp.distance_km} KM
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          isAccepted
                            ? "status"
                            : resp.status === "have_it"
                            ? "default"
                            : "muted"
                        }
                      >
                        {resp.status.replace("_", " ")}
                      </Badge>
                      {resp.mode && (
                        <Badge variant="outline">{resp.mode}</Badge>
                      )}
                    </div>

                    <p className="font-mono text-sm font-bold">
                      {resp.price !== null ? `₹${resp.price}` : "PRICE TBD"}
                      {resp.quantity !== null ? ` · QTY ${resp.quantity}` : ""}
                      {resp.eta_minutes !== null && resp.fulfillment
                        ? ` · ${resp.fulfillment === "pickup" ? "PICKUP READY" : "DELIVERED"} IN ${resp.eta_minutes} MIN FROM QUOTE`
                        : ""}
                    </p>
                    {resp.fulfillment && (
                      <p className="text-sm text-neutral-600">
                        {resp.fulfillment === "pickup" ? "Buyer arranges pickup" : "Supplier handles delivery"}
                        {" · Quoted "}{new Date(resp.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                      </p>
                    )}
                    {resp.note && (
                      <p className="font-mono text-xs text-neutral-600">
                        {resp.note}
                      </p>
                    )}
                  </div>

                  {isRequester &&
                    request.status === "open" &&
                    resp.status === "have_it" && (
                      resp.fulfillment ? (
                        <div className="max-w-xs space-y-2">
                          <label className="flex items-start gap-2 text-sm">
                            <input type="checkbox" className="mt-1" checked={reviewed === resp.id + resp.created_at}
                              onChange={(e) => setReviewed(e.target.checked ? resp.id + resp.created_at : "")} />
                            I checked the part against our records and reviewed the handoff terms.
                          </label>
                          <Button variant="signal" size="sm"
                            disabled={!!acceptingId || fulfilling || reviewed !== resp.id + resp.created_at}
                            onClick={() => handleAccept(resp)}>
                            {acceptingId === resp.id ? "Accepting..." : resp.fulfillment === "pickup" ? "Accept pickup" : "Accept delivery"}
                          </Button>
                        </div>
                      ) : <p>Supplier must refresh this quote with handoff details.</p>
                    )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
