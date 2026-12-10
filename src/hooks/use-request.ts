import { useEffect, useState } from 'react';

import { errorMessage } from '@/data/travel-store';

/** Loads `load()` when `key` changes; `retry` loads again. Null key = don't load. */
export function useRequest<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string | null }>({ key: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return;
    let active = true;
    load().then(
      (data) => { if (active) setState({ key, data, error: null }); },
      (cause) => { if (active) setState({ key, data: null, error: errorMessage(cause) }); },
    );
    return () => { active = false; };
    // `load` is recreated every render; `key` says when to load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  const current = state.key === key ? state : { key, data: null, error: null };
  return { data: current.data, error: current.error, isLoading: Boolean(key) && !current.data && !current.error, retry: () => setAttempt((n) => n + 1) };
}
