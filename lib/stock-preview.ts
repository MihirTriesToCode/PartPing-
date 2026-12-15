import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import type { Database } from "@/lib/supabase/types";

export type StockItem = Database["public"]["Functions"]["search_nearby_stock"]["Returns"][number];

const examples = [
  ["Bearings", "6205-2RS ball bearing", "Hingna Machine Works", 0, 385, 12, "sell"],
  ["Belts", "B-52 drive belt", "Central Drive Systems", 1, 310, 6, "sell"],
  ["Sensors", "M12 proximity sensor", "Axis Automation", 2, 980, 3, "both"],
  ["Valves", "5/2 solenoid valve", "Airline Components", 3, 1650, 5, "sell"],
  ["Electrical", "32A contactor", "Axis Automation", 2, 1750, 4, "both"],
  ["Motors", "3.7 kW induction motor", "Central Drive Systems", 1, null, 1, "lend"],
  ["Fasteners", "M12 x 40 hex bolt", "Hingna Machine Works", 0, 25, 80, "sell"],
  ["Bearings", "6306-ZZ ball bearing", "Airline Components", 3, 540, 8, "sell"],
] as const;

// Deliberately offline. Never merge examples into a live query or recover a backend error with them.
export function stockPreview(query: string, category: string, zone: string): StockItem[] {
  const from = NAGPUR_ZONES.findIndex((z) => z.id === zone);
  return examples.map(([group, name, shop, index, price, quantity, mode], i) => ({
    listing_id: `example-${i}`, listing_name: name, category: group,
    org_name: shop, industrial_area: NAGPUR_ZONES[index].id, org_type: "dealer",
    price, quantity, mode, specs: {}, org_id: String(index), verified: false,
    can_request: false, updated_at: "", distance_km: null,
  })).filter((item) => (!category || item.category === category) &&
    [item.listing_name, item.category, item.org_name, item.industrial_area].join(" ")
      .toLowerCase().includes(query.toLowerCase().trim()))
    .sort((a, b) => Number(b.org_id === String(from)) - Number(a.org_id === String(from)));
}
