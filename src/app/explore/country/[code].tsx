import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { HeroScreen } from '@/components/explore/hero-screen';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { Card } from '@/components/ui/card';
import { CONTINENTS, continentOf } from '@/constants/continents';
import { countryFlag, countryName } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { countryActions, useTravelData } from '@/data/travel-store';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { getCountry } from '@/services/explore';
import { formatDate } from '@/utils/format';

/** Everything about a country: photo and description, key facts, weather in the capital, holidays. */
export default function ExploreCountryScreen() {
  const theme = useTheme();
  const code = (useLocalSearchParams<{ code: string }>().code ?? '').toUpperCase();
  const { data, error, isLoading, retry } = useRequest(code || null, () => getCountry(code));
  const saved = useTravelData().countries.find((c) => c.country_code === code);
  const continent = continentOf(code);

  return (
    <HeroScreen
      image={data?.about?.image}
      kicker={`${countryFlag(code)}  ${continent ? CONTINENTS[continent].name.toUpperCase() : ''}`}
      title={data?.name ?? countryName(code)}
      subtitle={data?.about?.description}>
      {isLoading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {error ? (
        <Card>
          <ThemedText themeColor="danger">{error}</ThemedText>
          <ActionButton secondary label="Try again" onPress={retry} />
        </Card>
      ) : null}

      {data ? (
        <>
          <View style={styles.facts}>
            <Fact label="Capital" value={data.capital ?? '—'} />
            <Fact label="Population" value={data.population ? formatPopulation(data.population) : '—'} />
            <Fact label="Languages" value={data.languages.slice(0, 3).join(', ') || '—'} />
            <Fact label="Currency" value={data.currencies.join(', ') || '—'} />
          </View>

          {data.weather ? (
            <Card style={styles.weather}>
              <ThemedText style={styles.weatherEmoji}>{data.weather.emoji}</ThemedText>
              <View style={styles.flex}>
                <ThemedText type="small" themeColor="textSecondary">Right now in {data.capital}</ThemedText>
                <ThemedText style={styles.temperature}>{data.weather.temperature_c}°C · {data.weather.text}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Local time {data.weather.local_time.slice(11, 16)}</ThemedText>
              </View>
            </Card>
          ) : null}

          <View style={styles.actions}>
            <View style={styles.flex}>
              <ActionButton
                label={saved?.status === 'visited' ? '✓ Visited' : saved?.status === 'wishlist' ? '♡ On your wishlist' : 'Want to go'}
                secondary={Boolean(saved)}
                onPress={() => { if (!saved) void countryActions.set(code, 'wishlist'); }}
              />
            </View>
            <View style={styles.flex}>
              <ActionButton secondary label="Show on map" onPress={() => router.navigate({ pathname: '/', params: { country: code } })} />
            </View>
          </View>

          {data.about?.extract ? (
            <Card>
              <ThemedText style={styles.cardTitle}>About</ThemedText>
              <ThemedText style={styles.body}>{data.about.extract}</ThemedText>
              {data.about.url ? <ThemedText themeColor="primary" type="smallBold" onPress={() => void WebBrowser.openBrowserAsync(data.about!.url!)}>Read more on Wikipedia</ThemedText> : null}
            </Card>
          ) : null}

          {data.holidays.length ? (
            <Card>
              <ThemedText style={styles.cardTitle}>Public holidays coming up</ThemedText>
              {data.holidays.map((h) => (
                <View key={`${h.date}-${h.name}`} style={styles.holiday}>
                  <View style={[styles.date, { backgroundColor: theme.accent }]}>
                    <ThemedText style={styles.dateDay} themeColor="primary">{formatDate(h.date, { day: 'numeric' })}</ThemedText>
                    <ThemedText style={styles.dateMonth} themeColor="primary">{formatDate(h.date, { month: 'short' }).toUpperCase()}</ThemedText>
                  </View>
                  <View style={styles.flex}>
                    <ThemedText>{h.name}</ThemedText>
                    {h.local_name !== h.name ? <ThemedText type="small" themeColor="textSecondary">{h.local_name}</ThemedText> : null}
                  </View>
                </View>
              ))}
            </Card>
          ) : null}

          <ActionButton label={`Plan a trip to ${data.name}`} onPress={() => router.push({ pathname: '/trip-form', params: { destination: data.name } })} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>
            Wikipedia · Wikidata · Nager.Date · Open-Meteo
          </ThemedText>
        </>
      ) : null}
    </HeroScreen>
  );
}

function formatPopulation(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} billion`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} million`;
  return n.toLocaleString();
}

function Fact({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.fact, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <ThemedText type="small" themeColor="textSecondary">{label}</ThemedText>
      <ThemedText style={styles.factValue} numberOfLines={2}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.five },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  fact: { width: '48.5%', borderRadius: Radius.small + 6, borderWidth: 1, padding: Spacing.three, gap: 2 },
  factValue: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  weather: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  weatherEmoji: { fontSize: 44, lineHeight: 52 },
  temperature: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  cardTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  holiday: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 52 },
  date: { width: 48, borderRadius: Radius.small, alignItems: 'center', paddingVertical: Spacing.one },
  dateDay: { fontSize: 18, lineHeight: 22, fontWeight: '800' },
  dateMonth: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  credit: { textAlign: 'center' },
});
