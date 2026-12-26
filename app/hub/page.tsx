"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export default function HubPage() {
  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"dropoff" | "collect">("dropoff");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: pin.trim(),
          code: code.trim(),
          kind,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not advance order.");
        return;
      }

      setMessage(
        kind === "dropoff"
          ? "DROP-OFF RECORDED. ORDER STATUS: AT_HUB."
          : "COLLECTION CONFIRMED. ORDER STATUS: COLLECTED & PAYMENT RELEASED."
      );
      setCode("");
    } catch {
      setError("Network error while contacting hub endpoint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="border-b border-black pb-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            PARTPING RELAY DESK
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Hub Terminal
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-xs font-bold uppercase tracking-widest">
              SCAN / ENTER 6-DIGIT HANDOFF CODE
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="hub-pin">STAFF PIN</Label>
                <Input
                  id="hub-pin"
                  type="password"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter HUB_PIN"
                />
              </div>

              <div className="space-y-1.5">
                <Label>ACTION</Label>
                <div className="grid grid-cols-2 border border-black">
                  <button
                    type="button"
                    onClick={() => setKind("dropoff")}
                    className={cn(
                      "border-r border-black py-2.5 font-mono text-xs font-bold uppercase tracking-wider",
                      kind === "dropoff"
                        ? "bg-black text-white"
                        : "bg-card text-black hover:bg-muted"
                    )}
                  >
                    DROP-OFF RECEIVED
                  </button>
                  <button
                    type="button"
                    onClick={() => setKind("collect")}
                    className={cn(
                      "py-2.5 font-mono text-xs font-bold uppercase tracking-wider",
                      kind === "collect"
                        ? "bg-black text-white"
                        : "bg-card text-black hover:bg-muted"
                    )}
                  >
                    COLLECTED
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hub-code">6-DIGIT ORDER CODE</Label>
                <Input
                  id="hub-code"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  className="text-center text-lg font-bold tracking-[0.3em]"
                />
              </div>

              {error && (
                <div className="border border-black bg-muted p-3 font-mono text-xs font-bold">
                  {error}
                </div>
              )}

              {message && (
                <div className="border border-black bg-[#FF5B00]/10 p-3 font-mono text-xs font-bold">
                  {message}
                </div>
              )}

              <Button
                type="submit"
                variant="signal"
                size="lg"
                className="w-full"
                disabled={loading}
              >
                {loading ? "PROCESSING..." : "SUBMIT HANDOFF"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
