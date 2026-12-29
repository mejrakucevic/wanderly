import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { markUpdatesSeen, refreshUpdates, useUpdates } from '@/data/updates-store';
import { useTheme } from '@/hooks/use-theme';
import { describeUpdate, type TripUpdate } from '@/services/updates';
import { remindersAvailable } from '@/lib/notifications';

const ICONS = { entry: 'diary', plan: 'calendar', expense: 'wallet', payback: 'wallet', member: 'profile', capsule: 'clock' } as const;

/** What friends did lately in your trips, newest first; opening it marks everything as seen. */
export default function UpdatesScreen() {
  const { items, seenAt, loaded } = useUpdates();
  // What was new when the screen opened stays highlighted while you look at it.
  const [newSince] = useState(seenAt);

  useEffect(() => {
    void refreshUpdates().then(markUpdatesSeen);
  }, []);

  return (
    <Screen showBack title="Updates" eyebrow="Your trips">
      {loaded && !items.length ? (
        <EmptyState icon="trips" title="Nothing new" description="When friends add to a trip you share (diary, plan, spending), it shows up here." />
      ) : null}
      <View>
        {items.map((item, index) => <Row key={`${item.kind}-${item.item_id ?? item.actor.id}-${index}`} item={item} isNew={item.created_at > (newSince ?? '')} />)}
      </View>
      <ThemedText type="small" themeColor="textSecondary">Updates from the last two weeks. {remindersAvailable ? 'Reminders arrive 30, 10 and 1 day before a trip.' : 'Phone notifications and trip reminders work in the installed app, not in Expo Go on Android.'}</ThemedText>
    </Screen>
  );
}

function Row({ item, isNew }: { item: TripUpdate; isNew: boolean }) {
  const theme = useTheme();
  const open = () => router.push(item.kind === 'entry' && item.item_id
    ? { pathname: '/entry/[id]', params: { id: item.item_id } }
    : { pathname: '/trip/[id]', params: { id: item.trip_id } });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${isNew ? 'New. ' : ''}${describeUpdate(item)}, ${timeAgo(item.created_at)}`}
      onPress={open}
      style={({ pressed }) => [styles.row, { borderBottomColor: theme.border }, pressed && { opacity: 0.6 }]}>
      <View style={[styles.icon, { backgroundColor: isNew ? theme.backgroundSelected : theme.backgroundElement }]}>
        <AppIcon name={ICONS[item.kind]} color={isNew ? theme.primary : theme.textSecondary} size={20} />
      </View>
      <View style={styles.text}>
        <ThemedText type={isNew ? 'smallBold' : 'small'}>{describeUpdate(item)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{timeAgo(item.created_at)}</ThemedText>
      </View>
      {isNew ? <View style={[styles.dot, { backgroundColor: theme.primary }]} /> : null}
    </Pressable>
  );
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
function timeAgo(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
