import { useEffect, useState } from 'react';

import { errorMessage } from '@/data/travel-store';
import { listMembers } from '@/services/members';
import type { Trip, TripRole } from '@/types/models';

export type TravelFriend = { userId: string; email: string | null; trips: { trip: Trip; role: TripRole }[] };

/**
 * Everyone you share at least one trip with, from the member lists of your trips, with the trips
 * you share. Reloads when your list of trips changes (e.g. after joining one).
 */
export function useTravelFriends(trips: Trip[], myId: string | undefined, reloadKey = 0) {
  const [friends, setFriends] = useState<TravelFriend[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const tripKey = trips.map((t) => t.id).join(',');

  useEffect(() => {
    let active = true;
    Promise.all(trips.map(async (trip) => ({ trip, members: await listMembers(trip.id) })))
      .then((results) => {
        if (!active) return;
        const byUser = new Map<string, TravelFriend>();
        for (const { trip, members } of results) {
          for (const member of members) {
            if (member.user_id === myId) continue;
            const friend = byUser.get(member.user_id) ?? { userId: member.user_id, email: member.email, trips: [] };
            friend.trips.push({ trip, role: member.role });
            byUser.set(member.user_id, friend);
          }
        }
        setFriends([...byUser.values()].sort((a, b) => b.trips.length - a.trips.length || (a.email ?? '').localeCompare(b.email ?? '')));
        setError(null);
        setIsLoading(false);
      }, (cause) => {
        if (!active) return;
        setError(errorMessage(cause));
        setIsLoading(false);
      });
    return () => { active = false; };
    // tripKey stands for `trips`: reload only when the set of trips changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripKey, myId, reloadKey]);

  return { friends, error, isLoading };
}
