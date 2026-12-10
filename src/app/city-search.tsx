import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { countryFlag, countryName, countryPosition } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { cityActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { searchPlaces, type PlaceResult } from '@/services/cities';
import type { CountryStatus } from '@/services/countries';
import { goBack } from '@/utils/navigation';

const STATUSES = [
  { value: 'visited', label: 'Been there' },
  { value: 'wishlist', label: 'Want to go' },
] as const;

/** Find a city or town in a country and add it to your cities (?country=BA). */
export default function CitySearchScreen() {
  const theme = useTheme();
  const country = (useLocalSearchParams<{ country?: string }>().country ?? '').toUpperCase();
  const { cities } = useTravelData();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<CountryStatus>('visited');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const saved = new Set(cities.map((c) => c.place_id));
  const search = query.trim();

  const [submitted, setSubmitted] = useState<string | null>(null);

  // Searches shortly after typing stops, so every keystroke doesn't send a request. Enter searches
  // right away and may use the server's backup search when live search is down.
  useEffect(() => {
    if (search.length < 2) return;
    let active = true;
    const onPurpose = submitted === search;
    const timer = setTimeout(() => {
      setSearching(true);
      searchPlaces(search, country || undefined, countryPosition(country), onPurpose)
        .then((rows) => { if (active) { setResults(rows); setError(null); } })
        .catch((cause) => { if (active) setError(errorMessage(cause)); })
        .finally(() => { if (active) setSearching(false); });
    }, onPurpose ? 0 : 350);
    return () => { active = false; clearTimeout(timer); };
  }, [search, country, submitted]);

  async function add(place: PlaceResult) {
    if (saved.has(place.place_id) || adding) return;
    setAdding(place.place_id);
    setError(null);
    try {
      await cityActions.add(place, status);
      goBack();
    } catch (cause) {
      setError(errorMessage(cause));
      setAdding(null);
    }
  }

  const shown = search.length < 2 ? [] : results;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.page, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <ThemedText style={styles.title}>{country ? `${countryFlag(country)} Cities in ${countryName(country)}` : 'Add a city'}</ThemedText>
        <Pressable accessibilityRole="button" onPress={() => goBack()} hitSlop={8}>
          <ThemedText themeColor="primary">Done</ThemedText>
        </Pressable>
      </View>
      <View style={styles.controls}>
        <View style={[styles.input, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <AppIcon name="search" color={theme.textSecondary} size={20} />
          <TextInput
            accessibilityLabel="Search cities"
            placeholder="Search a city or town"
            placeholderTextColor={theme.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => setSubmitted(search)}
            style={[styles.text, { color: theme.text }]}
          />
          {searching ? <ActivityIndicator color={theme.primary} /> : null}
        </View>
        <SegmentedControl segments={STATUSES} value={status} onChange={setStatus} />
        {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}
      </View>
      <FlatList
        data={shown}
        keyExtractor={(place) => place.place_id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {search.length < 2 ? 'Type at least two letters.' : searching ? 'Searching…' : `No city or town matches “${search}”.`}
          </ThemedText>
        }
        renderItem={({ item }) => {
          const isSaved = saved.has(item.place_id);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.name}${item.region ? `, ${item.region}` : ''}${isSaved ? ', already on your list' : ''}`}
              disabled={isSaved || adding !== null}
              onPress={() => void add(item)}
              style={({ pressed }) => [styles.row, { borderBottomColor: theme.border }, pressed && { backgroundColor: theme.backgroundElement }]}>
              <AppIcon name="pin" color={status === 'visited' ? theme.visited : theme.pinWishlist} size={22} />
              <View style={styles.flex}>
                <ThemedText style={styles.name}>{item.name}</ThemedText>
                {item.region ? <ThemedText type="small" themeColor="textSecondary">{item.region}</ThemedText> : null}
              </View>
              {adding === item.place_id ? <ActivityIndicator color={theme.primary} /> : null}
              {isSaved ? <AppIcon name="check" color={theme.primary} size={22} /> : null}
            </Pressable>
          );
        }}
      />
      <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>Places © OpenStreetMap contributors</ThemedText>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.three },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', flexShrink: 1 },
  controls: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  input: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 52, borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: Spacing.three },
  text: { flex: 1, fontSize: 17, paddingVertical: Spacing.two },
  list: { padding: Spacing.three, paddingBottom: Spacing.six },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontSize: 17, fontWeight: '600' },
  flex: { flex: 1 },
  empty: { textAlign: 'center', marginTop: Spacing.four },
  credit: { textAlign: 'center', paddingBottom: Spacing.three },
});
