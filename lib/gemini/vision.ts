import { serverEnv } from "@/lib/env";

export type VisionCategory =
  | "Bearings"
  | "Belts"
  | "Valves"
  | "Sensors"
  | "Motors"
  | "Fasteners"
  | "Electrical"
  | "Other";

export interface PartExtractionResult {
  is_industrial_part: boolean;
  multiple_items: boolean;
  name: string;
  category: VisionCategory;
  specs: Record<string, string>;
  keywords: string[];
  confidence: number;
}

export class VisionApiError extends Error {
  status: number;
  publicMessage: string;

  constructor(status: number, publicMessage: string, internalMessage?: string) {
    super(internalMessage ?? publicMessage);
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

const VALID_CATEGORIES = new Set<VisionCategory>([
  "Bearings",
  "Belts",
  "Valves",
  "Sensors",
  "Motors",
  "Fasteners",
  "Electrical",
  "Other",
]);

const VALID_THINKING_LEVELS = new Set(["minimal", "low", "medium", "high"]);

const CATEGORY_SPEC_KEYS: Record<VisionCategory, string[]> = {
  Bearings: ["brand", "model", "bore_mm", "od_mm", "seal_type"],
  Belts: ["profile", "length_mm", "length_in", "brand", "notes"],
  Valves: ["type", "port_size", "voltage"],
  Sensors: ["type", "range", "output"],
  Electrical: ["rating_a", "coil_voltage", "brand"],
  Motors: ["power_kw", "rpm", "brand"],
  Fasteners: ["size", "grade", "material"],
  Other: ["brand", "model", "size"],
};

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_industrial_part: { type: "BOOLEAN" },
    multiple_items: { type: "BOOLEAN" },
    name: { type: "STRING" },
    category: {
      type: "STRING",
      enum: [
        "Bearings",
        "Belts",
        "Valves",
        "Sensors",
        "Motors",
        "Fasteners",
        "Electrical",
        "Other",
      ],
    },
    specs: {
      type: "OBJECT",
      properties: {
        brand: { type: "STRING" },
        model: { type: "STRING" },
        bore_mm: { type: "STRING" },
        od_mm: { type: "STRING" },
        seal_type: { type: "STRING" },
        profile: { type: "STRING" },
        length_mm: { type: "STRING" },
        length_in: { type: "STRING" },
        notes: { type: "STRING" },
        type: { type: "STRING" },
        port_size: { type: "STRING" },
        voltage: { type: "STRING" },
        range: { type: "STRING" },
        output: { type: "STRING" },
        rating_a: { type: "STRING" },
        coil_voltage: { type: "STRING" },
        power_kw: { type: "STRING" },
        rpm: { type: "STRING" },
        size: { type: "STRING" },
        grade: { type: "STRING" },
        material: { type: "STRING" },
      },
    },
    keywords: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    confidence: { type: "NUMBER" },
  },
  required: [
    "is_industrial_part",
    "multiple_items",
    "name",
    "category",
    "specs",
    "keywords",
    "confidence",
  ],
};

const PROMPT = `You are an industrial spare-parts identifier for Nagpur MIDC/MIHAN.
Rules:
1. Read printed text, stamped markings, or nameplate codes first (e.g. "6205-2RS", "B-52", "LC1D25").
2. Fill "brand" and "model" ONLY if that exact text is actually visible in the photo. Never guess a brand from shape or color. You may infer part type/category from shape.
3. Never invent unseen values. Use "" for any field not clearly visible.
4. Format "name" as "{brand} {type} {key size or code}" with NO slashes (omit brand/code if not visible, e.g. "B-section V-belt" or "Poly-Grip B-section V-belt B46").
5. If the image is NOT an industrial spare part (e.g. sports ball, person, food, scenery, blank screen), set is_industrial_part=false, multiple_items=false, name="", confidence=0.
6. If multiple different parts are visible, identify the most prominent one and set multiple_items=true.
7. Populate specs for the chosen category:
   - Bearings: brand, model, bore_mm, od_mm, seal_type
   - Belts: profile (section letter only: A, B, C, SPA, SPB...), length_mm (pitch length in mm if printed, e.g. "1211"), length_in (inside length in inches if printed, e.g. "46"), brand, notes (raw printed code)
   - Valves: type, port_size, voltage
   - Sensors: type, range, output
   - Electrical: rating_a, coil_voltage, brand
   - Motors: power_kw, rpm, brand
   - Fasteners: size, grade, material
   - Other: brand, model, size
8. Return confidence 0.0 to 1.0.`;

