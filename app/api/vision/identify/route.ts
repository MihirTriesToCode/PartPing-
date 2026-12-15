import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error: "Not implemented yet. Gemini Vision endpoint is scheduled for Phase 4.",
    },
    { status: 501 }
  );
}
