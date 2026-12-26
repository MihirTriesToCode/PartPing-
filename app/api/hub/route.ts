import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createServerAdminClient } from "@/lib/supabase/server-admin";
import { checkIpRateLimit, getClientIp } from "@/lib/utils/rate-limit";

function safePinEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const { allowed, retryAfterSeconds } = checkIpRateLimit(
      "hub",
      ip,
      10,
      15 * 60 * 1000
    );

    if (!allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please retry later." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }

    const expectedPin = process.env.HUB_PIN?.trim();
    if (!expectedPin) {
      return NextResponse.json(
        { error: "HUB_PIN is not configured on the server." },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      pin?: string;
      code?: string;
      kind?: string;
    };

    const providedPin = String(body.pin ?? "").trim();
    if (!providedPin || !safePinEquals(providedPin, expectedPin)) {
      await new Promise((r) => setTimeout(r, 300));
      return NextResponse.json({ error: "Invalid PIN." }, { status: 401 });
    }

    const code = String(body.code ?? "").trim();
    const kind =
      body.kind === "dropoff" || body.kind === "collect" ? body.kind : null;

    if (!/^\d{6}$/.test(code) || !kind) {
      return NextResponse.json(
        {
          error: "Enter a 6-digit order code and action (dropoff or collect).",
        },
        { status: 400 }
      );
    }

    const admin = createServerAdminClient();
    const { data: orderId, error } = await admin.rpc("hub_advance_order", {
      p_code: code,
      p_kind: kind,
    });

    if (error) {
      return NextResponse.json(
        { error: "No matching order found for that code and action." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      orderId,
      status: kind === "dropoff" ? "at_hub" : "collected",
    });
  } catch (err) {
    console.error("[/api/hub] Error:", err);
    return NextResponse.json(
      { error: "Hub operation failed." },
      { status: 500 }
    );
  }
}
