import { serverEnv } from "@/lib/env";

export interface PartVisionIdentification {
  partName: string;
  category: string;
  specs: string[];
  confidence: "high" | "medium" | "low";
}

/**
 * Server-only Gemini Vision helper stub.
 * Will call Gemini API with `serverEnv.geminiApiKey` in Phase 4.
 */
export async function identifySparePartFromImage(
  _imageBase64: string,
  _mimeType: string
): Promise<PartVisionIdentification> {
  // Ensures key is only ever read on the server.
  void serverEnv.geminiApiKey;

  throw new Error(
    "Gemini Vision identification is not implemented yet (Phase 4)."
  );
}
