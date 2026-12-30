import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TripCover, TripThumb } from '@/components/trips/trip-cover';
import { AppIcon } from '@/components/ui/app-icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Trip } from '@/types/models';
import { formatDateRange, tripCountdown, tripPhase } from '@/utils/format';

/**
 * A trip in a list: a row with a small cover, no box around it. `featured` puts the big cover
 * above the row, for the trip that is happening now.
 */
export function TripCard({ trip, featured = false, compact = false }: { trip: Trip; featured?: boolean; compact?: boolean }) {
  const theme = useTheme();
  const phase = tripPhase(trip);
  const countdown = tripCountdown(trip);
  const dates = formatDateRange(trip.start_date, trip.end_date);
  // The city is left out when the title already names it ("Rome" in Rome).
  const place = trip.destination.split(',')[0].trim();
  const showPlace = Boolean(place) && !trip.title.toLowerCase().includes(place.toLowerCase());
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${trip.title}, ${trip.destination}, ${dates}, ${countdown}`}
      onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
      style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
      {featured ? <TripCover id={trip.id} destination={trip.destination} coverPath={trip.cover_image_path} height={180} label="Happening now" /> : null}
      <View style={styles.row}>
        {featured ? null : <TripThumb id={trip.id} destination={trip.destination} coverPath={trip.cover_image_path} size={compact ? 44 : 52} />}
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <ThemedText style={[styles.title, styles.flexShrink]} numberOfLines={1}>{trip.title}</ThemedText>
            {trip.role !== 'owner' ? (
              <View accessibilityLabel="Shared with you" style={styles.shared}>
                <AppIcon name="people" color={theme.primary} size={14} />
              </View>
            ) : null}
          </View>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {featured || !showPlace ? dates : compact ? place : `${place} · ${dates}`}
          </ThemedText>
        </View>
        <ThemedText type="smallBold" themeColor={phase === 'past' ? 'textSecondary' : 'primary'}>{countdown}</ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { gap: Spacing.two, paddingVertical: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  flexShrink: { flexShrink: 1 },
  shared: { paddingHorizontal: 2 },
});
