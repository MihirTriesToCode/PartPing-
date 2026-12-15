"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { signInWithGoogle } from "@/lib/firebase/client";
import type { OrganizationType } from "@/lib/supabase/types";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import { normalizeIndianPhone } from "@/lib/utils/phone";
import { LocationPicker } from "@/components/onboarding/location-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ORG_TYPES: { value: OrganizationType; label: string }[] = [
  { value: "factory", label: "Factory" },
  { value: "dealer", label: "Dealer" },
  { value: "repair_shop", label: "Repair Shop" },
];

interface AuthGateSheetProps {
  open: boolean;
  initialStep?: "auth" | "onboarding";
  redirectPath?: string;
  onClose: () => void;
  onReady: (orgId: string) => void;
}

export function AuthGateSheet({
  open,
  initialStep = "auth",
  redirectPath = "/need-a-part",
  onClose,
  onReady,
}: AuthGateSheetProps) {
  const router = useRouter();
  const [step, setStep] = useState<"auth" | "onboarding">(initialStep);

  // Auth state
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  // Onboarding state
  const defaultZone = NAGPUR_ZONES[0];
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<OrganizationType>("factory");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [industrialArea, setIndustrialArea] = useState(defaultZone.id);
  const [coords, setCoords] = useState({
    lat: defaultZone.lat,
    lng: defaultZone.lng,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStep(initialStep);
    setError(null);
    setAuthMessage(null);
  }, [initialStep, open]);

  if (!open) return null;

  async function checkOrgOrAdvance(userId: string) {
    const supabase = createClient();
    const { data: org } = await supabase
      .from("organizations")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();

    if (org?.id) {
      onReady(org.id);
    } else {
      setStep("onboarding");
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setAuthMessage(null);

    try {
      const supabase = createClient();

      if (authMode === "signin") {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
        if (signInError) throw signInError;
        if (data.user) {
          await checkOrgOrAdvance(data.user.id);
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              redirectPath
            )}`,
          },
        });
        if (signUpError) throw signUpError;

        if (data.session && data.user) {
          await checkOrgOrAdvance(data.user.id);
        } else {
          setAuthMessage(
            "Check your email for the confirmation link, then return here."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    setAuthMessage(null);
    try {
      const fbUser = await signInWithGoogle();
      if (!contactName && fbUser.displayName) {
        setContactName(fbUser.displayName);
      }

      let supabaseUserId: string | null = null;
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        supabaseUserId = user?.id ?? null;
      } catch {
        supabaseUserId = null;
      }

      if (supabaseUserId) {
        await checkOrgOrAdvance(supabaseUserId);
      } else {
        router.refresh();
        setAuthMessage(
          `Signed in with Google as ${
            fbUser.email ?? fbUser.displayName ?? "your Google account"
          }.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Google sign-in failed. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleZoneChange(zoneId: string) {
    setIndustrialArea(zoneId);
    const zone = NAGPUR_ZONES.find((z) => z.id === zoneId);
    if (zone) {
      setCoords({ lat: zone.lat, lng: zone.lng });
    }
  }

  async function handleOnboardingSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      setError(
        "Enter a valid 10-digit Indian mobile number (e.g. 9823011001)."
      );
      return;
    }

    if (!contactName.trim()) {
      setError("Contact person name is required.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setStep("auth");
        setError("Session expired. Please sign in again.");
        return;
      }

      const pointWkt = `SRID=4326;POINT(${coords.lng} ${coords.lat})`;

      const { data: createdOrg, error: insertError } = await supabase
        .from("organizations")
        .insert({
          owner_id: user.id,
          name: orgName.trim(),
          contact_name: contactName.trim(),
          type: orgType,
          phone: normalizedPhone,
          industrial_area: industrialArea,
          location: pointWkt,
        })
        .select("id")
        .single();

      if (insertError) throw insertError;

      onReady(createdOrg.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save organization. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center md:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-h-[92vh] overflow-y-auto rounded-[2px] border border-black bg-white p-5 shadow-[4px_4px_0_#000] md:max-w-lg md:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
              {step === "auth" ? "Step 1 of 2 • Sign in" : "Step 2 of 2 • Shop setup"}
            </p>
            <h2 className="mt-0.5 text-2xl font-black tracking-tight">
              {step === "auth"
                ? "Sign in to send request"
                : "Your shop & phone number"}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {step === "auth"
                ? "Your part draft is saved. Sign in to ping nearby Nagpur shops."
                : "Phone is hidden until you accept a shop's response."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === "auth" ? (
          <div className="space-y-4">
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

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="gate-email">Work Email</Label>
                <Input
                  id="gate-email"
                  type="email"
                  required
                  placeholder="maintenance@factory.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gate-password">Password</Label>
                <Input
                  id="gate-password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
              </div>

              {error && (
                <p className="rounded-xl border border-foreground bg-secondary px-3.5 py-2.5 text-xs font-semibold">
                  {error}
                </p>
              )}

              {authMessage && (
                <p className="rounded-xl border border-border bg-secondary px-3.5 py-2.5 text-xs">
                  {authMessage}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : authMode === "signin"
                  ? "Sign in & continue"
                  : "Create account & continue"}
              </Button>
            </form>

            <div className="text-center">
              <button
                type="button"
                className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                onClick={() => {
                  setAuthMode(authMode === "signin" ? "signup" : "signin");
                  setError(null);
                  setAuthMessage(null);
                }}
              >
                {authMode === "signin"
                  ? "New to PartPing? Create an account"
                  : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleOnboardingSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gate-org-name">Organization Name</Label>
                <Input
                  id="gate-org-name"
                  required
                  placeholder="e.g. Deccan Forgings"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gate-contact-name">Contact Person</Label>
                <Input
                  id="gate-contact-name"
                  required
                  placeholder="e.g. Rajesh Deshmukh"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Type</Label>
              <div className="grid grid-cols-3 gap-2">
                {ORG_TYPES.map((item) => {
                  const selected = orgType === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setOrgType(item.value)}
                      disabled={loading}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-center text-xs font-bold transition-colors",
                        selected
                          ? "border-foreground bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-secondary"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gate-phone">Indian Mobile (10 digits)</Label>
                <Input
                  id="gate-phone"
                  type="tel"
                  required
                  placeholder="9823011001"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gate-area">Industrial Area</Label>
                <select
                  id="gate-area"
                  value={industrialArea}
                  onChange={(e) => handleZoneChange(e.target.value)}
                  disabled={loading}
                  className="flex h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {NAGPUR_ZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Pin Location</Label>
              <LocationPicker
                lat={coords.lat}
                lng={coords.lng}
                onChange={setCoords}
              />
            </div>

            {error && (
              <p className="rounded-xl border border-foreground bg-secondary px-3.5 py-2.5 text-xs font-semibold">
                {error}
              </p>
            )}

            <Button type="submit" variant="signal" className="w-full" size="lg" disabled={loading}>
              {loading ? "SAVING & SUBMITTING..." : "SAVE & SEND REQUEST"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
