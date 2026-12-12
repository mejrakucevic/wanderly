import { apiRequest } from '@/lib/api';

export type CapsuleNote = { id: string; user_id: string; name: string | null; message: string; has_photo: boolean; photo_url: string | null; created_at: string };
export type Capsule = {
  id: string;
  title: string;
  /** `YYYY-MM-DD`; the server decides when that day has come (UTC). */
  opens_on: string;
  is_open: boolean;
  can_delete: boolean;
  i_added: boolean;
  authors: { user_id: string; name: string | null }[];
  /** null while sealed, for everyone. */
  notes: CapsuleNote[] | null;
};
export type NewNote = { message: string; photo_path: string | null };

const path = (tripId: string) => `/api/trips/${encodeURIComponent(tripId)}/capsules`;
const one = (tripId: string, id: string) => `${path(tripId)}/${encodeURIComponent(id)}`;

export const listCapsules = (tripId: string) => apiRequest<Capsule[]>(path(tripId));
/** Starts a capsule with your own sealed message. */
export const createCapsule = (tripId: string, input: NewNote & { title: string; opens_on: string }) => apiRequest<{ id: string }>(path(tripId), 'POST', input);
export const addCapsuleNote = (tripId: string, id: string, input: NewNote) => apiRequest<{ id: string }>(`${one(tripId, id)}/notes`, 'POST', input);
/** Takes your message out, while the capsule is sealed. */
export const removeCapsuleNote = (tripId: string, id: string) => apiRequest<void>(`${one(tripId, id)}/notes`, 'DELETE');
export const deleteCapsule = (tripId: string, id: string) => apiRequest<void>(one(tripId, id), 'DELETE');
