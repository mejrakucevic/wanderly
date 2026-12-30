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
import { EmptyState } from '@/components/ui/empty-state';
import { Stagger } from '@/components/ui/stagger';
import { DataStatus } from '@/components/ui/data-status';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { tripPhase } from '@/utils/format';

/** The search line shows only once there are this many trips to look through. */
const SEARCH_FROM = 7;
/** Past trips shown before "Show all". */
const PAST_PREVIEW = 4;
type TripsView = 'trips' | 'diary';
const VIEWS = [
  { value: 'trips', label: 'Trips' },
  { value: 'diary', label: 'Diary' },
] as const;

/** Your trips, and your travel diary on the second segment (?view=diary opens it). */
export default function TripsScreen() {
  const theme = useTheme();
  const { trips, status, error, isLoading, reload } = useTravelData();
  const [allPast, setAllPast] = useState(false);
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
  const showPast = allPast || search ? past : past.slice(0, PAST_PREVIEW);
  const sections = [
    { key: 'ongoing', title: 'Now', trips: ongoing },
    { key: 'upcoming', title: 'Coming up', trips: upcoming },
    { key: 'past', title: 'Been there', trips: showPast },
  ].filter((section) => section.trips.length > 0);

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
      {trips.length >= SEARCH_FROM || search ? (
        <View style={[styles.search, { borderBottomColor: theme.border }]}>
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
      ) : null}

      {sections.map((section) => (
        <View key={section.key} style={styles.section}>
          <ThemedText accessibilityRole="header" type="smallBold" themeColor="textSecondary" style={styles.heading}>{section.title.toUpperCase()}</ThemedText>
          {section.trips.map((trip, index) => <Stagger key={trip.id} index={index}><TripCard trip={trip} featured={section.key === 'ongoing'} compact={section.key === 'past'} /></Stagger>)}
          {section.key === 'past' && past.length > showPast.length ? (
            <Pressable accessibilityRole="button" onPress={() => setAllPast(true)} style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}>
              <ThemedText type="smallBold" themeColor="primary">Show all {past.length} past trips</ThemedText>
            </Pressable>
          ) : null}
        </View>
      ))}

      {sections.length === 0 && !isLoading && !error ? (
        search ? (
          <EmptyState icon="search" title="No trips found" description={`Nothing matches “${query.trim()}”. Try another name or destination.`} />
        ) : (
          <>
            <EmptyState
              icon="trips"
              title="A new adventure starts here"
              description="Keep your destinations, dates, budget and plans together, from the first idea to the journey home."
            />
            <ActionButton label="Plan a trip" onPress={newTrip} />
          </>
        )
      ) : null}

      <Pressable accessibilityRole="button" onPress={() => router.push('/join-trip')} style={({ pressed }) => [styles.join, pressed && { opacity: 0.6 }]}>
        <AppIcon name="link" color={theme.textSecondary} size={16} />
        <ThemedText type="small" themeColor="textSecondary">Got an invite link? <ThemedText type="small" themeColor="primary">Join a trip</ThemedText></ThemedText>
      </Pressable>
      </>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
  section: { gap: Spacing.one },
  heading: { letterSpacing: 1.2, fontSize: 12 },
  more: { minHeight: 40, justifyContent: 'center' },
  join: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.one, minHeight: 44 },
});
