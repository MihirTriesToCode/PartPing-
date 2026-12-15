import type { ReactNode } from "react";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <DesktopSidebar />

      <div className="flex min-h-screen flex-col md:pl-64">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background px-4 md:hidden">
          <span className="text-lg font-black tracking-tight">PartPing</span>
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Nagpur MIDC
          </span>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-8">
          <div className="mx-auto max-w-4xl">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
