import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { DiaryList } from '@/components/diary/diary-list';
import { ThemedText } from '@/components/themed-text';
import { TripCard } from '@/components/trips/trip-card';
import { TabScreen } from '@/components/navigation/tab-screen';
import { TopBarButton } from '@/components/navigation/top-bar';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { ChipGroup } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Stagger } from '@/components/ui/stagger';
import { DataStatus } from '@/components/ui/data-status';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { tripPhase } from '@/utils/format';

type Filter = 'upcoming' | 'past' | 'all';
const FILTERS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'all', label: 'All trips' },
] as const;
type TripsView = 'trips' | 'diary';
const VIEWS = [
  { value: 'trips', label: 'Trips' },
  { value: 'diary', label: 'Diary' },
] as const;

/** Your trips, and your travel diary on the second segment (?view=diary opens it). */
export default function TripsScreen() {
  const theme = useTheme();
  const { trips, status, error, isLoading, reload } = useTravelData();
  const [filter, setFilter] = useState<Filter>('upcoming');
  const [query, setQuery] = useState('');
  const requested = useLocalSearchParams<{ view?: string }>().view === 'diary' ? 'diary' : 'trips';
  const [view, setView] = useState<TripsView>(requested);
  const [shownRequest, setShownRequest] = useState(requested);
  if (requested !== shownRequest) {
    setShownRequest(requested);
    setView(requested);
  }

  const search = query.trim().toLowerCase();
  const matching = trips.filter((trip) => !search || `${trip.title} ${trip.destination}`.toLowerCase().includes(search));
  const ongoing = matching.filter((trip) => tripPhase(trip) === 'ongoing');
  const upcoming = matching.filter((trip) => tripPhase(trip) === 'upcoming').sort((a, b) => a.start_date.localeCompare(b.start_date));
  const past = matching.filter((trip) => tripPhase(trip) === 'past').sort((a, b) => b.start_date.localeCompare(a.start_date));
  const sections = [
    { key: 'ongoing', title: 'Happening now', trips: ongoing, show: filter !== 'past' },
    { key: 'upcoming', title: 'Coming up', trips: upcoming, show: filter !== 'past' },
    { key: 'past', title: 'Past adventures', trips: past, show: filter !== 'upcoming' },
  ].filter((section) => section.show && section.trips.length > 0);

  const newTrip = () => router.push('/trip-form');

  return (
    <TabScreen
      title="Trips"
      action={view === 'trips'
        ? <TopBarButton icon="add" label="Plan a new trip" onPress={newTrip} />
        : <TopBarButton icon="add" label="Write a new entry" onPress={() => router.push('/entry-form')} />}
      onRefresh={reload}
      refreshing={status === 'loading' && !isLoading}>
      <DataStatus isLoading={isLoading} error={error} onRetry={reload} />
      <SegmentedControl segments={VIEWS} value={view} onChange={setView} />
      {view === 'diary' ? <DiaryList /> : (
      <>
      <View style={[styles.search, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <AppIcon name="search" color={theme.textSecondary} size={18} />
        <TextInput
          accessibilityLabel="Search trips"
          placeholder="Search trips or destinations"
          placeholderTextColor={theme.textSecondary}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.searchInput, { color: theme.text }]}
        />
      </View>
      <ChipGroup label="Filter trips" options={FILTERS} value={filter} onChange={setFilter} />
      <Pressable accessibilityRole="button" onPress={() => router.push('/join-trip')} style={({ pressed }) => [styles.join, pressed && { opacity: 0.7 }]}>
        <AppIcon name="link" color={theme.primary} size={16} />
        <ThemedText type="small" themeColor="primary">Got an invite link? Join a trip</ThemedText>
      </Pressable>

      {sections.map((section) => (
        <View key={section.key} style={styles.section}>
          <SectionHeader title={section.title} detail={`${section.trips.length} trip${section.trips.length === 1 ? '' : 's'}`} />
          {section.trips.map((trip, index) => <Stagger key={trip.id} index={index}><TripCard trip={trip} compact={section.key === 'past'} /></Stagger>)}
        </View>
      ))}

      {sections.length === 0 && !isLoading && !error ? (
        search ? (
          <EmptyState icon="search" title="No trips found" description={`Nothing matches “${query.trim()}”. Try another name or destination.`} />
        ) : (
          <>
            <EmptyState
              icon="trips"
              title={filter === 'past' ? 'No past trips yet' : 'A new adventure starts here'}
              description="Keep your destinations, dates, budget and plans together, from the first idea to the journey home."
            />
            <ActionButton label="Plan a trip" onPress={newTrip} />
          </>
        )
      ) : null}
      </>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, minHeight: 48 },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
  section: { gap: Spacing.three },
  join: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, alignSelf: 'flex-start', minHeight: 32, marginTop: -Spacing.two },
});
