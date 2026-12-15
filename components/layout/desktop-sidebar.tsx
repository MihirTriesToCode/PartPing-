"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { getNavItems } from "@/components/layout/nav-items";

export function DesktopSidebar({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const pathname = usePathname();
  const items = getNavItems(isAuthenticated);

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-black bg-white">
      <div className="flex h-16 items-center justify-between border-b border-black px-6">
        <Link href="/" className="text-xl font-bold tracking-tight">
          PARTPING
        </Link>
        <span className="border border-black px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest">
          NGP
        </span>
      </div>

      <nav className="flex-1 divide-y divide-neutral-200 border-b border-black">
        {items.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-5 py-4 font-mono text-xs font-bold uppercase tracking-wider transition-colors",
                isActive
                  ? "border-l-4 border-l-black bg-neutral-100 text-black"
                  : "border-l-4 border-l-transparent text-neutral-600 hover:bg-neutral-50 hover:text-black"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4">
        <div className="border border-black bg-neutral-50 p-3">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-black">
            NAGPUR BELT
          </p>
          <p className="mt-1 font-mono text-[11px] text-neutral-600">
            HINGNA · MIHAN · BUTIBORI · KALMESHWAR
          </p>
        </div>
      </div>
    </aside>
  );
}
