"use client";

import { useState, type MouseEvent } from "react";
import { Crosshair, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NAGPUR_ZONES } from "@/lib/constants/nagpur-zones";
import { cn } from "@/lib/utils";

// Bounding box covering Nagpur industrial belt (Butibori -> Kalmeshwar, Hingna -> MIHAN)
const BOUNDS = {
  minLat: 20.89,
  maxLat: 21.27,
  minLng: 78.88,
  maxLng: 79.12,
};

function clamp(val: number, min: number, max: number) {
  return Math.min(Math.max(val, min), max);
}

function toPercent(lat: number, lng: number) {
  const x =
    ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 100;
  const y =
    ((BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 100;
  return {
    x: clamp(x, 4, 96),
    y: clamp(y, 6, 94),
  };
}

interface LocationPickerProps {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number }) => void;
}

export function LocationPicker({ lat, lng, onChange }: LocationPickerProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const pinPos = toPercent(lat, lng);

  function handleMapClick(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const relY = clamp((e.clientY - rect.top) / rect.height, 0, 1);

    const nextLng = BOUNDS.minLng + relX * (BOUNDS.maxLng - BOUNDS.minLng);
    const nextLat = BOUNDS.maxLat - relY * (BOUNDS.maxLat - BOUNDS.minLat);

    setGeoError(null);
    onChange({
      lat: Number(nextLat.toFixed(6)),
      lng: Number(nextLng.toFixed(6)),
    });
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported in this browser.");
      return;
    }

    setLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
      },
      (err) => {
        setGeoError(
          err.message || "Could not get your GPS location. Tap the map instead."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-muted-foreground">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleUseMyLocation}
          disabled={locating}
        >
          <Crosshair className="mr-1.5 h-3.5 w-3.5" />
          {locating ? "Locating..." : "Use my location"}
        </Button>
      </div>

      {/* Interactive Nagpur industrial belt pin pad */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Tap to drop shop location pin"
        onClick={handleMapClick}
        className="relative h-56 w-full cursor-crosshair overflow-hidden rounded-[2px] border border-black bg-neutral-100 select-none"
      >
        {/* Subtle coordinate grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(to right, hsl(var(--border)) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--border)) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        {/* Nagpur industrial zone reference markers */}
        {NAGPUR_ZONES.map((zone) => {
          const pos = toPercent(zone.lat, zone.lng);
          return (
            <button
              key={zone.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setGeoError(null);
                onChange({ lat: zone.lat, lng: zone.lng });
              }}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-black bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-neutral-700 transition-colors hover:bg-black hover:text-white"
            >
              {zone.shortLabel}
            </button>
          );
        })}

        {/* Dropped Pin */}
        <div
          style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full transition-all duration-150"
        >
          <div className="flex flex-col items-center">
            <div className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-black bg-[#FF5B00] text-white shadow-[2px_2px_0_#000]">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="mt-0.5 h-1.5 w-1.5 rounded-full bg-primary" />
          </div>
        </div>

        <span
          className={cn(
            "pointer-events-none absolute bottom-2 left-2.5 rounded-md bg-background/90 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground"
          )}
        >
          Tap anywhere to drop pin
        </span>
      </div>

      {geoError && (
        <p className="text-xs font-medium text-foreground">{geoError}</p>
      )}
    </div>
  );
}
