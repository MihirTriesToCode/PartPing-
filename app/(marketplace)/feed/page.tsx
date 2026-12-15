import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function FeedPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            Nagpur • MIDC &amp; MIHAN
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">
            Live Part Pings
          </h1>
        </div>
        <Badge variant="status">Ready</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project Foundation Ready</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Nearby urgent spare-part requests and stock responses will stream here
          once Supabase PostGIS &amp; Realtime are connected in Phase 2–4.
        </CardContent>
      </Card>
    </div>
  );
}
