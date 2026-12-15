import {
  ClipboardList,
  PlusCircle,
  Inbox,
  Package,
  User,
  Search,
  LogIn,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const AUTH_NAV_ITEMS: NavItem[] = [
  { label: "Nearby stock", href: "/nearby-stock", icon: Search },
  { label: "My requests", href: "/requests", icon: ClipboardList },
  {
    label: "Need a part",
    href: "/need-a-part",
    icon: PlusCircle,
  },
  {
    label: "Incoming",
    href: "/incoming",
    icon: Inbox,
  },
  {
    label: "My stock",
    href: "/my-stock",
    icon: Package,
  },
  {
    label: "Profile",
    href: "/profile",
    icon: User,
  },
];

export const GUEST_NAV_ITEMS: NavItem[] = [
  {
    label: "Need a part",
    href: "/need-a-part",
    icon: PlusCircle,
  },
  {
    label: "Nearby stock",
    href: "/nearby-stock",
    icon: Search,
  },
  {
    label: "Log in",
    href: "/login",
    icon: LogIn,
  },
];

export function getNavItems(isAuthenticated: boolean): NavItem[] {
  return isAuthenticated ? AUTH_NAV_ITEMS : GUEST_NAV_ITEMS;
}
