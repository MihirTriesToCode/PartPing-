import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

const TICKER_ITEMS = [
  "SKF 6205 FOUND · HINGNA · 11 MIN",
  "FENNER B-52 V-BELT · MIHAN · 6 MIN",
  "FESTO 5/2 SOLENOID VALVE · BUTIBORI · 14 MIN",
  "OMRON M12 PROXIMITY SENSOR · KALMESHWAR · 9 MIN",
  "L&T MNX 25A CONTACTOR · HINGNA · 8 MIN",
];

const STEPS = [
  {
    num: "01",
    title: "SNAP",
    body: "Capture the broken bearing, valve, belt, or sensor. Gemini extracts specs into an editable work-order sheet.",
  },
  {
    num: "02",
    title: "PING",
    body: "PostGIS matches and alerts verified dealers, factories, and repair shops within your Nagpur MIDC/MIHAN radius.",
  },
  {
    num: "03",
    title: "PICKUP",
    body: "Compare live quotes and ETA. Accept the best offer to unlock direct Call and WhatsApp pickup details.",
  },
];

export default async function HomePage() {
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

  return (
    <div className="min-h-screen bg-background text-black">
      {/* Thin Top Status Ticker */}
      <div className="overflow-hidden border-b border-black bg-black py-2 text-white">
        <div className="animate-ticker font-mono text-[11px] font-bold uppercase tracking-widest">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span key={idx} className="mx-6 inline-flex items-center gap-2 whitespace-nowrap">
              <span className="inline-block h-1.5 w-1.5 bg-[#FF5B00]" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Top Bar */}
      <header className="border-b border-black">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-8">
          <Link href="/" className="text-xl font-bold tracking-tight">
            PARTPING
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/nearby-stock"
              className="font-mono text-xs font-bold uppercase tracking-wider hover:underline"
            >
              Coverage
            </Link>
            <Link href={isAuthenticated ? "/incoming" : "/login"}>
              <Button size="sm" variant="outline">
                {isAuthenticated ? "Dashboard" : "Log in"}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-5xl px-4 py-12 md:px-8 md:py-20">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 border border-black bg-card px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest">
            <span className="h-2 w-2 bg-[#FF5B00]" />
            NAGPUR INDUSTRIAL SPARE PARTS · HINGNA · MIHAN · BUTIBORI · KALMESHWAR
          </div>

          <h1 className="max-w-3xl text-4xl font-bold leading-[1.03] tracking-tight sm:text-6xl md:text-7xl">
            Line stopped.
            <br />
            Part missing.
            <br />
            Find it in minutes.
          </h1>

          <p className="max-w-xl font-mono text-sm text-neutral-700">
            Two-sided urgent spare-parts dispatch for Nagpur factories, dealers,
            and repair shops.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link href="/need-a-part">
              <Button variant="signal" size="lg" className="h-14 px-8 text-sm">
                <Camera className="mr-2 h-5 w-5" />
                Snap the part
              </Button>
            </Link>
            <Link href="/nearby-stock">
              <Button variant="outline" size="lg" className="h-14 px-6 text-sm">
                Browse nearby stock
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* 3 Numbered Steps Bordered Grid */}
        <section className="mt-16 border border-black bg-card shadow-[4px_4px_0_#000] md:mt-20">
          <div className="border-b border-black bg-secondary px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest">
            WORK ORDER FLOW
          </div>
          <div className="grid divide-y divide-black md:grid-cols-3 md:divide-x md:divide-y-0">
            {STEPS.map((step) => (
              <div key={step.num} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-neutral-500">
                    STEP {step.num}
                  </span>
                  <span className="border border-black px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest">
                    {step.title}
                  </span>
                </div>
                <h2 className="mt-4 text-2xl font-bold tracking-tight">
                  {step.title}
                </h2>
                <p className="mt-2 font-mono text-xs leading-relaxed text-neutral-700">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>
        {/* Privacy Strip */}
        <section className="mt-10 border border-black bg-card">
          <div className="border-b border-black bg-black px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white">
            PRIVACY · DOUBLE-BLIND MARKETPLACE
          </div>
          <div className="p-6">
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
              You can&apos;t see them. They can&apos;t see you.
            </h2>
            <div className="mt-5 grid gap-4 border-t border-black pt-5 md:grid-cols-3">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest">
                  01 / ALIAS LABELS
                </p>
                <p className="mt-1 font-mono text-xs text-neutral-700">
                  Buyers appear as PP-0042 codes; suppliers as Supplier A / B.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest">
                  02 / NO STOCK LISTS
                </p>
                <p className="mt-1 font-mono text-xs text-neutral-700">
                  Competitors can never browse your inventory, prices, or
                  location.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest">
                  03 / NEUTRAL HUB HANDOVER
                </p>
                <p className="mt-1 font-mono text-xs text-neutral-700">
                  Parts exchange at a relay hub with separate 6-digit codes.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
