import { apiRequest } from '@/lib/api';

export type DiaryPhoto = { id: string; entry_id: string; user_id: string; storage_path: string; sort_order: number; url: string | null };

const path = (entryId: string) => `/api/diary-entries/${encodeURIComponent(entryId)}/photos`;

export const listPhotos = (entryId: string) => apiRequest<DiaryPhoto[]>(path(entryId));
/** Registers a photo already uploaded with `uploadTripPhoto`. */
export const addPhoto = (entryId: string, storagePath: string) => apiRequest<DiaryPhoto>(path(entryId), 'POST', { storage_path: storagePath });
export const deletePhoto = (entryId: string, photoId: string) => apiRequest<void>(`${path(entryId)}/${encodeURIComponent(photoId)}`, 'DELETE');
