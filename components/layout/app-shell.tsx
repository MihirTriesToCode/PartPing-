import type { ReactNode } from "react";
import Link from "next/link";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";

export function AppShell({
  children,
  isAuthenticated,
}: {
  children: ReactNode;
  isAuthenticated: boolean;
}) {
  return (
    <div className="min-h-screen bg-background text-black">
      <DesktopSidebar isAuthenticated={isAuthenticated} />

      <div className="flex min-h-screen flex-col md:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-black bg-background px-4 md:hidden">
          <Link href="/" className="text-lg font-bold tracking-tight">
            PARTPING
          </Link>
          <span className="border border-black px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest">
            NAGPUR MIDC
          </span>
        </header>

        <main className="flex-1 px-4 py-6 pb-20 md:px-8 md:py-8 md:pb-10">
          <div className="mx-auto max-w-4xl">{children}</div>
        </main>
      </div>

      <MobileBottomNav isAuthenticated={isAuthenticated} />
    </div>
  );
}
