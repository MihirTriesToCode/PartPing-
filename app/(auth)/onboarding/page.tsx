"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getCurrentFirebaseUser } from "@/lib/firebase/client";
import type { OrganizationType } from "@/lib/supabase/types";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import { normalizeIndianPhone } from "@/lib/utils/phone";
import { LocationPicker } from "@/components/onboarding/location-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, getErrorMessage } from "@/lib/utils";

const ORG_TYPES: { value: OrganizationType; label: string; hint: string }[] = [
  { value: "factory", label: "Factory", hint: "Request urgent spares" },
  { value: "dealer", label: "Dealer", hint: "Supply parts from stock" },
  { value: "repair_shop", label: "Repair Shop", hint: "Both request & supply" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const defaultZone = NAGPUR_ZONES[0];

  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [type, setType] = useState<OrganizationType>("factory");
  const [phone, setPhone] = useState("");
  const [industrialArea, setIndustrialArea] = useState(defaultZone.id);
  const [coords, setCoords] = useState({
    lat: defaultZone.lat,
    lng: defaultZone.lng,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getCurrentFirebaseUser().then((fbUser) => {
      if (fbUser?.displayName) {
        setContactName((prev) => prev || fbUser.displayName || "");
      }
    });
  }, []);

  function handleZoneChange(zoneId: string) {
    setIndustrialArea(zoneId);
    const zone = NAGPUR_ZONES.find((z) => z.id === zoneId);
    if (zone) {
      setCoords({ lat: zone.lat, lng: zone.lng });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      setError("Enter a valid 10-digit Indian mobile number.");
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
        router.replace("/login");
        return;
      }

      const { data: existingOrg, error: lookupError } = await supabase
        .from("organizations")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (lookupError) throw lookupError;

      if (!existingOrg?.id) {
        const pointWkt = `SRID=4326;POINT(${coords.lng} ${coords.lat})`;

        const { error: insertError } = await supabase
          .from("organizations")
          .insert({
            owner_id: user.id,
            name: name.trim(),
            contact_name: contactName.trim(),
            type,
            phone: normalizedPhone,
            industrial_area: industrialArea,
            location: pointWkt,
          });

        if (insertError) throw insertError;
      }

      router.replace("/need-a-part");
      router.refresh();
    } catch (err) {
      setError(
        getErrorMessage(err, "Could not save organization. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            One-time setup
          </p>
          <h1 className="text-3xl font-black tracking-tight">
            Register your shop or factory
          </h1>
          <p className="text-sm text-muted-foreground">
            Used by PartPing only. Never shown to buyers or suppliers.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-black">
              Organization Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    required
                    placeholder="e.g. Vidarbha Precision Gears"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">Contact Person</Label>
                  <Input
                    id="contact-name"
                    required
                    placeholder="e.g. Rajesh Deshmukh"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Organization Type</Label>
                <div className="grid grid-cols-3 gap-2">
                  {ORG_TYPES.map((item) => {
                    const selected = type === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setType(item.value)}
                        disabled={loading}
                        className={cn(
                          "rounded-xl border p-3 text-left transition-colors",
                          selected
                            ? "border-foreground bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:bg-secondary"
                        )}
                      >
                        <p className="text-sm font-bold">{item.label}</p>
                        <p
                          className={cn(
                            "mt-0.5 text-[11px]",
                            selected
                              ? "text-primary-foreground/80"
                              : "text-muted-foreground"
                          )}
                        >
                          {item.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Indian Mobile (10 digits)</Label>
                  <Input
                    id="phone"
                    type="tel"
                    required
                    placeholder="9823011001"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="industrial-area">Industrial Area</Label>
                  <select
                    id="industrial-area"
                    value={industrialArea}
                    onChange={(e) => handleZoneChange(e.target.value)}
                    disabled={loading}
                    className="flex h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {NAGPUR_ZONES.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.label}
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
                <p className="rounded-xl border border-foreground bg-secondary px-3.5 py-2.5 text-xs font-semibold text-foreground">
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? "Saving location..." : "Save & Enter PartPing"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
