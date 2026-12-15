import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ActivityPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          Orders &amp; Quotes
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">
          Activity
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Pings &amp; Stock Responses</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Your outgoing requests and incoming supplier quotes will appear here.
        </CardContent>
      </Card>
    </div>
  );
}
