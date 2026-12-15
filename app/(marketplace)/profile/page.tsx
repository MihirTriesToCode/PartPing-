"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  getCurrentFirebaseUser,
  signOutFirebase,
  updateFirebaseUserProfile,
} from "@/lib/firebase/client";
import { normalizeIndianPhone } from "@/lib/utils/phone";
import { AuthGateSheet } from "@/components/auth/auth-gate-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ProfilePage() {
  const router = useRouter();

  const [orgId, setOrgId] = useState<string | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("");
  const [industrialArea, setIndustrialArea] = useState("");
  const [verified, setVerified] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      let supabaseUser = null;
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        supabaseUser = user;
      } catch {
        supabaseUser = null;
      }

      if (!supabaseUser) {
        const fbUser = await getCurrentFirebaseUser();
        if (fbUser) {
          setFirebaseUid(fbUser.uid);
          setUserEmail(fbUser.email ?? null);

          let savedProfile: { contactName?: string; phone?: string } | null =
            null;
          try {
            const raw = localStorage.getItem(
              `partping_fb_profile_${fbUser.uid}`
            );
            if (raw) {
              savedProfile = JSON.parse(raw) as {
                contactName?: string;
                phone?: string;
              };
            }
          } catch {
            savedProfile = null;
          }

          setContactName(
            savedProfile?.contactName || fbUser.displayName || ""
          );
          setPhone(savedProfile?.phone || "");
        } else {
          setFirebaseUid(null);
          setUserEmail(null);
        }
        return;
      }

      setFirebaseUid(null);
      setUserEmail(supabaseUser.email ?? null);

      const supabase = createClient();
      const { data: org } = await supabase
        .from("organizations")
        .select("id, name, contact_name, type, phone, industrial_area, verified")
        .eq("owner_id", supabaseUser.id)
        .maybeSingle();

      if (!org) {
        setNeedsOnboarding(true);
        return;
      }

      setOrgId(org.id);
      setOrgName(org.name);
      setOrgType(org.type);
      setIndustrialArea(org.industrial_area);
      setVerified(org.verified);
      setContactName(org.contact_name ?? "");
      setPhone(org.phone ?? "");
      setNeedsOnboarding(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!orgId && !firebaseUid) return;

    setError(null);
    setSavedMsg(null);

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      setError(
        "ENTER A VALID 10-DIGIT INDIAN MOBILE NUMBER (STORED AS +91XXXXXXXXXX)."
      );
      return;
    }

    if (!contactName.trim()) {
      setError("CONTACT NAME IS REQUIRED.");
      return;
    }

    setSaving(true);
    try {
      if (orgId) {
        const supabase = createClient();
        const { error: updateErr } = await supabase
          .from("organizations")
          .update({
            contact_name: contactName.trim(),
            phone: normalizedPhone,
          })
          .eq("id", orgId);

        if (updateErr) throw updateErr;
      } else if (firebaseUid) {
        await updateFirebaseUserProfile(contactName.trim());
        try {
          localStorage.setItem(
            `partping_fb_profile_${firebaseUid}`,
            JSON.stringify({
              contactName: contactName.trim(),
              phone: normalizedPhone,
            })
          );
        } catch {
          // Ignore storage quota/privacy mode errors.
        }
      }

      setPhone(normalizedPhone);
      setSavedMsg("PROFILE UPDATED.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update profile."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if Supabase env is not configured.
    }
    await signOutFirebase();
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 border-b border-black pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            ACCOUNT &amp; ORGANIZATION
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            Profile
          </h1>
        </div>
        {verified && <Badge variant="status">VERIFIED</Badge>}
      </div>

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          LOADING PROFILE...
        </p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-sm font-bold uppercase tracking-wider">
              {orgName || "ORGANIZATION RECORD"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-black font-mono text-xs">
              <div className="grid grid-cols-[150px_1fr]">
                <div className="border-r border-black bg-neutral-50 px-3 py-2.5 font-bold uppercase">
                  TYPE
                </div>
                <div className="px-3 py-2.5 uppercase">
                  {orgType ? orgType.replace("_", " ") : "—"}
                </div>
              </div>
              <div className="grid grid-cols-[150px_1fr]">
                <div className="border-r border-black bg-neutral-50 px-3 py-2.5 font-bold uppercase">
                  AREA
                </div>
                <div className="px-3 py-2.5">{industrialArea || "—"}</div>
              </div>
              <div className="grid grid-cols-[150px_1fr]">
                <div className="border-r border-black bg-neutral-50 px-3 py-2.5 font-bold uppercase">
                  EMAIL
                </div>
                <div className="px-3 py-2.5">{userEmail ?? "—"}</div>
              </div>
            </div>

            <form
              onSubmit={handleSave}
              className="divide-y divide-black border-t border-black"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
                <div className="border-b border-black bg-neutral-50 px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest sm:border-b-0 sm:border-r">
                  CONTACT NAME *
                </div>
                <div className="p-1.5">
                  <Input
                    required
                    placeholder="e.g. Rajesh Deshmukh"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    disabled={saving}
                    className="border-0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
                <div className="border-b border-black bg-neutral-50 px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest sm:border-b-0 sm:border-r">
                  MOBILE (+91) *
                </div>
                <div className="p-1.5">
                  <Input
                    type="tel"
                    required
                    placeholder="9823011001"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={saving}
                    className="border-0"
                  />
                </div>
              </div>

              {(error || savedMsg) && (
                <div className="bg-neutral-100 px-3 py-2.5 font-mono text-xs font-bold">
                  {error || savedMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-3 bg-neutral-50 p-4">
                <Button
                  type="submit"
                  disabled={saving || (!orgId && !firebaseUid)}
                >
                  {saving ? "SAVING..." : "SAVE CHANGES"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSignOut}
                >
                  SIGN OUT
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <AuthGateSheet
        open={needsOnboarding}
        initialStep="onboarding"
        redirectPath="/profile"
        onClose={() => setNeedsOnboarding(false)}
        onReady={() => {
          void loadProfile();
        }}
      />
    </div>
  );
}
