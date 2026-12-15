"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { hasBackend } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { signInWithGoogle } from "@/lib/firebase/client";
import { getErrorMessage } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "/need-a-part";
  const nextPath = /^\/(?![\/\\])/.test(rawNext) && !/[\r\n\t]/.test(rawNext)
    ? rawNext : "/need-a-part";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!hasBackend) return (
    <main className="mx-auto max-w-md space-y-5 px-6 py-24">
      <h1 className="text-3xl font-bold">Account access is offline</h1>
      <p>Connect a development Supabase project to sign in, publish stock and send requests.</p>
      <Link className="inline-block underline" href="/">Back to PartPing</Link>
    </main>
  );

  async function handleEmailAuth(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;

        router.replace(nextPath);
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              nextPath
            )}`,
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          router.replace(nextPath);
          router.refresh();
        } else {
          setMessage(
            "Check your inbox for a confirmation link to finish signing in."
          );
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, "Authentication failed. Try again."));
    } finally {
      setLoading(false);
    }
  }

  async function checkOrgOrAdvance(userId: string) {
    const supabase = createClient();
    const { data: org, error: lookupError } = await supabase
      .from("organizations")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (org?.id || nextPath === "/need-a-part") {
      router.replace(nextPath);
    } else {
      router.replace("/onboarding");
    }
    router.refresh();
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { idToken } = await signInWithGoogle();
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithIdToken({
          provider: "google",
          token: idToken,
        });
      if (signInError) throw signInError;

      if (data.user) {
        await checkOrgOrAdvance(data.user.id);
      } else {
        router.replace(nextPath);
        router.refresh();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Google sign-in failed. Try again."));
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-1 text-center">
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            Nagpur • MIDC &amp; MIHAN
          </p>
          <h1 className="text-4xl font-black tracking-tight">PartPing</h1>
          <p className="text-sm text-muted-foreground">
            Urgent industrial spare parts from nearby shops.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-black">
              {mode === "signin" ? "Sign in" : "Create account"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </Button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-border" />
              <span className="mx-3 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                or email
              </span>
              <div className="flex-grow border-t border-border" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Work Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="maintenance@factory.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
              </div>

              {error && (
                <p className="rounded-xl border border-foreground bg-secondary px-3.5 py-2.5 text-xs font-semibold text-foreground">
                  {error}
                </p>
              )}

              {message && (
                <p className="rounded-xl border border-border bg-secondary px-3.5 py-2.5 text-xs font-medium text-foreground">
                  {message}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : mode === "signin"
                  ? "Sign in"
                  : "Create account"}
              </Button>
            </form>

            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              <button
                type="button"
                className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError(null);
                  setMessage(null);
                }}
              >
                {mode === "signin"
                  ? "New shop or factory? Create an account"
                  : "Already registered? Sign in"}
              </button>
              <Link
                href="/need-a-part"
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Continue browsing as guest
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Loading...
          </p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
