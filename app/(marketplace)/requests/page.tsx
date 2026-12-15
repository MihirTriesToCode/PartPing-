"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatWorkOrderId } from "@/lib/draft-request";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface MyRequestRow {
  id: string;
  title: string;
  category: string;
  quantity: number;
  urgency: string;
  status: string;
  created_at: string;
}

export default function MyRequestsPage() {
  const [requests, setRequests] = useState<MyRequestRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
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

        if (!org?.id) return;

        const { data } = await supabase
          .from("requests")
          .select("id, title, category, quantity, urgency, status, created_at")
          .eq("requester_org_id", org.id)
          .order("created_at", { ascending: false });

        setRequests((data ?? []) as MyRequestRow[]);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            WORK ORDER HISTORY
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            My requests
          </h1>
        </div>
        <Link href="/need-a-part">
          <Button variant="signal" size="sm">
            NEW PING
          </Button>
        </Link>
      </div>

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          LOADING WORK ORDERS...
        </p>
      ) : requests.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 py-10 text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-600">
              YOU HAVEN&apos;T SENT ANY PART REQUESTS YET.
            </p>
            <Link href="/need-a-part">
              <Button variant="signal" size="sm">
                SNAP OR PING A PART
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Link key={req.id} href={`/requests/${req.id}`} className="block">
              <Card className="transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#000]">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-500">
                      {formatWorkOrderId(req.id)} · {req.category} · QTY{" "}
                      {req.quantity}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {req.urgency === "critical" && (
                        <Badge variant="status">CRITICAL</Badge>
                      )}
                      <Badge variant="default">{req.status}</Badge>
                    </div>
                  </div>
                  <CardTitle className="pt-1 text-lg font-bold">
                    {req.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="py-2 font-mono text-[11px] uppercase text-neutral-500">
                  CREATED {new Date(req.created_at).toLocaleString()} → VIEW
                  RESPONSES
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
