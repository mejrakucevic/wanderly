import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ShareLinks } from '@/components/trips/share-links';
import { coverFor } from '@/components/trips/trip-cover';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { DataStatus } from '@/components/ui/data-status';
import { IconButton } from '@/components/ui/icon-button';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage, memberActions } from '@/data/travel-store';
import { memberName } from '@/hooks/use-trip-members';
import { useTheme } from '@/hooks/use-theme';
import * as membersApi from '@/services/members';
import type { Trip, TripInvite, TripMember } from '@/types/models';
import { formatDate } from '@/utils/format';
import { inviteUrl } from '@/utils/invites';
import { showAlert } from '@/lib/alert';

const ROLE_LABEL = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' } as const;

type Props = {
  trip: Trip;
  myId: string;
  members: TripMember[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

/**
 * Who is in the trip, with one clear action: invite friends. The owner taps a person to change
 * their role or remove them; open invite links and "follow my trip" links sit under
 * "More sharing options".
 */
export function PeopleTab({ trip, myId, members, isLoading, error, reload }: Props) {
  const theme = useTheme();
  const isOwner = trip.role === 'owner';
  const [actionError, setActionError] = useState<string | null>(null);
  const [invites, setInvites] = useState<TripInvite[]>([]);
  const [inviting, setInviting] = useState(false);
  const [more, setMore] = useState(false);

  const loadInvites = useCallback(async () => {
    if (!isOwner) return;
    try {
      setInvites(await membersApi.listInvites(trip.id));
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  }, [isOwner, trip.id]);
  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    membersApi.listInvites(trip.id)
      .then((rows) => { if (active) setInvites(rows); })
      .catch((cause) => { if (active) setActionError(errorMessage(cause)); });
    return () => { active = false; };
  }, [isOwner, trip.id]);

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  }

  /** Asks what new people may do, then makes a group link (7 days) and opens the share sheet. */
  function invite() {
    const make = (role: 'editor' | 'viewer') => void run(async () => {
      setInviting(true);
      try {
        const created = await membersApi.createInvite(trip.id, role, null);
        await loadInvites();
        if (created.token) {
          await Share.share({ message: `Join my trip “${trip.title}” on Wanderly: ${inviteUrl(created.token)}` }).catch(() => undefined);
        }
      } finally {
        setInviting(false);
      }
    });
    showAlert('Invite friends', 'Send a link in any chat. Everyone who opens it in the next 7 days can join.', [
      { text: 'They can plan with me', onPress: () => make('editor') },
      { text: 'They can only look', onPress: () => make('viewer') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function manage(member: TripMember) {
    const name = memberName(member);
    const other = member.role === 'editor' ? 'viewer' : 'editor';
    showAlert(name, `${ROLE_LABEL[member.role]} · ${member.email ?? 'Account deleted'}`, [
      {
        text: other === 'editor' ? 'Let them edit the plan' : 'Make view only',
        onPress: () => void run(async () => { await membersApi.updateMemberRole(trip.id, member.user_id, other); await reload(); }),
      },
      { text: 'Remove from trip', style: 'destructive', onPress: () => confirmRemove(member) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function confirmRemove(member: TripMember) {
    const leaving = member.user_id === myId;
    showAlert(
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

  const open = invites.filter((item) => item.max_uses === null || item.uses < item.max_uses);
  const alone = members.length <= 1;
  return (
    <View style={styles.list}>
      {isOwner ? (
        <Animated.View entering={FadeInDown.duration(300)}>
          <Card style={styles.inviteCard}>
            <View style={[styles.inviteIcon, { backgroundColor: theme.accent }]}>
              <AppIcon name="people" color={theme.primary} size={26} />
            </View>
            <ThemedText style={styles.title}>{alone ? 'Travelling with friends?' : 'Invite more friends'}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              Plan together, split costs and keep a diary of the trip.
            </ThemedText>
            <ActionButton label="Invite friends" loading={inviting} onPress={invite} />
          </Card>
        </Animated.View>
      ) : null}

      <DataStatus isLoading={isLoading && members.length === 0} error={error} onRetry={() => void reload()} />
      {members.length > 0 ? (
        <Card style={styles.members}>
          {members.map((member, index) => {
            const cover = coverFor(member.user_id);
            const canManage = isOwner && member.role !== 'owner';
            return (
              <Animated.View key={member.user_id} entering={FadeInDown.delay(index * 50).duration(280)} layout={LinearTransition.duration(220)}>
                <Pressable
                  accessibilityRole={canManage ? 'button' : undefined}
                  accessibilityLabel={`${memberName(member, myId)}, ${ROLE_LABEL[member.role]}`}
                  accessibilityHint={canManage ? 'Change their role or remove them' : undefined}
                  disabled={!canManage}
                  onPress={() => manage(member)}
                  style={({ pressed }) => [styles.memberRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }, pressed && { opacity: 0.7 }]}>
                  <View style={[styles.avatar, { backgroundColor: cover.background }]}>
                    <ThemedText style={[styles.initial, { color: cover.text }]}>{(member.email ?? '?')[0].toUpperCase()}</ThemedText>
                  </View>
                  <View style={styles.flex}>
                    <ThemedText style={styles.bold} numberOfLines={1}>{memberName(member, myId)}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{ROLE_LABEL[member.role]}</ThemedText>
                  </View>
                  {canManage ? <AppIcon name="more" color={theme.textSecondary} size={20} /> : null}
                </Pressable>
              </Animated.View>
            );
          })}
        </Card>
      ) : null}
      {actionError ? <ThemedText accessibilityRole="alert" themeColor="danger">{actionError}</ThemedText> : null}

      {isOwner ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: more }}
            onPress={() => setMore((value) => !value)}
            style={({ pressed }) => [styles.disclosure, pressed && { opacity: 0.7 }]}>
            <ThemedText type="smallBold" themeColor="textSecondary">More sharing options</ThemedText>
            <View style={{ transform: [{ rotate: more ? '-90deg' : '90deg' }] }}>
              <AppIcon name="chevron" color={theme.textSecondary} size={16} />
            </View>
          </Pressable>
          {more ? (
            <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={styles.list}>
              <OpenInvites invites={open} onRevoke={(item) => void run(async () => { await membersApi.revokeInvite(trip.id, item.id); await loadInvites(); })} />
              <ShareLinks trip={trip} />
            </Animated.View>
          ) : null}
        </>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => confirmRemove({ user_id: myId, email: null, role: trip.role, joined_at: '' })} style={styles.disclosure}>
          <ThemedText type="smallBold" themeColor="danger">Leave this trip</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

/** Invite links that still work, to revoke one that went to the wrong chat. */
function OpenInvites({ invites, onRevoke }: { invites: TripInvite[]; onRevoke: (invite: TripInvite) => void }) {
  const theme = useTheme();
  return (
    <Card style={styles.members}>
      <ThemedText type="smallBold">Open invite links</ThemedText>
      {invites.length === 0 ? <ThemedText type="small" themeColor="textSecondary">None right now. “Invite friends” makes one.</ThemedText> : null}
      {invites.map((item) => (
        <View key={item.id} style={styles.memberRow}>
          <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
            <AppIcon name="link" color={theme.primary} size={18} />
          </View>
          <View style={styles.flex}>
            <ThemedText style={styles.bold}>{ROLE_LABEL[item.role]}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {item.max_uses === null ? `${item.uses} joined` : `${item.uses} of ${item.max_uses} used`} · until {formatDate(item.expires_at.slice(0, 10), { day: 'numeric', month: 'short' })}
            </ThemedText>
          </View>
          <IconButton icon="trash" label="Revoke invite link" variant="danger" size={36} onPress={() => onRevoke(item)} />
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three },
  inviteCard: { alignItems: 'center', gap: Spacing.two, padding: Spacing.four },
  inviteIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  center: { textAlign: 'center' },
  members: { gap: Spacing.two },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56, paddingVertical: Spacing.one },
  avatar: { width: 40, height: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  initial: { fontWeight: '700' },
  bold: { fontWeight: '700' },
  flex: { flex: 1 },
  disclosure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, minHeight: 44 },
});
