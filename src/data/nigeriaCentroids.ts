export interface StateCentroid {
  state: string;
  capital: string;
  lat: number;
  lng: number;
}

/**
 * Canonical 37-entry coordinates matching STATE_NAMES in src/data/nigeria.ts exactly.
 * Used for nearest-state GPS detection and fallback map framing.
 */
export const NIGERIA_STATE_CENTROIDS: StateCentroid[] = [
  { state: "Abia", capital: "Umuahia", lat: 5.5249, lng: 7.4946 },
  { state: "Adamawa", capital: "Yola", lat: 9.2035, lng: 12.4954 },
  { state: "Akwa Ibom", capital: "Uyo", lat: 5.0377, lng: 7.9128 },
  { state: "Anambra", capital: "Awka", lat: 6.2107, lng: 7.0741 },
  { state: "Bauchi", capital: "Bauchi", lat: 10.3158, lng: 9.8442 },
  { state: "Bayelsa", capital: "Yenagoa", lat: 4.9267, lng: 6.2676 },
  { state: "Benue", capital: "Makurdi", lat: 7.7322, lng: 8.5391 },
  { state: "Borno", capital: "Maiduguri", lat: 11.8311, lng: 13.151 },
  { state: "Cross River", capital: "Calabar", lat: 4.9757, lng: 8.3417 },
  { state: "Delta", capital: "Asaba", lat: 6.1982, lng: 6.7319 },
  { state: "Ebonyi", capital: "Abakaliki", lat: 6.3249, lng: 8.1137 },
  { state: "Edo", capital: "Benin City", lat: 6.335, lng: 5.6037 },
  { state: "Ekiti", capital: "Ado-Ekiti", lat: 7.6211, lng: 5.2215 },
  { state: "Enugu", capital: "Enugu", lat: 6.4402, lng: 7.4943 },
  { state: "Federal Capital Territory (Abuja)", capital: "Abuja", lat: 9.0765, lng: 7.3986 },
  { state: "Gombe", capital: "Gombe", lat: 10.2897, lng: 11.171 },
  { state: "Imo", capital: "Owerri", lat: 5.4891, lng: 7.0176 },
  { state: "Jigawa", capital: "Dutse", lat: 11.7562, lng: 9.3389 },
  { state: "Kaduna", capital: "Kaduna", lat: 10.5105, lng: 7.4165 },
  { state: "Kano", capital: "Kano", lat: 12.0022, lng: 8.592 },
  { state: "Katsina", capital: "Katsina", lat: 12.9908, lng: 7.6018 },
  { state: "Kebbi", capital: "Birnin Kebbi", lat: 12.4539, lng: 4.1975 },
  { state: "Kogi", capital: "Lokoja", lat: 7.7969, lng: 6.7405 },
  { state: "Kwara", capital: "Ilorin", lat: 8.4966, lng: 4.5421 },
  { state: "Lagos", capital: "Ikeja", lat: 6.6018, lng: 3.3515 },
  { state: "Nasarawa", capital: "Lafia", lat: 8.4939, lng: 8.5153 },
  { state: "Niger", capital: "Minna", lat: 9.6139, lng: 6.5569 },
  { state: "Ogun", capital: "Abeokuta", lat: 7.1475, lng: 3.3619 },
  { state: "Ondo", capital: "Akure", lat: 7.2571, lng: 5.2058 },
  { state: "Osun", capital: "Osogbo", lat: 7.7827, lng: 4.5418 },
  { state: "Oyo", capital: "Ibadan", lat: 7.3775, lng: 3.947 },
  { state: "Plateau", capital: "Jos", lat: 9.8965, lng: 8.8583 },
  { state: "Rivers", capital: "Port Harcourt", lat: 4.8156, lng: 7.0498 },
  { state: "Sokoto", capital: "Sokoto", lat: 13.0059, lng: 5.2476 },
  { state: "Taraba", capital: "Jalingo", lat: 8.8937, lng: 11.3596 },
  { state: "Yobe", capital: "Damaturu", lat: 11.747, lng: 11.9608 },
  { state: "Zamfara", capital: "Gusau", lat: 12.1702, lng: 6.6641 },
];

export const STATE_CENTROID_MAP: Record<string, StateCentroid> = Object.fromEntries(
  NIGERIA_STATE_CENTROIDS.map((c) => [c.state, c]),
);

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isWithinNigeriaRadius(lat: number, lng: number): boolean {
  // Distance from geographic centre of Nigeria (near Abuja/Minna)
  return haversineKm(lat, lng, 9.082, 8.6753) <= 1500;
}

export function findNearestState(lat: number, lng: number): StateCentroid | null {
  if (!isWithinNigeriaRadius(lat, lng)) return null;
  let best: StateCentroid | null = null;
  let bestDist = Infinity;
  for (const c of NIGERIA_STATE_CENTROIDS) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

export function getTodayWat(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

export function formatDistanceLabel(km: number, precision: string): string {
  const rounded = km < 10 ? km.toFixed(1) : Math.round(km).toString();
  return precision === "city_approx" ? `~${rounded} km` : `${rounded} km`;
}

export function googleMapsDirectionsUrl(
  destination: { lat?: number | null; lng?: number | null; address?: string | null; name: string; city?: string | null; state: string },
  origin?: { lat: number; lng: number } | null,
): string {
  const params = new URLSearchParams({ api: "1" });
  const dest =
    destination.lat != null && destination.lng != null
      ? `${destination.lat},${destination.lng}`
      : [destination.name, destination.address, destination.city, destination.state, "Nigeria"]
          .filter(Boolean)
          .join(", ");
  params.set("destination", dest);
  if (origin) {
    params.set("origin", `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
