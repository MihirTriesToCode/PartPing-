import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";

export default function ShopPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          Factory / Repair Shop
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">
          Shop Profile
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nagpur Service Zones</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Supported industrial clusters for PostGIS radius matching:</p>
          <ul className="list-disc pl-5 text-foreground">
            {NAGPUR_ZONES.map((zone) => (
              <li key={zone.id}>{zone.label}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
