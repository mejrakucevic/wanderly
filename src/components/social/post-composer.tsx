import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';

/** "Share a moment…" at the top of the feed: opens the entry form as a feed post. */
export function PostComposer() {
  const theme = useTheme();
  const { trips } = useTravelData();
  const hasTrips = trips.length > 0;
  const open = () => (hasTrips
    ? router.push({ pathname: '/entry-form', params: { post: '1' } })
    : router.push('/trip-form'));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hasTrips ? 'Write a post for the Wanderly feed' : 'Plan a trip first, then post about it'}
      onPress={open}
      style={({ pressed }) => [styles.box, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && { opacity: 0.85 }]}>
      <UserAvatar size={44} ring={false} />
      <View style={styles.text}>
        <ThemedText type="smallBold">{hasTrips ? 'Share a moment from your travels' : 'Plan a trip to start posting'}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {hasTrips ? 'A story and photos for every Wanderly traveler' : 'Every post belongs to one of your trips'}
        </ThemedText>
      </View>
      <View style={[styles.button, { backgroundColor: theme.primary }]}>
        <AppIcon name={hasTrips ? 'edit' : 'add'} color={theme.onPrimary} size={16} />
        <ThemedText type="smallBold" themeColor="onPrimary">{hasTrips ? 'Post' : 'Trip'}</ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.card, borderWidth: 1 },
  text: { flex: 1, gap: Spacing.half },
  button: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.pill },
});
