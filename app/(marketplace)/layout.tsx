import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getFirebaseSessionFromCookies } from "@/lib/firebase/server";
import { AppShell } from "@/components/layout/app-shell";

export default async function MarketplaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  let isAuthenticated = false;

  const hasSupabaseCookie = cookies()
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (hasSupabaseCookie) {
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      isAuthenticated = Boolean(session?.user);
    } catch {
      isAuthenticated = false;
    }
  }

  if (!isAuthenticated) {
    const firebaseSession = await getFirebaseSessionFromCookies();
    isAuthenticated = Boolean(firebaseSession);
  }

  return <AppShell isAuthenticated={isAuthenticated}>{children}</AppShell>;
}
