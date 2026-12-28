import { apiRequest } from '@/lib/api';

/**
 * Asks the server to remove my photos of trips, diary entries and capsules that were deleted
 * (also ones deleted by a trip's owner while I was away). Pure tidy-up: errors are ignored.
 */
export async function removeDeletedPhotos() {
  try {
    await apiRequest<{ removed: number }>('/api/storage/cleanup', 'POST');
  } catch {
    // An older server without this endpoint, or offline: try again next time.
  }
}
