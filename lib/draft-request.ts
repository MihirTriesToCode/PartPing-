import type { RequestUrgency } from "@/lib/supabase/types";

export const PART_CATEGORIES = [
  "Bearings",
  "Belts",
  "Valves",
  "Sensors",
  "Motors",
  "Fasteners",
  "Electrical",
  "Other",
] as const;

export type PartCategory = (typeof PART_CATEGORIES)[number];

export interface SpecFieldDef {
  key: string;
  label: string;
  placeholder: string;
}

export const CATEGORY_SPEC_FIELDS: Record<PartCategory, SpecFieldDef[]> = {
  Bearings: [
    { key: "brand", label: "BRAND", placeholder: "SKF / FAG" },
    { key: "model", label: "MODEL", placeholder: "6205-2RS1" },
    { key: "bore_mm", label: "BORE MM", placeholder: "25" },
    { key: "od_mm", label: "OD MM", placeholder: "52" },
    { key: "seal_type", label: "SEAL TYPE", placeholder: "2RS1 / 2Z" },
  ],
  Belts: [
    { key: "profile", label: "PROFILE", placeholder: "A / B / C / SPB" },
    { key: "length_mm", label: "LENGTH MM", placeholder: "1211" },
    { key: "length_in", label: "LENGTH IN", placeholder: "46" },
    { key: "brand", label: "BRAND", placeholder: "Fenner / Poly-Grip" },
    { key: "notes", label: "PRINTED CODE", placeholder: "Raw printed code" },
  ],
  Valves: [
    { key: "type", label: "TYPE", placeholder: "5/2 Solenoid" },
    { key: "port_size", label: "PORT SIZE", placeholder: "1/4 BSP / G1/8" },
    { key: "voltage", label: "VOLTAGE", placeholder: "24V DC / 230V AC" },
  ],
  Sensors: [
    { key: "type", label: "TYPE", placeholder: "M12 Inductive" },
    { key: "range", label: "RANGE", placeholder: "4 mm" },
    { key: "output", label: "OUTPUT", placeholder: "PNP NO" },
  ],
  Electrical: [
    { key: "rating_a", label: "RATING A", placeholder: "25A / 40A" },
    { key: "coil_voltage", label: "COIL VOLTAGE", placeholder: "230V AC / 415V" },
    { key: "brand", label: "BRAND", placeholder: "L&T / Schneider" },
  ],
  Motors: [
    { key: "power_kw", label: "POWER KW/HP", placeholder: "3.7 kW / 5 HP" },
    { key: "rpm", label: "RPM", placeholder: "1440" },
    { key: "brand", label: "BRAND", placeholder: "ABB / Crompton" },
  ],
  Fasteners: [
    { key: "size", label: "SIZE", placeholder: "M12 x 40" },
    { key: "grade", label: "GRADE", placeholder: "8.8 / 10.9" },
    { key: "material", label: "MATERIAL", placeholder: "SS304 / Alloy Steel" },
  ],
  Other: [
    { key: "brand", label: "BRAND", placeholder: "OEM / Brand" },
    { key: "model", label: "MODEL", placeholder: "Part number" },
    { key: "size", label: "SIZE", placeholder: "Dimensions" },
    { key: "material", label: "MATERIAL", placeholder: "Steel / Brass / Rubber" },
  ],
};

export interface DraftRequest {
  title: string;
  category: string;
  specs: Record<string, string>;
  quantity: number;
  urgency: RequestUrgency;
  radius_km: number;
  zone_id: string;
  photo_url: string | null;
  ai_extracted: Record<string, unknown> | null;
  autoSubmitPending: boolean;
}

const DRAFT_STORAGE_KEY = "partping_draft_request";

export function saveDraftRequest(draft: DraftRequest): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export const ALLOWED_RADII_KM = [5, 10, 25] as const;

export function clampRadiusKm(value: unknown): (typeof ALLOWED_RADII_KM)[number] {
  const num = Number(value);
  if (num === 5 || num === 10 || num === 25) return num;
  if (!Number.isFinite(num)) return 10;
  if (num <= 7) return 5;
  if (num <= 17) return 10;
  return 25;
}

export function loadDraftRequest(): DraftRequest | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftRequest;
    return {
      ...parsed,
      radius_km: clampRadiusKm(parsed.radius_km),
    };
  } catch {
    return null;
  }
}

export function clearDraftRequest(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
