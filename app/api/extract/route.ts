import { NextResponse, type NextRequest } from "next/server";
import {
  identifySparePartFromImage,
  VisionApiError,
} from "@/lib/gemini/vision";
import { createClient } from "@/lib/supabase/server";

// Basic in-memory IP rate limit for anonymous users: 10 requests / 15 minutes
const ANON_WINDOW_MS = 15 * 60 * 1000;
const ANON_MAX_REQUESTS = 10;

const anonHits = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

function checkAnonRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = anonHits.get(ip);

  if (!entry || now > entry.resetAt) {
    anonHits.set(ip, { count: 1, resetAt: now + ANON_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= ANON_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function POST(request: NextRequest) {
  try {
    let isAuthenticated = false;
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isAuthenticated = Boolean(user);
    } catch {
      isAuthenticated = false;
    }

    if (!isAuthenticated) {
      const ip = getClientIp(request);
      const { allowed, retryAfterSeconds } = checkAnonRateLimit(ip);
      if (!allowed) {
        return NextResponse.json(
          {
            error:
              "Anonymous extraction limit reached. Sign in to continue or retry shortly.",
          },
          {
            status: 429,
            headers: { "Retry-After": String(retryAfterSeconds) },
          }
        );
      }
    }

    const body = (await request.json()) as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!body.imageBase64 || !body.mimeType) {
      return NextResponse.json(
        { error: "imageBase64 and mimeType are required." },
        { status: 400 }
      );
    }

    // Explicit opt-in demo mock only
    if (process.env.DEMO_MOCK_VISION === "true") {
      return NextResponse.json({
        is_industrial_part: true,
        multiple_items: false,
        name: "SKF Deep Groove Bearing 6205-2RS1",
        category: "Bearings",
        specs: {
          brand: "SKF",
          model: "6205-2RS1",
          bore_mm: "25",
          od_mm: "52",
          seal_type: "2RS1",
        },
        keywords: ["SKF", "6205", "bearing", "25mm"],
        confidence: 0.85,
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.startsWith("your-")) {
      return NextResponse.json(
        {
          error:
            "Photo identification isn't configured; enter details manually",
        },
        { status: 503 }
      );
    }

    const result = await identifySparePartFromImage(
      body.imageBase64,
      body.mimeType
    );

    if (!result.is_industrial_part) {
      return NextResponse.json({ error: "not_a_part" }, { status: 422 });
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof VisionApiError) {
      return NextResponse.json(
        { error: err.publicMessage },
        { status: err.status }
      );
    }

    console.error("[/api/extract] Unexpected error:", err);
    return NextResponse.json(
      { error: "AUTO-IDENTIFY IS UNAVAILABLE" },
      { status: 500 }
    );
  }
}
