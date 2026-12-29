import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FeedView } from '@/components/social/feed-view';
import { PeopleView } from '@/components/social/people-view';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { DataStatus } from '@/components/ui/data-status';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stagger } from '@/components/ui/stagger';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { useTravelFriends, type TravelFriend } from '@/hooks/use-travel-friends';
import { useAuth } from '@/providers/auth-provider';

const ROLE: Record<string, string> = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' };
type FriendsView = 'feed' | 'people' | 'buddies';
const VIEWS = [
  { value: 'feed', label: 'Feed' },
  { value: 'people', label: 'People' },
  { value: 'buddies', label: 'Travel buddies' },
] as const;

/**
 * The Wanderly feed, finding people, and the people you travel with (everyone in your shared trips).
 * Opened from your profile.
 */
export default function FriendsScreen() {
  const myId = useAuth().session?.user.id;
  const travel = useTravelData();
  const [reloads, setReloads] = useState(0);
  const [view, setView] = useState<FriendsView>('feed');
  const { friends, error, isLoading } = useTravelFriends(travel.trips, myId, reloads);
  const reload = () => {
    setReloads((n) => n + 1);
    void travel.reload();
  };

  return (
    <Screen
      showBack
      title="Friends"
      action={view === 'feed' && travel.trips.length > 0
        ? <IconButton icon="edit" label="Write a post" onPress={() => router.push({ pathname: '/entry-form', params: { post: '1' } })} />
        : undefined}
      onRefresh={reload}
      refreshing={isLoading && friends.length > 0}>
      <SegmentedControl segments={VIEWS} value={view} onChange={setView} />
      {view === 'feed' ? <FeedView reloadKey={reloads} /> : null}
      {view === 'people' ? <PeopleView /> : null}
      {view === 'buddies' ? (
      <>
      <DataStatus isLoading={(isLoading || travel.isLoading) && friends.length === 0} error={error ?? travel.error} onRetry={reload} />

      {friends.length > 0 ? (
        <>
          <ThemedText themeColor="textSecondary">People you share trips with. Invite more from a trip’s People tab.</ThemedText>
          {friends.map((friend, index) => <Stagger key={friend.userId} index={index}><FriendCard friend={friend} /></Stagger>)}
        </>
      ) : null}

      {!isLoading && !travel.isLoading && !error && friends.length === 0 ? (
        <>
          <EmptyState
            icon="people"
            title="Travel together"
            description="Open a trip, go to its People tab and send an invite link. Everyone who joins shows up here."
          />
          <ActionButton label="Go to my trips" onPress={() => router.navigate('/trips')} />
          <ActionButton secondary label="I got an invite link" onPress={() => router.push('/join-trip')} />
        </>
      ) : null}
      </>
      ) : null}
    </Screen>
  );
}

function FriendCard({ friend }: { friend: TravelFriend }) {
  const theme = useTheme();
  const name = friend.email ? friend.email.split('@')[0] : 'Deleted account';
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
          <ThemedText style={styles.initial} themeColor="primary">{name.charAt(0).toUpperCase()}</ThemedText>
        </View>
        <View style={styles.flex}>
          <ThemedText style={styles.name} numberOfLines={1}>{name}</ThemedText>
          {friend.email ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{friend.email}</ThemedText> : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {friend.trips.length} trip{friend.trips.length === 1 ? '' : 's'}
        </ThemedText>
      </View>
      {friend.trips.map(({ trip, role }) => (
        <Pressable
          key={trip.id}
          accessibilityRole="button"
          accessibilityLabel={`${trip.title}, ${name}: ${ROLE[role]}`}
          onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
          style={({ pressed }) => [styles.trip, { borderTopColor: theme.border }, pressed && { opacity: 0.7 }]}>
          <AppIcon name="trips" color={theme.textSecondary} size={18} />
          <ThemedText style={styles.flex} numberOfLines={1}>{trip.title}</ThemedText>
          <ThemedText type="small" themeColor={role === 'owner' ? 'primary' : 'textSecondary'}>{ROLE[role]}</ThemedText>
          <AppIcon name="chevron" color={theme.textSecondary} size={16} />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingBottom: Spacing.two },
  avatar: { width: 48, height: 48, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  name: { fontWeight: '700', fontSize: 18 },
  flex: { flex: 1 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth },
});
