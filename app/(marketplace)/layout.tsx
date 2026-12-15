import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

export default async function MarketplaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  let isAuthenticated = false;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  } catch {
    isAuthenticated = false;
  }

  return <AppShell isAuthenticated={isAuthenticated}>{children}</AppShell>;
}
