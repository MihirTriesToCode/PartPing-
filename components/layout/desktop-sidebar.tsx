"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { MARKETPLACE_NAV_ITEMS } from "@/components/layout/nav-items";

export function DesktopSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-background">
      <div className="flex h-16 items-center justify-between px-6 border-b border-border">
        <Link href="/feed" className="text-xl font-black tracking-tight">
          PartPing
        </Link>
        <span className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
          NGP
        </span>
      </div>

      <nav className="flex-1 space-y-1.5 p-4">
        {MARKETPLACE_NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-secondary"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="rounded-xl bg-secondary p-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground">
            Nagpur Industrial
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            MIDC Hingna • MIHAN • Butibori
          </p>
        </div>
      </div>
    </aside>
  );
}
