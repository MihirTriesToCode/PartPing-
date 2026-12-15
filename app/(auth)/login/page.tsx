import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl font-black">Sign in to PartPing</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Supabase Auth onboarding will be wired here in Phase 3.
        </CardContent>
      </Card>
    </div>
  );
}
