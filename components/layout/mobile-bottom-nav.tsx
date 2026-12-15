"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { getNavItems } from "@/components/layout/nav-items";

export function MobileBottomNav({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const pathname = usePathname();
  const items = getNavItems(isAuthenticated);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black bg-white md:hidden"
    >
      <div
        className={cn(
          "grid h-14",
          items.length === 3 ? "grid-cols-3" : "grid-cols-6"
        )}
      >
        {items.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          const isPrimaryAction = item.href === "/need-a-part";

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex h-14 flex-col items-center justify-center gap-1 border-r border-black last:border-r-0 font-mono text-[10px] font-bold transition-colors",
                isPrimaryAction && isActive
                  ? "bg-[#FF5B00] text-white"
                  : isActive
                  ? "bg-black text-white"
                  : "bg-white text-neutral-700 hover:bg-neutral-100 hover:text-black"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{isAuthenticated ? item.label.replace("My ", "").replace("Nearby stock", "Browse").replace("Need a part", "New") : item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
