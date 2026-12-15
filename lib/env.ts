/**
 * Typed environment variable helpers.
 *
 * Public variables (`NEXT_PUBLIC_*`) are safe for browser & server.
 * Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) must
 * only be accessed in Server Components, Server Actions, or Route Handlers.
 */

function requireEnv(value: string | undefined, name: string): string {
  if (!value || value.startsWith("your-")) {
    throw new Error(
      `Missing or placeholder environment variable: ${name}. Set it in .env.local.`
    );
  }
  return value;
}

export const hasBackend = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("your-project-ref") &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.startsWith("your-")
);

export const publicEnv = {
  get supabaseUrl(): string {
    return requireEnv(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL,
      "NEXT_PUBLIC_SUPABASE_URL"
    );
  },
  get supabaseAnonKey(): string {
    return requireEnv(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY,
      "NEXT_PUBLIC_SUPABASE_ANON_KEY"
    );
  },
};

export const serverEnv = {
  get supabaseServiceRoleKey(): string {
    if (typeof window !== "undefined") {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY cannot be accessed in the browser."
      );
    }
    return requireEnv(
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      "SUPABASE_SERVICE_ROLE_KEY"
    );
  },
  get geminiApiKey(): string {
    if (typeof window !== "undefined") {
      throw new Error("GEMINI_API_KEY cannot be accessed in the browser.");
    }
    return requireEnv(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
  },
};
