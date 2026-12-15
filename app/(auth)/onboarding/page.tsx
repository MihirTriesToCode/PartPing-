import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl font-black">Shop Onboarding</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Factory / repair shop registration &amp; Nagpur MIDC/MIHAN location
          pin will be wired here in Phase 3.
        </CardContent>
      </Card>
    </div>
  );
}
