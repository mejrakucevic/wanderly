import { apiRequest } from '@/lib/api';
import type { InvitePreview, Trip, TripInvite, TripMember } from '@/types/models';

const trip = (id: string) => `/api/trips/${encodeURIComponent(id)}`;

export function listMembers(tripId: string) {
  return apiRequest<TripMember[]>(`${trip(tripId)}/members`);
}
export function updateMemberRole(tripId: string, userId: string, role: 'editor' | 'viewer') {
  return apiRequest<{ user_id: string; role: string }>(`${trip(tripId)}/members/${encodeURIComponent(userId)}`, 'PATCH', { role });
}
/** Removes someone (owner), or leaves the trip when `userId` is your own. */
export function removeMember(tripId: string, userId: string) {
  return apiRequest<void>(`${trip(tripId)}/members/${encodeURIComponent(userId)}`, 'DELETE');
}
export function listInvites(tripId: string) {
  return apiRequest<TripInvite[]>(`${trip(tripId)}/invites`);
}
/** `maxUses: null` makes a link anyone in a group chat can use until it expires. */
export function createInvite(tripId: string, role: 'editor' | 'viewer', maxUses: number | null) {
  return apiRequest<TripInvite>(`${trip(tripId)}/invites`, 'POST', { role, max_uses: maxUses });
}
export function revokeInvite(tripId: string, inviteId: string) {
  return apiRequest<void>(`${trip(tripId)}/invites/${encodeURIComponent(inviteId)}`, 'DELETE');
}
export function previewInvite(token: string) {
  return apiRequest<InvitePreview>(`/api/invites/${encodeURIComponent(token)}`);
}
export function acceptInvite(token: string) {
  return apiRequest<Trip>(`/api/invites/${encodeURIComponent(token)}/accept`, 'POST');
}
