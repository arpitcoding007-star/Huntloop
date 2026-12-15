/**
 * A place name to a box on the map, with no service to call.
 *
 * Open map data is laid out by position, so a search needs a box: "Delhi,
 * India" has to become one. A country or a continent does not: reading all of
 * it would take minutes, and a search that wide wants a company database.
 */
import { CITIES } from "./data/cities.ts";

export interface Box {
  west: number;
  south: number;
  east: number;
  north: number;
  /** The city as listed, for the result's region. */
  city: string;
  country: string;
}

interface City {
  name: string;
  country: string;
  lat: number;
  lon: number;
  thousands: number;
}

const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.'’-]/g, " ").replace(/\s+/g, " ").trim();

/** Names people still type for cities listed under another. */
const ALSO: Record<string, string> = {
  "new york": "new york city", nyc: "new york city", sf: "san francisco", la: "los angeles", bangalore: "bengaluru", bombay: "mumbai",
  calcutta: "kolkata", madras: "chennai", gurgaon: "gurugram", saigon: "ho chi minh city", kiev: "kyiv", "new delhi": "delhi",
};

let byName: Map<string, City[]> | null = null;
function cities(): Map<string, City[]> {
  if (byName) return byName;
  byName = new Map();
  for (const line of CITIES.split("\n")) {
    const [name, country, lat, lon, thousands] = line.split("|") as [string, string, string, string, string];
    const key = fold(name);
    /* The file is largest first, so the first of a name is its best-known city. */
    byName.set(key, [...(byName.get(key) ?? []), { name, country, lat: Number(lat), lon: Number(lon), thousands: Number(thousands) }]);
  }
  return byName;
}

let countryCodes: Map<string, string> | null = null;
const names = new Intl.DisplayNames(["en"], { type: "region" });
export function countryName(code: string | null | undefined): string | null {
  if (!code || !/^[A-Z]{2}$/.test(code)) return null;
  const name = names.of(code);
  return name && name !== code ? name : null;
}
function countryCode(value: string): string | null {
  if (!countryCodes) {
    countryCodes = new Map([["uk", "GB"], ["usa", "US"], ["us", "US"], ["uae", "AE"], ["england", "GB"], ["america", "US"]]);
    for (const list of cities().values()) {
      for (const c of list) {
        const name = countryName(c.country);
        if (name) countryCodes.set(fold(name), c.country);
      }
    }
  }
  return countryCodes.get(fold(value)) ?? null;
}

/** How far a city reaches from its centre, in kilometres. Generous: the suburbs are where suppliers are. */
const reach = (thousands: number) => (thousands >= 5000 ? 30 : thousands >= 1000 ? 22 : thousands >= 200 ? 14 : 9);

/** The box for "Delhi, India", "Austin, Texas" or "Lyon". Null when it names no city we know. */
export function cityBox(place: string): Box | null {
  const parts = place.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const key = fold(parts[0]!);
  const country = parts.length > 1 ? countryCode(parts.at(-1)!) : null;
  /* "Georgia" and "Singapore" are places of both kinds; a country alone is only a city when one shares its name and it is small enough to read. */
  if (parts.length === 1 && countryCode(key) && !["singapore", "hong kong", "monaco", "luxembourg"].includes(key)) return null;
  const found = (cities().get(ALSO[key] ?? key) ?? []).filter((c) => !country || c.country === country);
  const city = found[0];
  if (!city) return null;
  const km = reach(city.thousands);
  const dLat = km / 111;
  const dLon = km / (111 * Math.max(0.2, Math.cos((city.lat * Math.PI) / 180)));
  return { west: city.lon - dLon, east: city.lon + dLon, south: city.lat - dLat, north: city.lat + dLat, city: city.name, country: city.country };
}
