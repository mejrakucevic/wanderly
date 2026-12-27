import { apiRequest } from '@/lib/api';
import type { CountryStatus } from '@/services/countries';
import type { UserCity } from '@/types/models';

/** A city or town from the place search (OpenStreetMap via the backend). */
export type PlaceResult = { place_id: string; name: string; country_code: string; region: string | null; latitude: number; longitude: number };

export function searchPlaces(q: string, country?: string, near?: { latitude: number; longitude: number } | null, submit = false) {
  const params = new URLSearchParams({ q });
  // Enter: when live search is down, the server may use its backup search.
  if (submit) params.set('submit', '1');
  if (country) params.set('country', country);
  if (near) {
    params.set('lat', String(near.latitude));
    params.set('lon', String(near.longitude));
  }
  return apiRequest<PlaceResult[]>(`/api/places/search?${params}`);
}
/** A country's biggest cities, biggest first, to pick from without typing. */
export function biggestCities(country: string) {
  return apiRequest<(PlaceResult & { population: number | null })[]>(`/api/places/cities?country=${encodeURIComponent(country)}`);
}
export function listCities() {
  return apiRequest<UserCity[]>('/api/cities');
}
export function addCity(place: PlaceResult, status: CountryStatus, visitedAt?: string | null) {
  const { place_id, name, country_code, region, latitude, longitude } = place;
  return apiRequest<UserCity>('/api/cities', 'POST', { place_id, name, country_code, region, latitude, longitude, status, ...(visitedAt ? { visited_at: visitedAt } : {}) });
}
export function updateCity(id: string, input: { status?: CountryStatus; visited_at?: string | null }) {
  return apiRequest<UserCity>(`/api/cities/${encodeURIComponent(id)}`, 'PATCH', input);
}
export function removeCity(id: string) {
  return apiRequest<void>(`/api/cities/${encodeURIComponent(id)}`, 'DELETE');
}
