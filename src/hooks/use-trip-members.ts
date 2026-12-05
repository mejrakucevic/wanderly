import { useCallback, useEffect, useState } from 'react';

import { errorMessage } from '@/data/travel-store';
import { listMembers } from '@/services/members';
import type { TripMember } from '@/types/models';

/** Everyone in a trip (owner first), loaded when the trip screen opens. */
export function useTripMembers(tripId: string | undefined) {
  const [members, setMembers] = useState<TripMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(tripId));

  useEffect(() => {
    if (!tripId) return;
    let active = true;
    listMembers(tripId)
      .then((rows) => { if (active) { setMembers(rows); setError(null); } })
      .catch((cause) => { if (active) setError(errorMessage(cause)); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [tripId]);

  /** Loads the list again, e.g. after a role change or removing someone. */
  const reload = useCallback(async () => {
    if (!tripId) return;
    setIsLoading(true);
    setError(null);
    try {
      setMembers(await listMembers(tripId));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setIsLoading(false);
    }
  }, [tripId]);

  return { members, error, isLoading, reload };
}

/** Short name for a member: the part of the email before @. */
export function memberName(member: TripMember | undefined, myId?: string) {
  if (!member) return 'Someone';
  if (member.user_id === myId) return 'You';
  return member.email ? member.email.split('@')[0] : 'Deleted account';
}
