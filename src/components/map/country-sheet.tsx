import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { IconButton } from '@/components/ui/icon-button';
import { CONTINENTS, continentOf } from '@/constants/continents';
import { countryFlag, countryName } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { cityActions, countryActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import type { CountryStatus } from '@/services/countries';
import { formatDateRange } from '@/utils/format';
import { showAlert } from '@/lib/alert';

/**
 * Panel under the globe for the selected country: mark it as visited or as a place you want to
 * go, add cities and see your trips there. Kept low so the country stays in view.
 */
export function CountrySheet({ code, onClose, maxHeight, bottomInset = 0 }: {
  code: string;
  onClose: () => void;
  maxHeight: number;
  /** Space at the bottom covered by the floating tab bar. */
  bottomInset?: number;
}) {
  const theme = useTheme();
  const { countries, trips, cities } = useTravelData();
  const citiesHere = cities.filter((c) => c.country_code === code).sort((a, b) => a.name.localeCompare(b.name));
  const saved = countries.find((c) => c.country_code === code);
  const [busy, setBusy] = useState<CountryStatus | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = countryName(code);
  const continent = continentOf(code);
  const lowerName = name.toLowerCase();
  const tripsHere = trips.filter((t) => t.destination.toLowerCase().includes(lowerName)).sort((a, b) => b.start_date.localeCompare(a.start_date));

  async function run(kind: CountryStatus | 'remove', action: () => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  const mark = (status: CountryStatus) => run(status, () => countryActions.set(code, status));
  const remove = () => saved && run('remove', () => countryActions.remove(saved.id));

  function visitedOptions() {
    showAlert(name, undefined, [
      { text: 'Move to “Want to go”', onPress: () => void mark('wishlist') },
      { text: 'Remove from my countries', style: 'destructive', onPress: () => void remove() },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  const isVisited = saved?.status === 'visited';
  const isWishlist = saved?.status === 'wishlist';

  return (
    <View style={[styles.sheet, { backgroundColor: theme.backgroundElement, maxHeight }]}>
      <View style={[styles.handle, { backgroundColor: theme.textSecondary }]} />
      <View style={styles.header}>
        <ThemedText style={styles.flag}>{countryFlag(code)}</ThemedText>
        <View style={styles.flex}>
          <ThemedText accessibilityRole="header" style={styles.name} numberOfLines={1}>{name}</ThemedText>
          {continent ? <ThemedText type="small" themeColor="textSecondary">{CONTINENTS[continent].name}</ThemedText> : null}
        </View>
        <IconButton icon="close" label="Close" size={36} onPress={onClose} />
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottomInset + Spacing.three }]} showsVerticalScrollIndicator={false}>
        {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}

        {/* Been here / want to go side by side; the filled one is where the country is now. */}
        <View style={styles.choices}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ checked: isVisited, busy: busy !== null }}
            accessibilityLabel={isVisited ? `${name}, visited. More options` : `Mark ${name} as visited`}
            disabled={busy !== null}
            onPress={() => (isVisited ? visitedOptions() : void mark('visited'))}
            style={({ pressed }) => [styles.choice, {
              backgroundColor: isVisited ? theme.visited : 'transparent',
              borderColor: theme.visited,
              opacity: pressed ? 0.8 : 1,
            }]}>
            {busy === 'visited' || busy === 'remove' ? <ActivityIndicator color={isVisited ? theme.onVisited : theme.visited} /> : (
              <AppIcon name={isVisited ? 'check' : 'flag'} color={isVisited ? theme.onVisited : theme.visited} size={20} />
            )}
            <ThemedText style={[styles.choiceLabel, { color: isVisited ? theme.onVisited : theme.visited }]}>
              {isVisited ? 'Visited' : 'Been here'}
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ checked: isWishlist, busy: busy === 'wishlist' }}
            accessibilityLabel={isWishlist ? `${name} is on your “Want to go” list. Tap to remove` : `Add ${name} to “Want to go”`}
            disabled={busy !== null}
            onPress={() => (isWishlist ? void remove() : void mark('wishlist'))}
            style={({ pressed }) => [styles.choice, {
              backgroundColor: isWishlist ? theme.pinWishlist : 'transparent',
              borderColor: theme.pinWishlist,
              opacity: pressed ? 0.8 : 1,
            }]}>
            {busy === 'wishlist' ? <ActivityIndicator color={isWishlist ? theme.onVisited : theme.pinWishlist} /> : (
              <AppIcon name="heart" color={isWishlist ? theme.onVisited : theme.pinWishlist} size={20} />
            )}
            <ThemedText style={[styles.choiceLabel, { color: isWishlist ? theme.onVisited : theme.pinWishlist }]}>Want to go</ThemedText>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/explore/country/[code]', params: { code } })}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <AppIcon name="compass" color={theme.primary} size={18} />
          <ThemedText type="smallBold" themeColor="primary" style={styles.flex}>Explore {name}: facts, weather, holidays</ThemedText>
          <AppIcon name="chevron" color={theme.primary} size={18} />
        </Pressable>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">CITIES{citiesHere.length ? ` · ${citiesHere.length}` : ''}</ThemedText>
          <View style={styles.chips}>
            {citiesHere.map((city) => (
              <Pressable
                key={city.id}
                accessibilityRole="button"
                accessibilityLabel={`${city.name}, ${city.status === 'visited' ? 'visited' : 'want to go'}. Options`}
                onPress={() => showAlert(city.name, city.region ?? undefined, [
                  city.status === 'visited'
                    ? { text: 'Move to “Want to go”', onPress: () => void run('wishlist', () => cityActions.setStatus(city.id, 'wishlist')) }
                    : { text: 'I’ve been here', onPress: () => void run('visited', () => cityActions.setStatus(city.id, 'visited')) },
                  { text: 'Remove city', style: 'destructive', onPress: () => void run('remove', () => cityActions.remove(city.id)) },
                  { text: 'Cancel', style: 'cancel' },
                ])}
                style={({ pressed }) => [styles.chip, { backgroundColor: theme.background }, pressed && { opacity: 0.7 }]}>
                <AppIcon name={city.status === 'visited' ? 'check' : 'heart'} color={city.status === 'visited' ? theme.visited : theme.pinWishlist} size={16} />
                <ThemedText type="small" numberOfLines={1}>{city.name}</ThemedText>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add a city in ${name}`}
              onPress={() => router.push({ pathname: '/city-search', params: { country: code } })}
              style={({ pressed }) => [styles.chip, styles.addChip, { borderColor: theme.primary }, pressed && { opacity: 0.7 }]}>
              <AppIcon name="add" color={theme.primary} size={16} />
              <ThemedText type="smallBold" themeColor="primary">Add a city</ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">YOUR TRIPS HERE</ThemedText>
          {tripsHere.map((trip) => (
            <Pressable
              key={trip.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
              style={({ pressed }) => [styles.row, { borderBottomColor: theme.border }, pressed && { opacity: 0.6 }]}>
              <AppIcon name="trips" color={theme.textSecondary} size={18} />
              <ThemedText style={styles.flex} numberOfLines={1}>{trip.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{formatDateRange(trip.start_date, trip.end_date)}</ThemedText>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/trip-form', params: { destination: name } })}
            style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
            <AppIcon name="add" color={theme.primary} size={18} />
            <ThemedText themeColor="primary" type="smallBold">Plan a trip to {name}</ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: Spacing.three, paddingTop: Spacing.two,
    boxShadow: '0 -6px 24px rgba(0, 0, 0, 0.4)',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, opacity: 0.5, marginBottom: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.two },
  flag: { fontSize: 30, lineHeight: 36 },
  name: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  flex: { flex: 1 },
  body: { gap: Spacing.three },
  choices: { flexDirection: 'row', gap: Spacing.two },
  choice: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two,
    minHeight: 48, borderRadius: Radius.pill, borderWidth: 2, paddingHorizontal: Spacing.two,
  },
  choiceLabel: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  link: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 40 },
  section: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 36, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, maxWidth: '100%' },
  addChip: { borderWidth: 1, borderStyle: 'dashed' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth },
});
