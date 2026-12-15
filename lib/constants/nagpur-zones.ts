export interface NagpurZone {
  id: string;
  label: string;
  shortLabel: string;
  lat: number;
  lng: number;
}

export const NAGPUR_ZONES: NagpurZone[] = [
  {
    id: "Hingna MIDC",
    label: "Hingna MIDC Industrial Estate",
    shortLabel: "Hingna MIDC",
    lat: 21.1167,
    lng: 78.9936,
  },
  {
    id: "MIHAN",
    label: "MIHAN SEZ & Cargo Hub",
    shortLabel: "MIHAN",
    lat: 21.0558,
    lng: 79.0488,
  },
  {
    id: "Butibori",
    label: "Butibori Industrial Area",
    shortLabel: "Butibori",
    lat: 20.9234,
    lng: 78.9912,
  },
  {
    id: "Kalmeshwar",
    label: "Kalmeshwar MIDC",
    shortLabel: "Kalmeshwar",
    lat: 21.2314,
    lng: 78.9181,
  },
];
