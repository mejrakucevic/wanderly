/** The facts behind a trip's story: which places, in what order, and how far apart. No app imports, so tests can load it. */

export type StoryPoint = { name: string; lat: number; lng: number; country_code?: string | null };
type Item = { date: string; time?: string | null; place: StoryPoint | null };

/** Straight-line distance in km (haversine). */
export function distanceKm(a: StoryPoint, b: StoryPoint) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Places in the order they were visited; staying at the same spot (within 50 m) counts once. */
export function storyRoute(items: Item[]): StoryPoint[] {
  const route: StoryPoint[] = [];
  const sorted = items.filter((item) => item.place)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'));
  for (const { place } of sorted) {
    const last = route.at(-1);
    if (place && (!last || distanceKm(last, place) > 0.05)) route.push(place);
  }
  return route;
}

export const routeKm = (route: StoryPoint[]) => route.slice(1).reduce((sum, point, index) => sum + distanceKm(route[index], point), 0);

/** How many different places a route has (going back to the hotel isn't a new one). */
export function uniquePlaces(route: StoryPoint[]) {
  return route.reduce<StoryPoint[]>((all, point) => (all.some((other) => distanceKm(other, point) <= 0.05) ? all : [...all, point]), []);
}

export function formatKm(km: number) {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} km`;
}

/** Fits a route into a width × height box with north up, keeping its shape. */
export function projectRoute(route: StoryPoint[], width: number, height: number, padding: number) {
  if (!route.length) return [];
  const midLat = route.reduce((sum, p) => sum + p.lat, 0) / route.length;
  const stretch = Math.cos((midLat * Math.PI) / 180); // a degree of longitude is shorter away from the equator
  // Crossing the date line: keep every point within half a turn of the first one.
  const first = route[0].lng;
  const flat = route.map((p) => ({ x: (first + ((((p.lng - first + 180) % 360) + 360) % 360) - 180) * stretch, y: -p.lat }));
  const minX = Math.min(...flat.map((p) => p.x));
  const minY = Math.min(...flat.map((p) => p.y));
  const spanX = Math.max(...flat.map((p) => p.x)) - minX;
  const spanY = Math.max(...flat.map((p) => p.y)) - minY;
  const scale = Math.min((width - padding * 2) / (spanX || 1e-9), (height - padding * 2) / (spanY || 1e-9));
  const safe = spanX || spanY ? scale : 0;
  return flat.map((p) => ({ x: width / 2 + (p.x - minX - spanX / 2) * safe, y: height / 2 + (p.y - minY - spanY / 2) * safe }));
}

/** The country most of the trip's places are in. */
export function mainCountry(points: StoryPoint[]) {
  const counts = new Map<string, number>();
  for (const { country_code: code } of points) if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
