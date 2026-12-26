import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { createServerAdminClient } from "@/lib/supabase/server-admin";
import { checkIpRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_DIMENSION = 1280;
const UPLOAD_WINDOW_MS = 15 * 60 * 1000;
const UPLOAD_MAX_PER_WINDOW = 20;

function detectImageType(buf: Buffer): "jpeg" | "png" | "webp" | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const { allowed, retryAfterSeconds } = checkIpRateLimit(
      "photo-upload",
      ip,
      UPLOAD_MAX_PER_WINDOW,
      UPLOAD_WINDOW_MS
    );

    if (!allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please retry shortly." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }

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

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Multipart image field 'file' is required." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 4 MB." },
        { status: 400 }
      );
    }

    const allowedMime = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowedMime.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are allowed." },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageType(inputBuffer);
    if (!detected) {
      return NextResponse.json(
        { error: "Invalid image file signature." },
        { status: 400 }
      );
    }

    // Re-encode with sharp to strip ALL EXIF/GPS/metadata and cap at 1280px
    const cleanBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({
        width: MAX_DIMENSION,
        height: MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();

    const bucket = isAuthenticated ? "part-photos" : "drafts";
    const fileName = `${randomUUID()}.jpg`;
    const admin = createServerAdminClient();

    const { error: uploadError } = await admin.storage
      .from(bucket)
      .upload(fileName, cleanBuffer, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      console.error("[/api/photo/upload] Storage upload failed:", uploadError);
      return NextResponse.json(
        { error: "Could not store image." },
        { status: 500 }
      );
    }

    return NextResponse.json({ path: `${bucket}/${fileName}` });
  } catch (err) {
    console.error("[/api/photo/upload] Unexpected error:", err);
    return NextResponse.json(
      { error: "Could not process image." },
      { status: 500 }
    );
  }
}
