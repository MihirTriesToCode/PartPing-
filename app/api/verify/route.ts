import { NextResponse, type NextRequest } from "next/server";
import {
  verifyPartAgainstSpec,
  VisionApiError,
} from "@/lib/gemini/vision";
import { createClient } from "@/lib/supabase/server";
import { createServerAdminClient } from "@/lib/supabase/server-admin";
import type { Json } from "@/lib/supabase/types";

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      requestId?: string;
      photoPath?: string;
    };

    const requestId =
      typeof body.requestId === "string" ? body.requestId.trim() : "";
    const photoPath =
      typeof body.photoPath === "string" ? body.photoPath.trim() : "";

    if (!requestId || !photoPath) {
      return NextResponse.json(
        { error: "requestId and photoPath are required." },
        { status: 400 }
      );
    }

    if (!photoPath.startsWith("part-photos/")) {
      return NextResponse.json(
        { error: "Invalid photoPath." },
        { status: 400 }
      );
    }

    const objectPath = photoPath.slice("part-photos/".length);
    if (!objectPath) {
      return NextResponse.json(
        { error: "Invalid photoPath." },
        { status: 400 }
      );
    }

    // Check caller is a target of the request via get_my_incoming (session-scoped)
    const { data: incoming, error: incomingErr } =
      await supabase.rpc("get_my_incoming");

    if (incomingErr || !incoming) {
      return NextResponse.json(
        { error: "Could not verify request access." },
        { status: 403 }
      );
    }

    const matchedIncoming = incoming.find(
      (item) => item.request_id === requestId
    );

    if (!matchedIncoming) {
      return NextResponse.json(
        { error: "Not authorized to verify this request." },
        { status: 403 }
      );
    }

    // Always derive caller's own response from (requestId, current_org_id())
    const { data: myOrgId } = await supabase.rpc("current_org_id");
    if (!myOrgId) {
      return NextResponse.json(
        { error: "Organization onboarding required." },
        { status: 403 }
      );
    }

    const admin = createServerAdminClient();
    const { data: myResp } = await admin
      .from("responses")
      .select("id")
      .eq("request_id", requestId)
      .eq("org_id", myOrgId)
      .maybeSingle();

    if (!myResp?.id) {
      return NextResponse.json(
        { error: "Submit your response before attaching verification." },
        { status: 404 }
      );
    }

    // Download private image via service-role client
    const { data: blob, error: dlErr } = await admin.storage
      .from("part-photos")
      .download(objectPath);

    if (dlErr || !blob) {
      return NextResponse.json(
        { error: "Verification photo not found." },
        { status: 404 }
      );
    }

    const imageBuffer = Buffer.from(await blob.arrayBuffer());
    const result = await verifyPartAgainstSpec(
      imageBuffer.toString("base64"),
      blob.type || "image/jpeg",
      {
        title: matchedIncoming.title,
        category: matchedIncoming.category,
        specs: matchedIncoming.specs,
        quantity: matchedIncoming.quantity,
      }
    );

    await admin.rpc("attach_verification", {
      p_response_id: myResp.id,
      p_path: photoPath,
      p_result: result as unknown as Json,
    });

    // Return ONLY the verification summary (never the photo URL/path)
    return NextResponse.json({
      match: result.match,
      condition: result.condition,
      confidence: result.confidence,
    });
  } catch (err) {
    if (err instanceof VisionApiError) {
      return NextResponse.json(
        { error: err.publicMessage },
        { status: err.status }
      );
    }
    console.error("[/api/verify] Unexpected error:", err);
    return NextResponse.json(
      { error: "Verification unavailable." },
      { status: 500 }
    );
  }
}
