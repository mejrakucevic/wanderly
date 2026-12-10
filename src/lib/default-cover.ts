import { useEffect, useState } from 'react';

import { apiRequest } from '@/lib/api';

/** A Wikipedia photo of a trip's destination (or of its country's capital), until the owner adds a cover. */
export type DefaultCover = { image: string | null; title?: string; url?: string; kind?: 'destination' | 'capital'; country_code?: string | null };

// One request per destination per session; failures count as "no photo".
const requests = new Map<string, Promise<DefaultCover>>();
const results = new Map<string, DefaultCover>();

function load(destination: string) {
  let request = requests.get(destination);
  if (!request) {
    request = apiRequest<DefaultCover>(`/api/explore/cover?destination=${encodeURIComponent(destination)}`)
      .catch(() => ({ image: null }))
      .then((cover) => { results.set(destination, cover); return cover; });
    requests.set(destination, request);
  }
  return request;
}

/** The default cover for `destination`, or null while loading, when not wanted, or when there is none. */
export function useDefaultCover(destination: string, wanted: boolean) {
  const key = destination.trim();
  const [cover, setCover] = useState<{ key: string; value: DefaultCover } | null>(null);
  useEffect(() => {
    if (!wanted || !key) return;
    let active = true;
    void load(key).then((value) => { if (active) setCover({ key, value }); });
    return () => { active = false; };
  }, [key, wanted]);
  if (!wanted || !key) return null;
  const value = cover?.key === key ? cover.value : results.get(key) ?? null;
  return value?.image ? value : null;
}