const TIMEOUT_MS = 30_000;

function getConfiguredModel(): string {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
  if (/\s/.test(model) || /[A-Z]/.test(model)) {
    console.error(
      "GEMINI_MODEL must be a model ID like gemini-3.5-flash-lite, not a display name"
    );
  }
  return model;
}

// Validate GEMINI_MODEL at module startup
const CONFIGURED_MODEL = getConfiguredModel();

function getConfiguredThinkingLevel(): string | null {
  const raw = process.env.GEMINI_THINKING_LEVEL?.trim().toLowerCase();
  if (!raw) return null;
  return VALID_THINKING_LEVELS.has(raw) ? raw : null;
}

async function callGeminiOnce(
  model: string,
  apiKey: string,
  imageBase64: string,
  mimeType: string,
  thinkingLevel: string | null
): Promise<{ response: Response; elapsedMs: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const startedAt = Date.now();

  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    responseSchema: RESPONSE_SCHEMA,
    temperature: 0.1,
    maxOutputTokens: 600,
  };

  if (thinkingLevel) {
    generationConfig.thinkingConfig =
      model.includes("2.5") && thinkingLevel === "minimal"
        ? { thinkingBudget: 0 }
        : { thinkingLevel };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: PROMPT },
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
              ],
            },
          ],
          generationConfig,
        }),
      }
    );
    return { response, elapsedMs: Date.now() - startedAt };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Server-only Gemini Vision identification with optional thinkingConfig,
 * 400 "thinking" self-healing fallback, 30s timeout, and 429/5xx retry.
 */
