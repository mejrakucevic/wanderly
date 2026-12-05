import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';

/** Round button with the first letter of your email; opens your profile. */
export function ProfileAvatar() {
  const theme = useTheme();
  const email = useAuth().session?.user.email ?? '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Your profile"
      onPress={() => router.push('/profile')}
      hitSlop={6}
      style={({ pressed }) => [styles.avatar, { backgroundColor: theme.primary, borderColor: theme.text }, pressed && { opacity: 0.8 }]}>
      <ThemedText style={styles.initial} themeColor="onPrimary">{(email.charAt(0) || '?').toUpperCase()}</ThemedText>
    </Pressable>
  );
}

/** Pill that opens search for countries (and, later, cities). */
export function SearchPill({ label = 'Search countries' }: { label?: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel={label}
      onPress={() => router.push('/search')}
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
  search?: boolean;
  action?: ReactNode;
  transparent?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, !transparent && { backgroundColor: theme.bar }]}>
      <ProfileAvatar />
      <View style={styles.middle}>
        {search ? <SearchPill /> : null}
        {title ? <ThemedText accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</ThemedText> : null}
      </View>
      {action ?? (search ? null : <View style={styles.spacer} />)}
    </View>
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
  avatar: { width: SIZE, height: SIZE, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  initial: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  middle: { flex: 1, alignItems: 'center' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  spacer: { width: SIZE },
  search: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: SIZE,
    borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: Spacing.three,
  },
  round: { width: SIZE, height: SIZE, borderRadius: Radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
