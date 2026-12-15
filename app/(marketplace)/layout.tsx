import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function MarketplaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