export async function identifySparePartFromImage(
  imageBase64: string,
  mimeType: string
): Promise<PartExtractionResult> {
  const apiKey = serverEnv.geminiApiKey;
  const model = process.env.GEMINI_MODEL?.trim() || CONFIGURED_MODEL;
  let activeThinking = getConfiguredThinkingLevel();

  let response: Response;
  let elapsedMs = 0;

  try {
    const first = await callGeminiOnce(
      model,
      apiKey,
      imageBase64,
      mimeType,
      activeThinking
    );
    response = first.response;
    elapsedMs = first.elapsedMs;

    if (response.status === 400 && activeThinking !== null) {
      const errBody = await response.text().catch(() => "");
      if (errBody.toLowerCase().includes("thinking")) {
        console.warn(
          `[Gemini Vision] HTTP 400 mentioned "thinking" for thinking=${activeThinking}; retrying with fallback: no thinkingConfig`
        );
        activeThinking = null;
        const fallback = await callGeminiOnce(
          model,
          apiKey,
          imageBase64,
          mimeType,
          null
        );
        response = fallback.response;
        elapsedMs = fallback.elapsedMs;
      } else {
        console.error("[Gemini Vision] HTTP 400:", errBody);
        throw new VisionApiError(
          502,
          "Couldn't identify this part. Enter details manually."
        );
      }
    } else if (response.status === 429 || response.status >= 500) {
      await new Promise((r) => setTimeout(r, 500));
      const retry = await callGeminiOnce(
        model,
        apiKey,
        imageBase64,
        mimeType,
        activeThinking
      );
      response = retry.response;
      elapsedMs = retry.elapsedMs;
    }

    console.info(
      `[Gemini Vision] model=${model} thinking=${
        activeThinking ?? "default"
      } status=${response.status} elapsed=${elapsedMs}ms`
    );
  } catch (err) {
    if (err instanceof VisionApiError) throw err;
    const isTimeout = err instanceof Error && err.name === "AbortError";
    console.error(
      `[Gemini Vision] ${isTimeout ? "Timeout (30s)" : "Network error"}:`,
      err
    );
    throw new VisionApiError(
      504,
      "Couldn't identify this part. Enter details manually."
    );
  }

  if (response.status === 404) {
    const rawErr = await response.text().catch(() => "");
    console.error(`[Gemini Vision] 404 for model "${model}":`, rawErr);
    throw new VisionApiError(
      502,
      "Vision model unavailable, check GEMINI_MODEL"
    );
  }

  if (!response.ok) {
    const rawErr = await response.text().catch(() => "");
    console.error(`[Gemini Vision] HTTP ${response.status}:`, rawErr);
    throw new VisionApiError(
      502,
      "Couldn't identify this part. Enter details manually."
    );
  }

  let text: string | undefined;
  try {
    const payload = (await response.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
      }[];
    };
    text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  } catch (err) {
    console.error("[Gemini Vision] Invalid envelope JSON:", err);
    throw new VisionApiError(
      502,
      "Couldn't identify this part. Enter details manually."
    );
  }

  if (!text) {
    console.error("[Gemini Vision] Empty candidate text");
    throw new VisionApiError(
      502,
      "Couldn't identify this part. Enter details manually."
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch (err) {
    console.error("[Gemini Vision] Malformed JSON output:", text, err);
    throw new VisionApiError(
      502,
      "Couldn't identify this part. Enter details manually."
    );
  }

  const rawConfidence = Number(parsed.confidence);
  const clampedConfidence = Number.isFinite(rawConfidence)
    ? Math.min(1, Math.max(0, rawConfidence))
    : 0;

  // Server-side safety net: confidence < 0.3 is treated as not_a_part
  const isIndustrialPart =
    Boolean(parsed.is_industrial_part) && clampedConfidence >= 0.3;
  const confidence = isIndustrialPart ? clampedConfidence : 0;
  const multipleItems = isIndustrialPart && Boolean(parsed.multiple_items);

  const rawCategory = String(parsed.category ?? "Other") as VisionCategory;
  const category: VisionCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : "Other";

  const allowedKeys = CATEGORY_SPEC_KEYS[category];
  const rawSpecs =
    parsed.specs && typeof parsed.specs === "object"
      ? (parsed.specs as Record<string, unknown>)
      : {};

  const specs: Record<string, string> = {};
  for (const key of allowedKeys) {
    const val = rawSpecs[key];
    specs[key] =
      val !== null && val !== undefined ? String(val).trim().slice(0, 120) : "";
  }

  const keywords = Array.isArray(parsed.keywords)
    ? parsed.keywords
        .map((k) => String(k).trim())
        .filter(Boolean)
        .slice(0, 10)
    : [];

  const cleanName = isIndustrialPart
    ? String(parsed.name ?? "")
        .replace(/\//g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 160)
    : "";

  return {
    is_industrial_part: isIndustrialPart,
    multiple_items: isIndustrialPart ? multipleItems : false,
    name: cleanName,
    category,
    specs,
    keywords,
    confidence: isIndustrialPart ? confidence : 0,
  };
}

export interface PartVerificationResult {
  match: "match" | "partial" | "mismatch";
  condition: "new" | "used" | "worn";
  confidence: number;
}

const VERIFY_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    match: { type: "STRING", enum: ["match", "partial", "mismatch"] },
    condition: { type: "STRING", enum: ["new", "used", "worn"] },
    confidence: { type: "NUMBER" },
  },
  required: ["match", "condition", "confidence"],
};

async function callGeminiVerifyOnce(
  model: string,
  apiKey: string,
  prompt: string,
  imageBase64: string,
  mimeType: string,
  thinkingLevel: string | null
): Promise<{ response: Response; elapsedMs: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const startedAt = Date.now();

  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    responseSchema: VERIFY_RESPONSE_SCHEMA,
    temperature: 0.1,
    maxOutputTokens: 256,
  };

  if (thinkingLevel) {
    generationConfig.thinkingConfig =
      model.includes("2.5") && thinkingLevel === "minimal"
        ? { thinkingBudget: 0 }
        : { thinkingLevel };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: imageBase64 } },
              ],
            },
          ],
          generationConfig,
        }),
      }
    );
    return { response, elapsedMs: Date.now() - startedAt };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Server-only verification comparing a supplier's photo against the buyer's requested spec.
 * Never returns the photo or leaks supplier identity.
 */
