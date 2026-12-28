import { apiRequest, type Versioned } from '@/lib/api';
import type { Place } from '@/services/places';
import type { Insert, DiaryEntry } from '@/types/models';

export type CreateDiaryEntry = Pick<Insert<'diary_entries'>, 'title' | 'content' | 'entry_date' | 'trip_id' | 'location_id' | 'visibility'> & {
  /** null removes the pin. */
  place?: Place | null;
  /** Post to the Wanderly feed (needs visibility public), or take it off with false. */
  in_feed?: boolean;
};
export type UpdateDiaryEntry = Partial<CreateDiaryEntry>;

export function listDiaryEntries(tripId?: string, limit = 20, offset = 0) {
  const tripFilter = tripId ? `&trip_id=${encodeURIComponent(tripId)}` : '';
  return apiRequest<DiaryEntry[]>(`/api/diary-entries?limit=${limit}&offset=${offset}${tripFilter}`);
}
export function createDiaryEntry(input: CreateDiaryEntry) {
  return apiRequest<DiaryEntry>('/api/diary-entries', 'POST', input);
}
export function updateDiaryEntry(id: string, input: UpdateDiaryEntry & Versioned) {
  return apiRequest<DiaryEntry>(`/api/diary-entries/${encodeURIComponent(id)}`, 'PATCH', input);
}
export function deleteDiaryEntry(id: string) {
  return apiRequest<void>(`/api/diary-entries/${encodeURIComponent(id)}`, 'DELETE');
}
