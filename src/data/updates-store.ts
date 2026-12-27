/**
 * Friends' updates in your trips: the list for the Updates screen, how many are new, and which ones
 * have already been shown as a notification. "Seen" and "notified" times are kept on the phone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { notifyNow } from '@/lib/notifications';
import { describeUpdate, listUpdates, type TripUpdate } from '@/services/updates';

const SEEN_KEY = 'wanderly.updates.seen';
const NOTIFIED_KEY = 'wanderly.updates.notified';

type State = { items: TripUpdate[]; seenAt: string | null; loaded: boolean };
let state: State = { items: [], seenAt: null, loaded: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};

let refreshing: Promise<void> | null = null;
/** Loads the latest updates and sends one notification for those not notified yet. */
export function refreshUpdates() {
  refreshing ??= (async () => {
    try {
      const [items, seenAt, notifiedAt] = await Promise.all([listUpdates(), AsyncStorage.getItem(SEEN_KEY), AsyncStorage.getItem(NOTIFIED_KEY)]);
      set({ items, seenAt, loaded: true });
      const fresh = items.filter((item) => item.created_at > (notifiedAt ?? seenAt ?? ''));
      if (items[0]) await AsyncStorage.setItem(NOTIFIED_KEY, items[0].created_at);
      // The first time, everything is old news: no notification for it.
      if (!fresh.length || (!notifiedAt && !seenAt)) return;
      const [first] = fresh;
      await notifyNow(
        fresh.length === 1 ? first.trip_title : `${fresh.length} new things in your trips`,
        fresh.length === 1 ? describeUpdate(first) : fresh.slice(0, 3).map(describeUpdate).join('\n'),
        { tripId: first.trip_id },
      );
    } catch {
      // Offline or signed out: try again next time.
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Everything up to now has been seen (the Updates screen was opened). */
export async function markUpdatesSeen() {
  const newest = state.items[0]?.created_at;
  if (!newest || newest === state.seenAt) return;
  set({ seenAt: newest });
  await AsyncStorage.multiSet([[SEEN_KEY, newest], [NOTIFIED_KEY, newest]]);
}

export function useUpdates() {
  const current = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => state);
  const unread = current.items.filter((item) => item.created_at > (current.seenAt ?? '')).length;
  return { ...current, unread };
}
