import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Radius, Spacing } from '@/constants/theme';
import { useUpdates } from '@/data/updates-store';
import { useTheme } from '@/hooks/use-theme';

/** Your profile photo (or initial); opens your profile. */
export function ProfileAvatar() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Your profile"
      onPress={() => router.push('/profile')}
      hitSlop={6}
      style={({ pressed }) => pressed && { opacity: 0.8, transform: [{ scale: 0.95 }] }}>
      <UserAvatar size={SIZE} />
    </Pressable>
  );
}

/** Pill that opens search for countries (and, later, cities). */
export function SearchPill({ label = 'Search countries', target = 'map' }: { label?: string; target?: 'map' | 'explore' }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel={label}
      onPress={() => router.push({ pathname: '/search', params: { target } })}
      style={({ pressed }) => [styles.search, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && { opacity: 0.8 }]}>
      <AppIcon name="search" color={theme.textSecondary} size={20} />
      <ThemedText themeColor="textSecondary" numberOfLines={1}>{label}</ThemedText>
    </Pressable>
  );
}

/**
 * Top of every tab: your avatar on the left, then a title (or the search pill) and an optional
 * button on the right. `transparent` lets the map show through.
 */
export function TopBar({ title, search = false, action, transparent = false }: {
  title?: string;
  /** Shows the search pill; 'explore' opens the chosen country's Explore page instead of the map. */
  search?: boolean | 'explore';
  action?: ReactNode;
  transparent?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, !transparent && { backgroundColor: theme.bar }]}>
      <ProfileAvatar />
      <View style={styles.middle}>
        {search ? <SearchPill target={search === 'explore' ? 'explore' : 'map'} label={search === 'explore' ? 'Search countries to explore' : undefined} /> : null}
        {title ? <ThemedText accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</ThemedText> : null}
      </View>
      <UpdatesBell />
      {action}
    </View>
  );
}

/** Friends' updates in your trips, with a dot when there is something new. */
function UpdatesBell() {
  const theme = useTheme();
  const { unread } = useUpdates();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Updates, ${unread} new` : 'Updates'}
      onPress={() => router.push('/updates')}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { backgroundColor: theme.bar, borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
      <AppIcon name="bell" color={theme.text} size={22} />
      {unread ? (
        <View style={[styles.badge, { backgroundColor: theme.primary, borderColor: theme.bar }]}>
          <ThemedText style={styles.badgeText}>{unread > 9 ? '9+' : unread}</ThemedText>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A round dark button for the top bar (share, settings…). */
export function TopBarButton({ icon, label, onPress }: { icon: Parameters<typeof AppIcon>[0]['name']; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { backgroundColor: theme.bar, borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
      <AppIcon name={icon} color={theme.text} size={22} />
    </Pressable>
  );
}

const SIZE = 52;

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  middle: { flex: 1, alignItems: 'center' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontWeight: '800' },
  search: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: SIZE,
    borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: Spacing.three,
  },
  round: { width: SIZE, height: SIZE, borderRadius: Radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
