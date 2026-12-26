import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServerAdminClient } from "@/lib/supabase/server-admin";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
};

function parseBucketAndObject(rawPath: string): {
  bucket: string;
  objectPath: string;
} {
  const cleaned = rawPath.trim().replace(/^\/+/, "");
  if (cleaned.startsWith("part-photos/")) {
    return {
      bucket: "part-photos",
      objectPath: cleaned.slice("part-photos/".length),
    };
  }
  if (cleaned.startsWith("drafts/")) {
    return {
      bucket: "drafts",
      objectPath: cleaned.slice("drafts/".length),
    };
  }
  return { bucket: "part-photos", objectPath: cleaned };
}

export async function GET(
  _request: NextRequest,
  context: { params: { requestId: string } }
) {
  try {
    const requestId = context.params.requestId;
    if (!requestId) {
      return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
    }

    const { data: photoPath, error } = await supabase.rpc(
      "can_view_request_photo",
      { p_request_id: requestId }
    );

    if (error || !photoPath || typeof photoPath !== "string") {
      return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
    }

    // Never redirect to a permanent external URL stored from legacy rows
    if (/^https?:\/\//i.test(photoPath)) {
      return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
    }

    const { bucket, objectPath } = parseBucketAndObject(photoPath);
    if (!objectPath) {
      return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
    }

    const admin = createServerAdminClient();
    const { data: signed, error: signErr } = await admin.storage
      .from(bucket)
      .createSignedUrl(objectPath, 60);

    if (signErr || !signed?.signedUrl) {
      return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
    }

    return NextResponse.redirect(signed.signedUrl, {
      status: 302,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    console.error("[/api/photo/[requestId]] Error:", err);
    return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
  }
}
