import { apiRequest } from '@/lib/api';
import type { Place } from '@/services/places';

/** What others see of a person in the feed. */
export type Author = { id: string; name: string; username: string | null; avatar_url: string | null };
export type Post = {
  id: string;
  title: string;
  content: string;
  entry_date: string;
  place: (Place & { country_code: string | null }) | null;
  posted_at: string;
  mine: boolean;
  author: Author;
  photos: { id: string; url: string | null }[];
};
export type PersonResult = Author & { posts: number };
export type PublicPerson = PersonResult & { bio: string | null };

/** Posted public entries, newest first; `before` = posted_at of the last post shown. */
export function getFeed({ limit = 20, before, author }: { limit?: number; before?: string; author?: string } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set('before', before);
  if (author) params.set('author', author);
  return apiRequest<Post[]>(`/api/feed?${params}`);
}
export const searchPeople = (q: string) => apiRequest<PersonResult[]>(`/api/people?q=${encodeURIComponent(q)}`);
export const getPerson = (id: string) => apiRequest<PublicPerson>(`/api/people/${encodeURIComponent(id)}`);