export async function verifyPartAgainstSpec(
  imageBase64: string,
  mimeType: string,
  requestSpec: {
    title: string;
    category: string;
    specs: unknown;
    quantity: number;
  }
): Promise<PartVerificationResult> {
  const apiKey = serverEnv.geminiApiKey;
  const model = process.env.GEMINI_MODEL?.trim() || CONFIGURED_MODEL;
  let activeThinking = getConfiguredThinkingLevel();

  const prompt = `You are a neutral industrial spare-parts inspector for Nagpur MIDC/MIHAN.
Compare the photographed part against the requested work-order spec:
Title: ${requestSpec.title}
Category: ${requestSpec.category}
Quantity requested: ${requestSpec.quantity}
Specs: ${JSON.stringify(requestSpec.specs ?? {})}

Return strict JSON:
- match: "match" if it clearly matches the requested part and visible markings, "partial" if similar/possible match with missing markings, "mismatch" if clearly a different part or not an industrial spare part.
- condition: "new", "used", or "worn" based on visible wear, rust, packaging, or damage.
- confidence: number from 0.0 to 1.0.`;

  let response: Response;
  let elapsedMs = 0;

  try {
    const first = await callGeminiVerifyOnce(
      model,
      apiKey,
      prompt,
      imageBase64,
      mimeType,
      activeThinking
    );
    response = first.response;
    elapsedMs = first.elapsedMs;

    if (response.status === 400 && activeThinking !== null) {
      const errBody = await response.text().catch(() => "");
      if (errBody.toLowerCase().includes("thinking")) {
        console.warn(
          `[Gemini Verify] HTTP 400 mentioned "thinking" for thinking=${activeThinking}; retrying with fallback: no thinkingConfig`
        );
        activeThinking = null;
        const fallback = await callGeminiVerifyOnce(
          model,
          apiKey,
          prompt,
          imageBase64,
          mimeType,
          null
        );
        response = fallback.response;
        elapsedMs = fallback.elapsedMs;
      } else {
        console.error("[Gemini Verify] HTTP 400:", errBody);
        throw new VisionApiError(502, "Verification unavailable.");
      }
    } else if (response.status === 429 || response.status >= 500) {
      await new Promise((r) => setTimeout(r, 500));
      const retry = await callGeminiVerifyOnce(
        model,
        apiKey,
        prompt,
        imageBase64,
        mimeType,
        activeThinking
      );
      response = retry.response;
      elapsedMs = retry.elapsedMs;
    }

    console.info(
      `[Gemini Verify] model=${model} thinking=${
        activeThinking ?? "default"
      } status=${response.status} elapsed=${elapsedMs}ms`
    );
  } catch (err) {
    if (err instanceof VisionApiError) throw err;
    console.error("[Gemini Verify] Request failed:", err);
    throw new VisionApiError(504, "Verification unavailable.");
  }

  if (response.status === 404) {
    console.error(`[Gemini Verify] 404 for model "${model}"`);
    throw new VisionApiError(502, "Vision model unavailable, check GEMINI_MODEL");
  }

  if (!response.ok) {
    const rawErr = await response.text().catch(() => "");
    console.error(`[Gemini Verify] HTTP ${response.status}:`, rawErr);
    throw new VisionApiError(502, "Verification unavailable.");
  }

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new VisionApiError(502, "Verification unavailable.");
  }

  const parsed = JSON.parse(text) as Record<string, unknown>;
  const match =
    parsed.match === "match" ||
    parsed.match === "partial" ||
    parsed.match === "mismatch"
      ? parsed.match
      : "partial";
  const condition =
    parsed.condition === "new" ||
    parsed.condition === "used" ||
    parsed.condition === "worn"
      ? parsed.condition
      : "used";
  const rawConf = Number(parsed.confidence);
  const confidence = Number.isFinite(rawConf)
    ? Math.min(1, Math.max(0, rawConf))
    : 0.5;

  return { match, condition, confidence };
}
