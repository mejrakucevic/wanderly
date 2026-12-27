import { apiRequest } from '@/lib/api';

/** Something a friend did in one of your trips (GET /api/updates). */
export type TripUpdate = {
  kind: 'entry' | 'plan' | 'expense' | 'payback' | 'member' | 'capsule';
  trip_id: string;
  trip_title: string;
  item_id: string | null;
  title: string | null;
  actor: { id: string; name: string };
  created_at: string;
};

export function listUpdates(since?: string) {
  return apiRequest<TripUpdate[]>(`/api/updates${since ? `?since=${encodeURIComponent(since)}` : ''}`);
}

/** One line about an update: "Bob wrote “Day one” in Rome". */
export function describeUpdate(update: TripUpdate) {
  const who = update.actor.name;
  const what = update.title ? `“${update.title}”` : null;
  const trip = update.trip_title;
  switch (update.kind) {
    case 'entry': return what ? `${who} wrote ${what} in ${trip}` : `${who} wrote in ${trip}`;
    case 'plan': return what ? `${who} added ${what} to the ${trip} plan` : `${who} added to the ${trip} plan`;
    case 'expense': return what ? `${who} added the expense ${what} in ${trip}` : `${who} added an expense in ${trip}`;
    case 'payback': return `${who} paid someone back in ${trip}`;
    case 'member': return `${who} joined ${trip}`;
    case 'capsule': return `${who} sealed a time capsule in ${trip}`;
  }
}
