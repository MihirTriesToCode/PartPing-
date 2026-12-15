import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PingPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          Urgent Request
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">
          Ping a Part
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Request Form &amp; Gemini Vision</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Photo upload + server-side Gemini Vision part identification will be
          built here in Phase 4.
        </CardContent>
      </Card>
    </div>
  );
}
