import { NextResponse, type NextRequest } from "next/server";
import { createServerAdminClient } from "@/lib/supabase/server-admin";
import { checkIpRateLimit, getClientIp } from "@/lib/utils/rate-limit";

function clampRadiusKm(raw: number): 5 | 10 | 25 {
  if (raw === 5 || raw === 10 || raw === 25) return raw;
  if (!Number.isFinite(raw)) return 10;
  if (raw <= 7) return 5;
  if (raw <= 17) return 10;
  return 25;
}

export async function GET(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const { allowed, retryAfterSeconds } = checkIpRateLimit(
      "reach-preview",
      ip,
      20,
      60 * 1000
    );

    if (!allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? "";
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    const radius = clampRadiusKm(Number(searchParams.get("radius") ?? 10));
    const query = searchParams.get("query") || null;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ band: "none" });
    }

    const admin = createServerAdminClient();
    const { data, error } = await admin.rpc("get_request_reach", {
      p_category: category,
      p_lat: lat,
      p_lng: lng,
      p_radius: radius,
      p_query: query,
    });

    if (error || !data) {
      return NextResponse.json({ band: "none" });
    }

    return NextResponse.json({ band: data });
  } catch (err) {
    console.error("[/api/reach] Error:", err);
    return NextResponse.json({ band: "none" });
  }
}
