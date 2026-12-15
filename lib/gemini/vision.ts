import { serverEnv } from "@/lib/env";

export interface PartExtractionResult {
  name: string;
  category:
    | "Bearings"
    | "Belts"
    | "Valves"
    | "Sensors"
    | "Motors"
    | "Fasteners"
    | "Electrical"
    | "Other";
  specs: {
    brand: string;
    model: string;
    size: string;
    material: string;
  };
  keywords: string[];
  confidence: number;
}

const VALID_CATEGORIES = new Set([
  "Bearings",
  "Belts",
  "Valves",
  "Sensors",
  "Motors",
  "Fasteners",
  "Electrical",
  "Other",
]);

const PROMPT = `You are an industrial spare-parts identifier for factories and repair shops in Nagpur MIDC/MIHAN.
Inspect this photo of an industrial spare part and return ONLY strict JSON matching this exact schema:
{
  "name": "concise part name & model if visible",
  "category": "Bearings | Belts | Valves | Sensors | Motors | Fasteners | Electrical | Other",
  "specs": {
    "brand": "string or empty",
    "model": "string or empty",
    "size": "string or empty",
    "material": "string or empty"
  },
  "keywords": ["3 to 6 search keywords"],
  "confidence": 0.0 to 1.0
}`;

/**
 * Server-only Gemini Vision identification returning strict JSON.
 */
export async function identifySparePartFromImage(
  imageBase64: string,
  mimeType: string
): Promise<PartExtractionResult> {
  const apiKey = serverEnv.geminiApiKey;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const payload = (await response.json()) as {
    candidates?: {
      content?: { parts?: { text?: string }[] };
    }[];
  };

  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(text) as Partial<PartExtractionResult>;
  const category =
    parsed.category && VALID_CATEGORIES.has(parsed.category)
      ? parsed.category
      : "Other";

  const confidenceNum =
    typeof parsed.confidence === "number"
      ? Math.min(1, Math.max(0, parsed.confidence))
      : 0.5;

  return {
    name: parsed.name?.trim() || "Industrial Spare Part",
    category,
    specs: {
      brand: String(parsed.specs?.brand ?? "").trim(),
      model: String(parsed.specs?.model ?? "").trim(),
      size: String(parsed.specs?.size ?? "").trim(),
      material: String(parsed.specs?.material ?? "").trim(),
    },
    keywords: Array.isArray(parsed.keywords)
      ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean)
      : [],
    confidence: confidenceNum,
  };
}
