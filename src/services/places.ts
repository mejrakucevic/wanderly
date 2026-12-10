import { apiRequest } from '@/lib/api';

/** A pinned place on a plan item or diary entry. */
export type Place = { name: string; lat: number; lng: number; address?: string | null; country_code?: string | null; provider_id?: string | null };
/** A search result: a place plus what kind it is ("hotel", "museum"…). */
export type PlaceResult = Required<Pick<Place, 'name' | 'lat' | 'lng'>> & { address: string | null; country_code: string | null; provider_id: string; kind: string | null };

/** Any place (hotels, museums, addresses), ranked near `near` when given. `submit`: the user pressed Enter. */
export function lookupPlaces(q: string, near?: { lat: number; lng: number } | null, submit = false) {
  const params = new URLSearchParams({ q, limit: '6' });
  // Enter: when live search is down, the server may use its backup search.
  if (submit) params.set('submit', '1');
  if (near) {
    params.set('lat', String(near.lat));
    params.set('lng', String(near.lng));
  }
  return apiRequest<PlaceResult[]>(`/api/places/lookup?${params}`);
}

/** The place as it is saved (without the search-only `kind`). */
export const toPlace = ({ kind: _kind, ...place }: PlaceResult): Place => place;

/** Middle of the trip's other pins, to rank nearby results first; null without pins. */
export function middleOf(places: (Place | null | undefined)[]) {
  const pins = places.filter((p): p is Place => Boolean(p));
  if (!pins.length) return null;
  return { lat: pins.reduce((a, p) => a + p.lat, 0) / pins.length, lng: pins.reduce((a, p) => a + p.lng, 0) / pins.length };
}

export const asPlace = (value: unknown) => (value && typeof value === 'object' && 'name' in value ? value as Place : null);
