import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ShareLinks } from '@/components/trips/share-links';
import { coverFor } from '@/components/trips/trip-cover';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { DataStatus } from '@/components/ui/data-status';
import { IconButton } from '@/components/ui/icon-button';
import { SectionHeader } from '@/components/ui/section-header';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage, memberActions } from '@/data/travel-store';
import { memberName } from '@/hooks/use-trip-members';
import { useTheme } from '@/hooks/use-theme';
import * as membersApi from '@/services/members';
import type { Trip, TripInvite, TripMember } from '@/types/models';
import { formatDate } from '@/utils/format';
import { inviteUrl } from '@/utils/invites';

const ROLES = [
  { value: 'editor', label: 'Can edit' },
  { value: 'viewer', label: 'Can view' },
] as const;
const ROLE_LABEL = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' } as const;

type Props = {
  trip: Trip;
  myId: string;
  members: TripMember[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

/** Who is in the trip, their roles, and (for the owner) invite links. */
export function PeopleTab({ trip, myId, members, isLoading, error, reload }: Props) {
  const theme = useTheme();
  const isOwner = trip.role === 'owner';
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  }

  function confirmRemove(member: TripMember) {
    const leaving = member.user_id === myId;
    Alert.alert(
      leaving ? 'Leave this trip?' : `Remove ${memberName(member)}?`,
      leaving ? 'You’ll need a new invite to come back. Your diary entries stay yours.' : 'They will no longer see this trip.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: leaving ? 'Leave' : 'Remove', style: 'destructive', onPress: () => void run(async () => {
            if (leaving) {
              await memberActions.leave(trip.id);
              router.dismissTo('/trips');
            } else {
              await membersApi.removeMember(trip.id, member.user_id);
              await reload();
            }
          }),
        },
      ],
    );
  }

  return (
    <View style={styles.list}>
      <SectionHeader title="Travellers" detail={isOwner ? 'Invite friends to plan the trip and keep a diary together.' : undefined} />
      <DataStatus isLoading={isLoading && members.length === 0} error={error} onRetry={() => void reload()} />
      {members.length > 0 ? (
        <Card>
          {members.map((member, index) => {
            const cover = coverFor(member.user_id);
            return (
              <View key={member.user_id} style={[styles.member, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}>
                <View style={styles.memberRow}>
                  <View style={[styles.avatar, { backgroundColor: cover.background }]}>
                    <ThemedText style={[styles.initial, { color: cover.text }]}>{(member.email ?? '?')[0].toUpperCase()}</ThemedText>
                  </View>
                  <View style={styles.flex}>
                    <ThemedText style={styles.bold} numberOfLines={1}>{memberName(member, myId)}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{member.email ?? 'Account deleted'}</ThemedText>
                  </View>
                  {isOwner && member.role !== 'owner'
                    ? <IconButton icon="person-remove" label={`Remove ${memberName(member)}`} variant="danger" size={36} onPress={() => confirmRemove(member)} />
                    : <RoleBadge label={ROLE_LABEL[member.role]} />}
                </View>
                {isOwner && member.role !== 'owner' ? (
                  <ChipGroup label={`Role of ${memberName(member)}`} options={ROLES} value={member.role}
                    onChange={(role) => void run(async () => { await membersApi.updateMemberRole(trip.id, member.user_id, role); await reload(); })} />
                ) : null}
              </View>
            );
          })}
        </Card>
      ) : null}
      {actionError ? <ThemedText accessibilityRole="alert" themeColor="danger">{actionError}</ThemedText> : null}
      {isOwner ? <><Invites trip={trip} /><ShareLinks trip={trip} /></> : (
        <ActionButton secondary label="Leave this trip" onPress={() => confirmRemove({ user_id: myId, email: null, role: trip.role, joined_at: '' })} />
      )}
    </View>
  );
}

function RoleBadge({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: theme.accent }]}>
      <ThemedText type="smallBold" themeColor="primary">{label}</ThemedText>
    </View>
  );
}

/** Owner only: make an invite link and share it; see and revoke open links. */
function Invites({ trip }: { trip: Trip }) {
  const theme = useTheme();
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [onePerson, setOnePerson] = useState(true);
  const [created, setCreated] = useState<TripInvite | null>(null);
  const [invites, setInvites] = useState<TripInvite[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setInvites(await membersApi.listInvites(trip.id));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [trip.id]);
  useEffect(() => {
    let active = true;
    membersApi.listInvites(trip.id)
      .then((rows) => { if (active) setInvites(rows); })
      .catch((cause) => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; };
  }, [trip.id]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const invite = await membersApi.createInvite(trip.id, role, onePerson ? 1 : null);
      setCreated(invite);
      await load();
      if (invite.token) await share(invite.token);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function share(token: string) {
    try {
      await Share.share({ message: `Join my trip “${trip.title}” on Wanderly: ${inviteUrl(token)}` });
    } catch {
      // Sharing was cancelled or isn't available; the link is still shown below.
    }
  }

  async function revoke(invite: TripInvite) {
    setError(null);
    try {
      await membersApi.revokeInvite(trip.id, invite.id);
      if (created?.id === invite.id) setCreated(null);
      await load();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const open = invites.filter((invite) => invite.max_uses === null || invite.uses < invite.max_uses);
  return (
    <View style={styles.list}>
      <SectionHeader title="Invite links" detail="Anyone with the link can join after signing in. Links expire after 7 days." />
      <Card>
        <ChipGroup label="Role for new people" options={ROLES} value={role} onChange={setRole} />
        <View style={styles.row}>
          <Chip label={onePerson ? 'One person' : 'Group link'} selected={!onePerson} onPress={() => setOnePerson((value) => !value)} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
            {onePerson ? 'Works once. Tap for a link a whole group chat can use.' : 'Everyone with the link can join until it expires.'}
          </ThemedText>
        </View>
        <ActionButton label="Create and share invite link" loading={busy} onPress={() => void create()} />
        {created?.token ? (
          <View style={[styles.link, { borderColor: theme.border, backgroundColor: theme.background }]}>
            <ThemedText type="small" themeColor="textSecondary">Your link (shown only now):</ThemedText>
            <ThemedText selectable type="small">{inviteUrl(created.token)}</ThemedText>
            <ActionButton secondary label="Share again" onPress={() => void share(created.token!)} />
          </View>
        ) : null}
        {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}
      </Card>
      {open.length > 0 ? (
        <Card>
          {open.map((invite, index) => (
            <View key={invite.id} style={[styles.memberRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: Spacing.two }]}>
              <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
                <AppIcon name="link" color={theme.primary} size={18} />
              </View>
              <View style={styles.flex}>
                <ThemedText style={styles.bold}>{ROLE_LABEL[invite.role]}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {invite.max_uses === null ? `${invite.uses} joined` : `${invite.uses} of ${invite.max_uses} used`} · until {formatDate(invite.expires_at.slice(0, 10), { day: 'numeric', month: 'short' })}
                </ThemedText>
              </View>
              <IconButton icon="trash" label="Revoke invite link" variant="danger" size={36} onPress={() => void revoke(invite)} />
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three },
  member: { gap: Spacing.two, paddingVertical: Spacing.two },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  avatar: { width: 40, height: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  initial: { fontWeight: '700' },
  bold: { fontWeight: '700' },
  flex: { flex: 1 },
  badge: { borderRadius: Radius.pill, paddingHorizontal: Spacing.two + 2, paddingVertical: Spacing.half },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  link: { borderWidth: 1, borderRadius: Radius.small, padding: Spacing.three, gap: Spacing.two },
});
