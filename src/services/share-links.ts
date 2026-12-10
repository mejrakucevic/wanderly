import * as Linking from 'expo-linking';

import { apiRequest, publicRequest } from '@/lib/api';

/** Public read-only links to a trip (owner only), and what a visitor sees. */
export type ShareLink = {
  id: string;
  trip_id: string;
  label: string | null;
  show_plan: boolean;
  show_diary: boolean;
  expires_at: string | null;
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
};
/** What a visitor sees of a pin. */
export type PublicPlace = { name: string; address: string | null; lat: number; lng: number };
export type PublicTrip = {
  trip: { title: string; destination: string; start_date: string; end_date: string; description: string | null; cover_url: string | null };
  plan: { category: string; icon: string | null; title: string; description: string | null; activity_date: string; end_date: string | null; start_time: string | null; place: PublicPlace | null }[] | null;
  diary: { title: string; content: string; entry_date: string; place: PublicPlace | null }[] | null;
};

const path = (tripId: string) => `/api/trips/${encodeURIComponent(tripId)}/share-links`;

export const listShareLinks = (tripId: string) => apiRequest<ShareLink[]>(path(tripId));
/** The token comes back only here; build the link from it right away. */
export const createShareLink = (tripId: string, input: { label?: string | null; show_plan?: boolean; show_diary?: boolean; expires_in_days?: number }) =>
  apiRequest<ShareLink & { token: string }>(path(tripId), 'POST', input);
export const updateShareLink = (tripId: string, linkId: string, input: { label?: string | null; show_plan?: boolean; show_diary?: boolean }) =>
  apiRequest<ShareLink>(`${path(tripId)}/${encodeURIComponent(linkId)}`, 'PATCH', input);
export const revokeShareLink = (tripId: string, linkId: string) => apiRequest<void>(`${path(tripId)}/${encodeURIComponent(linkId)}`, 'DELETE');
export const getPublicTrip = (token: string) => publicRequest<PublicTrip>(`/api/public/trips/${encodeURIComponent(token)}`);

/** The link to send: opens the public page of the app (on the web, in any browser). */
export const shareLinkUrl = (token: string) => Linking.createURL(`share/${token}`);
