import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { Radius, Spacing } from '@/constants/theme';
import { useCapsules } from '@/hooks/use-capsules';
import { useTheme } from '@/hooks/use-theme';

/** On the trip's Diary tab: opens the time capsules, and says when one is ready. */
export function CapsuleCard({ tripId }: { tripId: string }) {
  const theme = useTheme();
  const { capsules } = useCapsules(tripId);
  const open = capsules?.filter((c) => c.is_open).length ?? 0;
  const sealed = (capsules?.length ?? 0) - open;
  const detail = open > 0 ? `${open} open and ready to read`
    : sealed > 0 ? `${sealed} sealed, waiting for ${sealed === 1 ? 'its' : 'their'} day`
      : 'Seal a message for your future selves';
  return (
    <Card accessibilityLabel={`Time capsules. ${detail}`} onPress={() => router.push({ pathname: '/capsules', params: { tripId } })} style={styles.card}>
      <View style={[styles.icon, { backgroundColor: theme.accent }]}><AppIcon name={open > 0 ? 'sparkles' : 'lock'} color={open > 0 ? theme.gold : theme.primary} size={20} /></View>
      <View style={styles.flex}>
        <ThemedText type="smallBold">Time capsules</ThemedText>
        <ThemedText type="small" themeColor={open > 0 ? 'gold' : 'textSecondary'}>{detail}</ThemedText>
      </View>
      <AppIcon name="chevron" color={theme.textSecondary} size={16} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  icon: { width: 40, height: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
