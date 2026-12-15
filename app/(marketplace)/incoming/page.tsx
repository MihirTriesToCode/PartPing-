"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { ResponseMode } from "@/lib/supabase/types";
import { formatWorkOrderId } from "@/lib/draft-request";
import { AuthGateSheet } from "@/components/auth/auth-gate-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface IncomingTarget {
  id: string;
  match_reason: string;
  request_id: string;
  requests: {
    id: string;
    title: string;
    category: string;
    quantity: number;
    urgency: string;
    status: string;
  } | null;
}

export default function IncomingPage() {
  const [orgId, setOrgId] = useState<string | null>(null);
  const [targets, setTargets] = useState<IncomingTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const [priceByReq, setPriceByReq] = useState<Record<string, string>>({});
  const [etaByReq, setEtaByReq] = useState<Record<string, string>>({});
  const [modeByReq, setModeByReq] = useState<Record<string, ResponseMode>>({});
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadIncoming = useCallback(async () => {
    setLoading(true);
    setError(null);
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
        setOrgId(null);
        setNeedsOnboarding(true);
        return;
      }

      setOrgId(org.id);
      setNeedsOnboarding(false);

      const { data } = await supabase
        .from("request_targets")
        .select(
          "id, match_reason, request_id, requests(id, title, category, quantity, urgency, status)"
        )
        .eq("org_id", org.id)
        .order("created_at", { ascending: false });

      setTargets((data ?? []) as unknown as IncomingTarget[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load incoming pings."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIncoming();
  }, [loadIncoming]);

  async function handleRespond(
    requestId: string,
    status: "have_it" | "cant_help",
    defaultQty: number
  ) {
    if (!orgId) {
      setNeedsOnboarding(true);
      return;
    }

    setRespondingId(requestId);
    setError(null);
    try {
      const supabase = createClient();
      const priceNum = Number(priceByReq[requestId]);
      const etaNum = Number(etaByReq[requestId]);

      const { error: upsertErr } = await supabase.from("responses").upsert(
        {
          request_id: requestId,
          org_id: orgId,
          status,
          price:
            status === "have_it" && !Number.isNaN(priceNum) && priceNum > 0
              ? priceNum
              : null,
          quantity: status === "have_it" ? defaultQty : null,
          mode: status === "have_it" ? modeByReq[requestId] ?? "sell" : null,
          eta_minutes:
            status === "have_it" && !Number.isNaN(etaNum) && etaNum > 0
              ? etaNum
              : 30,
        },
        { onConflict: "request_id,org_id" }
      );

      if (upsertErr) throw upsertErr;
      await loadIncoming();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit response."
      );
    } finally {
      setRespondingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-black pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
          DISPATCH QUEUE
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
          Incoming
        </h1>
      </div>

      {error && (
        <div className="border border-black bg-neutral-100 p-3 font-mono text-xs font-bold">
          {error}
        </div>
      )}

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          LOADING INCOMING WORK ORDERS...
        </p>
      ) : targets.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 py-10 text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
              NO INCOMING WORK ORDERS YET.
            </p>
            <div>
              <Link href="/my-stock">
                <Button size="sm">ADD STOCK TO GET MATCHED</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {targets.map((target) => {
            const req = target.requests;
            if (!req) return null;
            const workOrderId = formatWorkOrderId(req.id);

            return (
              <Card key={target.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
                        {workOrderId} · {req.category} · QTY {req.quantity}
                      </p>
                      <CardTitle className="mt-1 text-xl font-bold">
                        {req.title}
                      </CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      {req.urgency === "critical" && (
                        <Badge variant="status">CRITICAL</Badge>
                      )}
                      <Badge variant="outline">{target.match_reason}</Badge>
                      <Badge variant="default">{req.status}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {req.status === "open" ? (
                    <>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Input
                          type="number"
                          placeholder="PRICE (₹)"
                          value={priceByReq[req.id] ?? ""}
                          onChange={(e) =>
                            setPriceByReq((p) => ({
                              ...p,
                              [req.id]: e.target.value,
                            }))
                          }
                        />
                        <Input
                          type="number"
                          placeholder="ETA (MINS)"
                          value={etaByReq[req.id] ?? ""}
                          onChange={(e) =>
                            setEtaByReq((p) => ({
                              ...p,
                              [req.id]: e.target.value,
                            }))
                          }
                        />
                        <select
                          value={modeByReq[req.id] ?? "sell"}
                          onChange={(e) =>
                            setModeByReq((p) => ({
                              ...p,
                              [req.id]: e.target.value as ResponseMode,
                            }))
                          }
                          className="flex h-10 w-full rounded-[2px] border border-black bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-black"
                        >
                          <option value="sell">SELL</option>
                          <option value="lend">LEND</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="signal"
                          size="sm"
                          disabled={respondingId === req.id}
                          onClick={() =>
                            handleRespond(req.id, "have_it", req.quantity)
                          }
                        >
                          I HAVE IT
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={respondingId === req.id}
                          onClick={() =>
                            handleRespond(req.id, "cant_help", req.quantity)
                          }
                        >
                          CAN&apos;T HELP
                        </Button>
                      </div>
                    </>
                  ) : (
                    <Link href={`/requests/${req.id}`}>
                      <Button size="sm" variant="outline">
                        OPEN {workOrderId} &amp; CONTACT
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AuthGateSheet
        open={needsOnboarding}
        initialStep="onboarding"
        redirectPath="/incoming"
        onClose={() => setNeedsOnboarding(false)}
        onReady={() => {
          void loadIncoming();
        }}
      />
    </div>
  );
}
