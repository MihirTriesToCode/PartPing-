export interface NagpurZone {
  id: string;
  label: string;
  shortLabel: string;
  lat: number;
  lng: number;
}

export const NAGPUR_ZONES: NagpurZone[] = [
  {
    id: "midc-hingna",
    label: "MIDC Hingna Industrial Estate",
    shortLabel: "MIDC Hingna",
    lat: 21.1167,
    lng: 78.9936,
  },
  {
    id: "mihan",
    label: "MIHAN SEZ & Cargo Hub",
    shortLabel: "MIHAN",
    lat: 21.0558,
    lng: 79.0488,
  },
  {
    id: "midc-butibori",
    label: "MIDC Butibori Industrial Area",
    shortLabel: "Butibori",
    lat: 20.9234,
    lng: 78.9912,
  },
  {
    id: "midc-kalmeshwar",
    label: "MIDC Kalmeshwar",
    shortLabel: "Kalmeshwar",
    lat: 21.2314,
    lng: 78.9181,
  },
];
