import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { errorMessage } from '@/data/travel-store';
import { listCapsules, type Capsule } from '@/services/capsules';

/** A trip's time capsules, loaded again whenever the screen comes back into view. */
export function useCapsules(tripId: string) {
  const [capsules, setCapsules] = useState<Capsule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setCapsules(await listCapsules(tripId));
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [tripId]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  return { capsules, error, reload };
}
