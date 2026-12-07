import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EntryCard } from '@/components/diary/entry-card';
import { TabScreen } from '@/components/navigation/tab-screen';
import { TopBarButton } from '@/components/navigation/top-bar';
import { ActionButton } from '@/components/ui/action-button';
import { ChipGroup } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Stagger } from '@/components/ui/stagger';
import { DataStatus } from '@/components/ui/data-status';
import { SectionHeader } from '@/components/ui/section-header';
import { Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { formatDate } from '@/utils/format';

export default function DiaryScreen() {
  const { entries, trips, status, error, isLoading, reload } = useTravelData();
  const [tripFilter, setTripFilter] = useState('all');

  const tripTitles = new Map(trips.map((t) => [t.id, t.title]));
  const filterOptions = [
    { value: 'all', label: 'All entries' },
    ...trips.filter((t) => entries.some((e) => e.trip_id === t.id)).map((t) => ({ value: t.id, label: t.title })),
  ];
  const visible = entries
    .filter((e) => tripFilter === 'all' || e.trip_id === tripFilter)
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date));

  // Group by month, newest first: "November 2026" → entries
  const months = new Map<string, typeof visible>();
  visible.forEach((e) => {
    const key = formatDate(e.entry_date, { month: 'long', year: 'numeric' });
    months.set(key, [...(months.get(key) ?? []), e]);
  });

  const write = () => router.push('/entry-form');

  return (
    <TabScreen
      title="Diary"
      action={<TopBarButton icon="add" label="Write a new entry" onPress={write} />}
      onRefresh={reload}
      refreshing={status === 'loading' && !isLoading}>
      <DataStatus isLoading={isLoading} error={error} onRetry={reload} />
      {entries.length > 0 ? <ChipGroup label="Filter by trip" options={filterOptions} value={tripFilter} onChange={setTripFilter} /> : null}

      {[...months].map(([month, items]) => (
        <View key={month} style={styles.section}>
          <SectionHeader title={month} />
          {items.map((entry, index) => <Stagger key={entry.id} index={index}><EntryCard entry={entry} tripTitle={tripFilter === 'all' ? tripTitles.get(entry.trip_id) : undefined} /></Stagger>)}
        </View>
      ))}

      {visible.length === 0 && !isLoading && !error ? (
        <>
          <EmptyState icon="diary" title="Your story starts here" description="Capture the moments, feelings and little details you never want to forget." />
          {trips.length > 0
            ? <ActionButton label="Write your first entry" onPress={write} />
            : <ActionButton label="Plan a trip first" onPress={() => router.push('/trip-form')} />}
        </>
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
});
