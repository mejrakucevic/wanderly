import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { IconButton } from '@/components/ui/icon-button';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { lookupPlaces, toPlace, type Place, type PlaceResult } from '@/services/places';

/**
 * Pin a place: type to search (after a short pause, so not every key press is a request), pick a
 * result, or remove the pin. Saving without a place always works.
 */
export function PlaceField({ value, onChange, near }: { value: Place | null; onChange: (place: Place | null) => void; near?: { lat: number; lng: number } | null }) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const search = query.trim();

  const [submitted, setSubmitted] = useState<string | null>(null);

  useEffect(() => {
    if (search.length < 2) return;
    let active = true;
    // Enter searches right away (and may use the backup search); typing waits for a pause.
    const onPurpose = submitted === search;
    const timer = setTimeout(() => {
      setSearching(true);
      lookupPlaces(search, near, onPurpose)
        .then((rows) => { if (active) { setResults(rows); setError(null); } })
        .catch((cause) => { if (active) setError(errorMessage(cause)); })
        .finally(() => { if (active) setSearching(false); });
    }, onPurpose ? 0 : 400);
    return () => { active = false; clearTimeout(timer); };
    // `near` is an object made each render; the search text (and Enter) should trigger a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, submitted]);

  if (value) {
    return (
      <View style={styles.field}>
        <ThemedText type="smallBold">Place</ThemedText>
        <View style={[styles.chosen, { backgroundColor: theme.accent }]}>
          <AppIcon name="pin" color={theme.primary} size={20} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{value.name}</ThemedText>
            {value.address ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>{value.address}</ThemedText> : null}
          </View>
          <IconButton icon="close" label="Remove place" size={36} onPress={() => onChange(null)} />
        </View>
      </View>
    );
  }

  const shown = search.length < 2 ? [] : results;
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">Place</ThemedText>
      <View style={[styles.input, { borderColor: theme.border, backgroundColor: theme.background }]}>
        <AppIcon name="search" color={theme.textSecondary} size={18} />
        <TextInput
          accessibilityLabel="Search a place"
          placeholder="Hotel, museum, address…"
          placeholderTextColor={theme.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => setSubmitted(search)}
          style={[styles.text, { color: theme.text }]}
        />
        {searching ? <ActivityIndicator color={theme.primary} /> : null}
      </View>
      {error ? <ThemedText type="small" themeColor="danger">{error}</ThemedText> : null}
      {shown.map((place) => (
        <Pressable
          key={place.provider_id}
          accessibilityRole="button"
          accessibilityLabel={`${place.name}${place.address ? `, ${place.address}` : ''}`}
          onPress={() => { onChange(toPlace(place)); setQuery(''); setResults([]); }}
          style={({ pressed }) => [styles.result, { borderColor: theme.border }, pressed && { backgroundColor: theme.backgroundElement }]}>
          <AppIcon name="pin" color={theme.textSecondary} size={18} />
          <View style={styles.flex}>
            <ThemedText numberOfLines={1}>{place.name}</ThemedText>
            {place.address ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{place.address}</ThemedText> : null}
          </View>
          {place.kind ? <ThemedText type="small" themeColor="textSecondary">{place.kind.replace(/_/g, ' ')}</ThemedText> : null}
        </Pressable>
      ))}
      <ThemedText type="small" themeColor="textSecondary">Optional: you can always save without a place. Places © OpenStreetMap contributors.</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.two },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderRadius: Radius.small, padding: Spacing.three },
  input: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: Radius.small, paddingHorizontal: Spacing.three, minHeight: 48 },
  text: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
  result: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth },
  flex: { flex: 1 },
});
