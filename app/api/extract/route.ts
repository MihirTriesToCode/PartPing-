import { NextResponse, type NextRequest } from "next/server";
import { identifySparePartFromImage } from "@/lib/gemini/vision";
import { createClient } from "@/lib/supabase/server";
import { getFirebaseSessionFromCookies } from "@/lib/firebase/server";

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
      const firebaseSession = await getFirebaseSessionFromCookies();
      isAuthenticated = Boolean(firebaseSession);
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

    // Graceful dev fallback when GEMINI_API_KEY is still a placeholder
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.startsWith("your-")) {
      return NextResponse.json({
        name: "SKF 6205-2RS1 Deep Groove Ball Bearing",
        category: "Bearings",
        specs: {
          brand: "SKF",
          model: "6205-2RS1",
          size: "25x52x15mm",
          material: "Chrome Steel",
        },
        keywords: ["SKF", "6205", "bearing", "25mm"],
        confidence: 0.82,
      });
    }

    const result = await identifySparePartFromImage(
      body.imageBase64,
      body.mimeType
    );

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to identify part from image.",
      },
      { status: 500 }
    );
  }
}
