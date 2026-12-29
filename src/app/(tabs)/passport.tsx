import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { WorldSvg } from '@/components/map/world-svg';
import { TabScreen } from '@/components/navigation/tab-screen';
import { TopBarButton } from '@/components/navigation/top-bar';
import { IdentityPage } from '@/components/passport/identity-page';
import { CountryStamp } from '@/components/passport/country-stamp';
import { PassportCover } from '@/components/passport/passport-cover';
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
/** The page content starts appearing while the cover is still opening. */
const CONTENT_DELAY = 450;

/**
 * Your profile: your travel passport (the countries you have been to on a world map, with totals per
 * continent), the way to your friends, and settings.
 */
export default function PassportScreen() {
  const theme = useTheme();
  const { countries, cities, status, error, isLoading, reload } = useTravelData();
  const visitedCities = cities.filter((c) => c.status === 'visited');
  const visited = countries.filter((c) => c.status === 'visited')
    .sort((a, b) => countryName(a.country_code).localeCompare(countryName(b.country_code)));
  const wishlist = countries.filter((c) => c.status === 'wishlist');
  const visitedCodes = new Set(visited.map((c) => c.country_code));
  const percent = Math.round((visited.length / WORLD_COUNTRY_COUNT) * 100);
  const continents = continentProgress(visitedCodes);
  const continentsVisited = CONTINENT_IDS.filter((id) => continents[id].visited > 0).length;

  // Every time the tab opens, the cover swings open and the pages appear one after another.
  const [opened, setOpened] = useState(0);
  useFocusEffect(useCallback(() => { setOpened((n) => n + 1); }, []));
  let order = 0;
  const appear = (child: ReactNode) => <Appear key={`${opened}-${order}`} index={order++}>{child}</Appear>;

  const share = () => {
    void Share.share({
      message: `I’ve been to ${visited.length} of ${WORLD_COUNTRY_COUNT} countries (${percent}% of the world) 🌍 Tracked with Wanderly.`,
    }).catch(() => {});
  };
  const openOnMap = (code: string) => router.navigate({ pathname: '/', params: { country: code } });

  return (
    <View style={styles.page}>
    <TabScreen
      title="Profile"
      action={(
        <>
          <TopBarButton icon="share" label="Share your passport" onPress={share} />
          <TopBarButton icon="settings" label="Settings and account" onPress={() => router.push('/profile')} />
        </>
      )}
      onRefresh={reload}
      refreshing={status === 'loading' && !isLoading}>
      <DataStatus isLoading={isLoading} error={error} onRetry={reload} />

      {appear(<IdentityPage countries={visited.length} continents={continentsVisited} cities={visitedCities.length} />)}

      {appear(
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Friends: feed, people and travel buddies"
          onPress={() => router.push('/friends')}
          style={({ pressed }) => [styles.link, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
          <AppIcon name="people" color={theme.primary} size={24} />
          <View style={styles.flex}>
            <ThemedText style={styles.linkTitle}>Friends</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">Feed, people and travel buddies</ThemedText>
          </View>
          <AppIcon name="chevron" color={theme.textSecondary} size={18} />
        </Pressable>,
      )}

      {appear(
        <WorldSvg
          fillFor={(code) => (visitedCodes.has(code) ? theme.visited : undefined)}
          land={theme.land}
          border={theme.background}
          onSelect={openOnMap}
          dots={[...visitedCodes]}
        />,
      )}

      {appear(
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
      </Card>,
      )}

      {visited.length > 0 ? appear(
        <Card style={styles.card}>
          <Heading title="Stamps" detail={`${visited.length} countr${visited.length === 1 ? 'y' : 'ies'} stamped`} />
          <View style={styles.stamps}>
            {visited.map((c, index) => (
              <CountryStamp
                key={`${opened}-${c.country_code}`}
                code={c.country_code}
                visitedAt={c.visited_at}
                delay={CONTENT_DELAY + 500 + Math.min(index, 12) * 120}
                onPress={() => openOnMap(c.country_code)}
              />
            ))}
          </View>
        </Card>,
      ) : null}

      {appear(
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
      </Pressable>,
      )}

      {appear(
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
      </Card>,
      )}
    </TabScreen>
    <PassportCover play={opened} />
    </View>
  );
}

/** A passport section that slides up into place after the cover opens, one after another. */
function Appear({ index, children }: { index: number; children: ReactNode }) {
  return <Animated.View entering={FadeInDown.delay(CONTENT_DELAY + index * 90).duration(450)}>{children}</Animated.View>;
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

/** Progress bar that fills from empty when it appears. */
function Bar({ ratio, label, height = 22 }: { ratio: number; label?: string; height?: number }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const target = ratio > 0 ? Math.max(ratio * 100, 4) : 0; // a visible dot for the first country
  const width = useSharedValue(reduceMotion ? target : 0);
  useEffect(() => {
    width.value = reduceMotion ? target : withDelay(CONTENT_DELAY + 300, withTiming(target, { duration: 900 }));
  }, [target, reduceMotion, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={[styles.track, { height, backgroundColor: theme.backgroundSelected }]}>
      <Animated.View style={[styles.fill, { backgroundColor: theme.visited }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.two },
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
  link: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 64,
    borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  linkTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  count: { width: 48, textAlign: 'right' },
  percent: { width: 44, textAlign: 'right' },
});
