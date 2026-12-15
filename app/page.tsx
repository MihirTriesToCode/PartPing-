import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowUpRight, Plus, RadioTower } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getFirebaseSessionFromCookies } from "@/lib/firebase/server";
import { BearingDrawing } from "@/components/bearing-drawing";
import { StockBrowser } from "@/components/stock-browser";

export default async function HomePage() {
  // Session presence only selects navigation. Protected operations check access separately.
  let signedIn = false;
  const hasSupabaseCookie = cookies()
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (hasSupabaseCookie) {
    try {
      const { data } = await createClient().auth.getSession();
      signedIn = Boolean(data.session?.user);
    } catch {
      // A missing Supabase configuration still allows the local catalog.
    }
  }

  if (!signedIn) {
    signedIn = Boolean(await getFirebaseSessionFromCookies());
  }

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-8">
      <header className="flex h-[76px] items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 text-xl font-black tracking-tighter sm:text-2xl">
          <RadioTower size={26} strokeWidth={2.5} className="text-[#e34e00]"/>PARTPING
        </Link>
        <nav className="flex items-center gap-4 text-sm font-semibold sm:gap-8">
          <Link href="/requests" className="hidden hover:underline sm:block">My requests</Link>
          <Link href="/my-stock" className="flex items-center gap-1 hover:underline"><Plus size={15}/>List stock</Link>
          <Link href={signedIn ? "/incoming" : "/login"} className="border border-black px-3 py-2 hover:bg-black hover:text-white">
            {signedIn ? "Inbox" : "Log in"}
          </Link>
        </nav>
      </header>
      <main className="space-y-8">
        <section className="relative isolate flex items-center overflow-hidden border border-black bg-[#ff6425]">
          <div className="z-10 px-5 py-7 sm:px-10 sm:py-10">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[.15em]">Nagpur / Industrial spares</p>
            <h1 className="mb-4 mt-5 text-[clamp(2.4rem,5vw,4.65rem)] font-bold leading-[.98] tracking-[-.065em]">
              Find local parts.<br/>Keep lines moving.
            </h1>
            <p className="max-w-[27rem] text-sm font-medium sm:text-base">
              Search surplus stock or ask nearby suppliers for a quote. Arrange pickup or supplier delivery.
            </p>
            <Link href="/need-a-part" className="mt-6 inline-flex items-center gap-5 bg-black px-5 py-3 text-sm font-bold text-white transition hover:bg-neutral-800">
              Request a part <ArrowUpRight size={18}/>
            </Link>
          </div>
          <div className="absolute inset-y-0 right-0 hidden w-[42%] md:block">
            <BearingDrawing/>
          </div>
        </section>
        <StockBrowser/>
      </main>
    </div>
  );
}
