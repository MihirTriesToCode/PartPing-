"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { MessageCircle, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatWorkOrderId } from "@/lib/draft-request";
import { formatTelUrl, formatWhatsAppUrl } from "@/lib/utils/phone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
  org_id: string;
  status: "have_it" | "cant_help";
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
  const [contacts, setContacts] = useState<AcceptedContact | null>(null);
  const [myOrgId, setMyOrgId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: org } = await supabase
          .from("organizations")
          .select("id")
          .eq("owner_id", user.id)
          .maybeSingle();
        setMyOrgId(org?.id ?? null);
      }

      const { data: reqData, error: reqErr } = await supabase
        .from("requests")
        .select(
          "id, title, category, specs, quantity, urgency, status, radius_km, accepted_response_id, requester_org_id, created_at"
        )
        .eq("id", requestId)
        .single();

      if (reqErr) throw reqErr;
      setRequest(reqData as RequestDetail);

      const { data: respData } = await supabase
        .from("responses")
        .select(
          "id, org_id, status, price, quantity, mode, eta_minutes, note, created_at"
        )
        .eq("request_id", requestId)
        .order("created_at", { ascending: false });

      setResponses((respData ?? []) as ResponseRow[]);

      if (reqData.status === "accepted" || reqData.status === "fulfilled") {
        const { data: contactRows } = await supabase.rpc(
          "get_accepted_contacts",
          { p_request_id: requestId }
        );
        if (contactRows && contactRows.length > 0) {
          setContacts(contactRows[0]);
        }
      } else {
        setContacts(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load request details."
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAccept(responseId: string) {
    if (!request) return;
    setAcceptingId(responseId);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("requests")
        .update({
          status: "accepted",
          accepted_response_id: responseId,
        })
        .eq("id", request.id);

      if (updateErr) throw updateErr;
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not accept response."
      );
    } finally {
      setAcceptingId(null);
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
          <Link href="/need-a-part">
            <Button size="sm">NEW WORK ORDER</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const workOrderId = formatWorkOrderId(request.id);
  const isRequester = myOrgId === request.requester_org_id;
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
          {formatElapsed(request.created_at, nowMs)}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            {workOrderId} · {request.category} · QTY {request.quantity}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {request.title}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {request.urgency === "critical" && (
            <Badge variant="status">CRITICAL</Badge>
          )}
          <Badge variant="default">{request.status}</Badge>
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

      {/* Unlocked Contact Card */}
      {contacts && counterpartyPhone && (
        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
              CONTACT UNLOCKED · {workOrderId}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="font-mono text-sm">
              <p className="font-bold">{counterpartyOrg}</p>
              <p className="text-neutral-600">
                {counterpartyName} ·{" "}
                <span className="font-bold text-black">
                  {counterpartyPhone}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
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
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="border border-black bg-neutral-100 p-3 font-mono text-xs font-bold">
          {error}
        </div>
      )}

      {/* Responses */}
      <div className="space-y-3">
        <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
          SHOP RESPONSES ({responses.length})
        </h2>

        {responses.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
                NO SHOP RESPONSES YET. CONTACT DETAILS STAY HIDDEN UNTIL YOU
                ACCEPT A QUOTE.
              </p>
            </CardContent>
          </Card>
        ) : (
          responses.map((resp) => {
            const isAccepted = request.accepted_response_id === resp.id;
            return (
              <Card key={resp.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          resp.status === "have_it" ? "status" : "muted"
                        }
                      >
                        {resp.status === "have_it" ? "HAVE IT" : "CAN'T HELP"}
                      </Badge>
                      {isAccepted && <Badge variant="default">ACCEPTED</Badge>}
                      {resp.mode && (
                        <Badge variant="outline">{resp.mode}</Badge>
                      )}
                    </div>
                    <p className="font-mono text-sm font-bold">
                      {resp.price !== null ? `₹${resp.price}` : "PRICE TBD"}
                      {resp.quantity !== null ? ` · QTY ${resp.quantity}` : ""}
                      {resp.eta_minutes !== null
                        ? ` · ETA ${resp.eta_minutes} MIN`
                        : ""}
                    </p>
                    {resp.note && (
                      <p className="font-mono text-xs text-neutral-600">
                        {resp.note}
                      </p>
                    )}
                  </div>

                  {isRequester &&
                    request.status === "open" &&
                    resp.status === "have_it" && (
                      <Button
                        variant="signal"
                        size="sm"
                        disabled={acceptingId === resp.id}
                        onClick={() => handleAccept(resp.id)}
                      >
                        {acceptingId === resp.id ? "ACCEPTING..." : "ACCEPT"}
                      </Button>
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
