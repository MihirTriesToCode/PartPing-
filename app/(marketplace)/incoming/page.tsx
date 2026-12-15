"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatWorkOrderId } from "@/lib/draft-request";
import { AuthGateSheet } from "@/components/auth/auth-gate-sheet";
import {
  HaveItSheet,
  type IncomingTargetItem,
} from "@/components/incoming/have-it-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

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

const URGENCY_RANK: Record<string, number> = {
  critical: 0,
  today: 1,
  this_week: 2,
};

function sortTargets(list: IncomingTargetItem[]): IncomingTargetItem[] {
  return [...list].sort((a, b) => {
    const uDiff =
      (URGENCY_RANK[a.urgency] ?? 2) - (URGENCY_RANK[b.urgency] ?? 2);
    if (uDiff !== 0) return uDiff;
    return (
      new Date(b.request_created_at).getTime() -
      new Date(a.request_created_at).getTime()
    );
  });
}

export default function IncomingPage() {
  const [orgId, setOrgId] = useState<string | null>(null);
  const [targets, setTargets] = useState<IncomingTargetItem[]>([]);
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(new Set());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const [activeHaveIt, setActiveHaveIt] = useState<IncomingTargetItem | null>(
    null
  );
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Live 1s urgency timer
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const markUnseenAsSeen = useCallback(
    async (items: IncomingTargetItem[], currentOrgId: string) => {
      const unseenIds = items
        .filter((item) => !item.seen_at)
        .map((item) => item.target_id);

      if (unseenIds.length === 0) return;

      const supabase = createClient();
      await supabase
        .from("request_targets")
        .update({ seen_at: new Date().toISOString() })
        .eq("org_id", currentOrgId)
        .in("id", unseenIds);
    },
    []
  );

  const loadIncoming = useCallback(
    async (highlightNew = false) => {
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

        const { data, error: rpcErr } = await supabase.rpc(
          "get_incoming_targets",
          { p_org_id: org.id }
        );

        if (rpcErr) throw rpcErr;

        const nextList = sortTargets((data ?? []) as IncomingTargetItem[]);

        if (highlightNew) {
          setTargets((prev) => {
            const prevIds = new Set(prev.map((p) => p.target_id));
            const addedIds = nextList
              .filter((item) => !prevIds.has(item.target_id))
              .map((item) => item.target_id);

            if (addedIds.length > 0) {
              setHighlightedIds(
                (curr) => new Set([...Array.from(curr), ...addedIds])
              );
              setTimeout(() => {
                setHighlightedIds((curr) => {
                  const copy = new Set(curr);
                  addedIds.forEach((id) => copy.delete(id));
                  return copy;
                });
              }, 4500);
            }
            return nextList;
          });
        } else {
          setTargets(nextList);
        }

        void markUnseenAsSeen(nextList, org.id);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load incoming pings."
        );
      } finally {
        setLoading(false);
      }
    },
    [markUnseenAsSeen]
  );

  useEffect(() => {
    void loadIncoming(false);
  }, [loadIncoming]);

  // Supabase Realtime subscription for new request_targets & request updates
  useEffect(() => {
    if (!orgId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`incoming-targets-${orgId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "request_targets",
          filter: `org_id=eq.${orgId}`,
        },
        () => {
          void loadIncoming(true);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "requests",
        },
        () => {
          void loadIncoming(false);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orgId, loadIncoming]);

  async function handleCantHelp(requestId: string) {
    if (!orgId) {
      setNeedsOnboarding(true);
      return;
    }

    setDecliningId(requestId);
    setError(null);
    try {
      const supabase = createClient();
      const { error: replyError } = await supabase.rpc("reply_to_ping", {
        p_request: requestId, p_org: orgId, p_status: "cant_help",
        p_price: null, p_mode: null, p_method: null, p_eta: null, p_note: null, p_checked: false,
      });
      if (replyError) throw new Error(replyError.message);
      await loadIncoming(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update response."
      );
    } finally {
      setDecliningId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            REALTIME DISPATCH QUEUE
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            Incoming
          </h1>
        </div>
        <Badge variant="status">LIVE</Badge>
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
            const workOrderId = formatWorkOrderId(target.request_id);
            const isHighlighted = highlightedIds.has(target.target_id);
            const specEntries = Object.entries(target.specs ?? {});

            return (
              <Card
                key={target.target_id}
                className={cn(
                  "transition-colors duration-700",
                  isHighlighted && "border-l-4 border-l-[#FF5B00] bg-[#FF5B00]/5"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
                        <span>{workOrderId}</span>
                        <span>·</span>
                        <span>{target.distance_km} KM</span>
                        <span>·</span>
                        <span>{target.requester_area}</span>
                        <span>·</span>
                        <span className="text-black">
                          {formatElapsed(target.request_created_at, nowMs)}
                        </span>
                      </div>
                      <CardTitle className="mt-1 text-xl font-bold">
                        {target.title}
                      </CardTitle>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {target.urgency === "critical" && (
                        <Badge variant="status">CRITICAL</Badge>
                      )}
                      <Badge
                        variant={
                          target.match_reason === "stock_match"
                            ? "default"
                            : "outline"
                        }
                      >
                        {target.match_reason === "stock_match"
                          ? "STOCK MATCH"
                          : "NEARBY PING"}
                      </Badge>
                      <Badge variant="muted">{target.status}</Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Photo + Specs Row */}
                  <div className="flex flex-col gap-3 sm:flex-row">
                    {target.photo_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={target.photo_url}
                        alt={target.title}
                        className="h-24 w-24 shrink-0 border border-black object-cover"
                      />
                    )}
                    <div className="flex-1 border border-black">
                      <div className="grid grid-cols-2 divide-x divide-y divide-neutral-200 font-mono text-xs">
                        <div className="bg-neutral-50 px-2.5 py-1.5 font-bold uppercase">
                          CATEGORY: {target.category}
                        </div>
                        <div className="bg-neutral-50 px-2.5 py-1.5 font-bold uppercase">
                          QTY NEEDED: {target.quantity}
                        </div>
                        {specEntries.map(([k, v]) => (
                          <div key={k} className="px-2.5 py-1.5">
                            <span className="uppercase text-neutral-500">
                              {k}:{" "}
                            </span>
                            <span className="font-bold">{String(v)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  {target.status === "open" ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="signal"
                          size="sm"
                          onClick={() => setActiveHaveIt(target)}
                        >
                          HAVE IT
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={decliningId === target.request_id}
                          onClick={() => handleCantHelp(target.request_id)}
                        >
                          {decliningId === target.request_id
                            ? "SAVING..."
                            : "CAN'T HELP"}
                        </Button>
                      </div>

                      {target.my_response_status && (
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                          YOU RESPONDED:{" "}
                          {target.my_response_status.replace("_", " ")}
                          {target.my_response_price !== null
                            ? ` · ₹${target.my_response_price}`
                            : ""}
                        </span>
                      )}
                    </div>
                  ) : (
                    <Link href={`/requests/${target.request_id}`}>
                      <Button size="sm" variant="outline">
                        OPEN {workOrderId} {target.status === "accepted" && target.my_response_status === "accepted" && "& CONTACT"}
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <HaveItSheet
        target={activeHaveIt}
        orgId={orgId}
        onClose={() => setActiveHaveIt(null)}
        onSubmitted={() => {
          void loadIncoming(false);
        }}
      />

      <AuthGateSheet
        open={needsOnboarding}
        initialStep="onboarding"
        redirectPath="/incoming"
        onClose={() => setNeedsOnboarding(false)}
        onReady={() => {
          void loadIncoming(false);
        }}
      />
    </div>
  );
}
