import { router } from 'expo-router';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { WorldSvg } from '@/components/map/world-svg';
import { TabScreen } from '@/components/navigation/tab-screen';
import { TopBarButton } from '@/components/navigation/top-bar';
import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { DataStatus } from '@/components/ui/data-status';
import { CONTINENT_IDS, WORLD_COUNTRY_COUNT, continentProgress } from '@/constants/continents';
import { countryFlag, countryName } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';

const PREVIEW_COUNT = 5;

/** Your travel passport: the countries you have been to on a world map, with totals per continent. */
export default function PassportScreen() {
  const theme = useTheme();
  const { countries, status, error, isLoading, reload } = useTravelData();
  const visited = countries.filter((c) => c.status === 'visited')
    .sort((a, b) => countryName(a.country_code).localeCompare(countryName(b.country_code)));
  const wishlist = countries.filter((c) => c.status === 'wishlist');
  const visitedCodes = new Set(visited.map((c) => c.country_code));
  const percent = Math.round((visited.length / WORLD_COUNTRY_COUNT) * 100);
  const continents = continentProgress(visitedCodes);

  const share = () => {
    void Share.share({
      message: `I’ve been to ${visited.length} of ${WORLD_COUNTRY_COUNT} countries (${percent}% of the world) 🌍 Tracked with Wanderly.`,
    }).catch(() => {});
  };
  const openOnMap = (code: string) => router.navigate({ pathname: '/', params: { country: code } });

  return (
    <TabScreen
      title="Passport"
      action={<TopBarButton icon="share" label="Share your passport" onPress={share} />}
      onRefresh={reload}
      refreshing={status === 'loading' && !isLoading}>
      <DataStatus isLoading={isLoading} error={error} onRetry={reload} />

      <WorldSvg
        fillFor={(code) => (visitedCodes.has(code) ? theme.visited : undefined)}
        land={theme.land}
        border={theme.background}
        onSelect={openOnMap}
        dots={[...visitedCodes]}
      />

      <Card style={styles.card}>
        <ThemedText style={styles.cardTitle}>In total</ThemedText>
        <View style={styles.totals}>
          <View style={styles.total}>
            <ThemedText style={[styles.big, { color: theme.visited }]}>
              {visited.length}
              <ThemedText style={[styles.of, { color: theme.visited }]}> / {WORLD_COUNTRY_COUNT}</ThemedText>
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.caption}>countries</ThemedText>
          </View>
          <View style={styles.total}>
            <ThemedText style={[styles.big, { color: theme.visited }]}>
              {percent}
              <ThemedText style={[styles.of, { color: theme.visited }]}>%</ThemedText>
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.caption}>of the world</ThemedText>
          </View>
        </View>
        <Bar ratio={visited.length / WORLD_COUNTRY_COUNT} label={`${percent} percent of the world`} />
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Based on the {WORLD_COUNTRY_COUNT} UN member and observer states
        </ThemedText>
      </Card>

      <Pressable accessibilityRole="button" accessibilityLabel={`My countries, ${visited.length} visited`} onPress={() => router.push('/countries')}>
        <Card style={styles.card}>
          <Heading title="My countries" detail={wishlist.length > 0 ? `${wishlist.length} more on your “Want to go” list` : undefined} />
          {visited.slice(0, PREVIEW_COUNT).map((c) => (
            <View key={c.id} style={styles.country}>
              <ThemedText style={styles.flag}>{countryFlag(c.country_code)}</ThemedText>
              <ThemedText style={styles.countryName}>{countryName(c.country_code)}</ThemedText>
            </View>
          ))}
          {visited.length > PREVIEW_COUNT ? (
            <ThemedText type="small" themeColor="primary">and {visited.length - PREVIEW_COUNT} more</ThemedText>
          ) : null}
          {visited.length === 0 && !isLoading ? (
            <ThemedText themeColor="textSecondary">
              <ThemedText themeColor="primary" onPress={() => router.push('/country-picker')}>Add countries</ThemedText> you have been to, or tap them on the map.
            </ThemedText>
          ) : null}
        </Card>
      </Pressable>

      <Card style={styles.card}>
        <Heading title="My continents" />
        {CONTINENT_IDS.map((id) => {
          const c = continents[id];
          return (
            <View key={id} style={styles.continent} accessible accessibilityLabel={`${c.name}: ${c.visited} of ${c.total} countries, ${c.percent} percent`}>
              <ThemedText style={styles.continentName} numberOfLines={1}>{c.name}</ThemedText>
              <View style={styles.flex}><Bar ratio={c.visited / c.total} height={12} /></View>
              <ThemedText style={styles.count}>{c.visited}/{c.total}</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.percent}>{c.percent}%</ThemedText>
            </View>
          );
        })}
      </Card>
    </TabScreen>
  );
}

function Heading({ title, detail }: { title: string; detail?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.heading}>
      <View style={styles.flex}>
        <ThemedText style={styles.cardTitle}>{title}</ThemedText>
        {detail ? <ThemedText type="small" themeColor="textSecondary">{detail}</ThemedText> : null}
      </View>
      <AppIcon name="chevron" color={theme.textSecondary} size={18} />
    </View>
  );
}

function Bar({ ratio, label, height = 22 }: { ratio: number; label?: string; height?: number }) {
  const theme = useTheme();
  const width = ratio > 0 ? Math.max(ratio * 100, 4) : 0; // a visible dot for the first country
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={[styles.track, { height, backgroundColor: theme.backgroundSelected }]}>
      <View style={[styles.fill, { width: `${width}%`, backgroundColor: theme.visited }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.four, gap: Spacing.three },
  cardTitle: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  totals: { flexDirection: 'row' },
  total: { flex: 1, alignItems: 'center' },
  big: { fontSize: 60, lineHeight: 68, fontWeight: '900' },
  of: { fontSize: 32, lineHeight: 40, fontWeight: '900' },
  caption: { fontSize: 18, lineHeight: 24 },
  center: { textAlign: 'center' },
  track: { borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill },
  country: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flag: { fontSize: 28, lineHeight: 36 },
  countryName: { fontSize: 18, lineHeight: 24 },
  continent: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  continentName: { width: 110, fontSize: 16 },
  flex: { flex: 1 },
  count: { width: 48, textAlign: 'right' },
  percent: { width: 44, textAlign: 'right' },
});
