import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TripCard } from '@/components/trips/trip-card';
import { AppIcon } from '@/components/ui/app-icon';
import { IconButton } from '@/components/ui/icon-button';
import { CONTINENTS, continentOf } from '@/constants/continents';
import { countryFlag, countryName } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { cityActions, countryActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import type { CountryStatus } from '@/services/countries';

/**
 * Panel at the bottom of the map for the selected country: mark it as visited or as a place you
 * want to go, and see your trips there.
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
    Alert.alert(name, undefined, [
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
        <IconButton icon="close" label="Close" size={40} onPress={onClose} />
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottomInset + Spacing.three }]} showsVerticalScrollIndicator={false}>
        {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}

        {/* The big button: orange and checked once you have been there; ⋮ for more options. */}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ checked: isVisited, busy: busy !== null }}
          accessibilityLabel={isVisited ? `${name}, visited. More options` : `Mark ${name} as visited`}
          disabled={busy !== null}
          onPress={() => (isVisited ? visitedOptions() : void mark('visited'))}
          style={({ pressed }) => [styles.visited, {
            backgroundColor: isVisited ? theme.visited : 'transparent',
            borderColor: theme.visited,
            opacity: pressed ? 0.8 : 1,
          }]}>
          {busy === 'visited' || busy === 'remove' ? <ActivityIndicator color={isVisited ? theme.onVisited : theme.visited} /> : (
            <AppIcon name={isVisited ? 'check' : 'flag'} color={isVisited ? theme.onVisited : theme.visited} size={22} />
          )}
          <ThemedText style={[styles.visitedLabel, { color: isVisited ? theme.onVisited : theme.visited }]}>
            {isVisited ? 'Visited' : 'I’ve been here'}
          </ThemedText>
          {isVisited ? <View style={styles.more}><AppIcon name="more" color={theme.onVisited} size={22} /></View> : null}
        </Pressable>

        {!isVisited ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ checked: isWishlist, busy: busy === 'wishlist' }}
            disabled={busy !== null}
            onPress={() => (isWishlist ? void remove() : void mark('wishlist'))}
            style={({ pressed }) => [styles.wish, { backgroundColor: isWishlist ? theme.accent : theme.background, opacity: pressed ? 0.8 : 1 }]}>
            {busy === 'wishlist' ? <ActivityIndicator color={theme.pinWishlist} /> : <AppIcon name="heart" color={theme.pinWishlist} size={20} />}
            <ThemedText type="smallBold">{isWishlist ? 'On your “Want to go” list · tap to remove' : 'Want to go'}</ThemedText>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/explore/country/[code]', params: { code } })}
          style={({ pressed }) => [styles.wish, { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 }]}>
          <AppIcon name="compass" color={theme.primary} size={20} />
          <ThemedText type="smallBold" themeColor="primary">Explore {name}: facts, weather, holidays</ThemedText>
        </Pressable>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">CITIES{citiesHere.length ? ` · ${citiesHere.length}` : ''}</ThemedText>
          {citiesHere.map((city) => (
            <Pressable
              key={city.id}
              accessibilityRole="button"
              accessibilityLabel={`${city.name}, ${city.status === 'visited' ? 'visited' : 'want to go'}. Options`}
              onPress={() => Alert.alert(city.name, city.region ?? undefined, [
                city.status === 'visited'
                  ? { text: 'Move to “Want to go”', onPress: () => void run('wishlist', () => cityActions.setStatus(city.id, 'wishlist')) }
                  : { text: 'I’ve been here', onPress: () => void run('visited', () => cityActions.setStatus(city.id, 'visited')) },
                { text: 'Remove city', style: 'destructive', onPress: () => void run('remove', () => cityActions.remove(city.id)) },
                { text: 'Cancel', style: 'cancel' },
              ])}
              style={({ pressed }) => [styles.city, { backgroundColor: theme.background }, pressed && { opacity: 0.7 }]}>
              <AppIcon name={city.status === 'visited' ? 'check' : 'heart'} color={city.status === 'visited' ? theme.visited : theme.pinWishlist} size={18} />
              <ThemedText style={styles.flex} numberOfLines={1}>{city.name}</ThemedText>
              {city.region ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.region}>{city.region}</ThemedText> : null}
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/city-search', params: { country: code } })}
            style={({ pressed }) => [styles.plan, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
            <AppIcon name="add" color={theme.primary} size={20} />
            <ThemedText themeColor="primary" type="smallBold">Add a city in {name}</ThemedText>
          </Pressable>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">YOUR TRIPS HERE</ThemedText>
          {tripsHere.map((trip) => <TripCard key={trip.id} trip={trip} compact />)}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/trip-form', params: { destination: name } })}
            style={({ pressed }) => [styles.plan, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
            <AppIcon name="add" color={theme.primary} size={20} />
            <ThemedText themeColor="primary" type="smallBold">Plan a trip to {name}</ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: Spacing.three, paddingTop: Spacing.two,
    boxShadow: '0 -6px 24px rgba(0, 0, 0, 0.4)',
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, opacity: 0.5, marginBottom: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginBottom: Spacing.three },
  flag: { fontSize: 40, lineHeight: 48 },
  name: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  flex: { flex: 1 },
  body: { gap: Spacing.three },
  visited: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two,
    minHeight: 58, borderRadius: Radius.pill, borderWidth: 2, paddingHorizontal: Spacing.four,
  },
  visitedLabel: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  more: { position: 'absolute', right: Spacing.four },
  wish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, minHeight: 48, borderRadius: Radius.pill },
  section: { gap: Spacing.two },
  city: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44, borderRadius: Radius.small, paddingHorizontal: Spacing.three },
  region: { maxWidth: '45%' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius.card, padding: Spacing.three },
});
