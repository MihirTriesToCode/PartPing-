import { Radio, PlusCircle, Activity, Store, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const MARKETPLACE_NAV_ITEMS: NavItem[] = [
  {
    label: "Live Feed",
    href: "/feed",
    icon: Radio,
  },
  {
    label: "Ping Part",
    href: "/ping",
    icon: PlusCircle,
  },
  {
    label: "Activity",
    href: "/activity",
    icon: Activity,
  },
  {
    label: "Shop",
    href: "/shop",
    icon: Store,
  },
];
