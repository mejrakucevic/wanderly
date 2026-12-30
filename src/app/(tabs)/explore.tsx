import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';

import { TopBarButton } from '@/components/navigation/top-bar';
import { TabScreen } from '@/components/navigation/tab-screen';
import { FeedView } from '@/components/social/feed-view';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { countryFlag, countryName } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { getFeatured, getHolidays, type Destination } from '@/services/explore';
import { formatDate } from '@/utils/format';
import { imageSource } from '@/lib/image-source';

type ExploreView = 'discover' | 'feed';
const VIEWS = [
  { value: 'discover', label: 'Discover' },
  { value: 'feed', label: 'Feed' },
] as const;

/**
 * Two views: Discover (featured destinations by theme, your wishlist countries and their coming
 * holidays) and Feed (what people post from their trips). Search opens any country.
 */
export default function ExploreScreen() {
  const { trips, reload } = useTravelData();
  const [view, setView] = useState<ExploreView>('discover');
  const [reloads, setReloads] = useState(0);
  const feed = view === 'feed';

  return (
    <TabScreen
      search="explore"
      action={feed && trips.length > 0
        ? <TopBarButton icon="edit" label="Write a post" onPress={() => router.push({ pathname: '/entry-form', params: { post: '1' } })} />
        : undefined}
      onRefresh={feed ? () => { setReloads((n) => n + 1); void reload(); } : undefined}>
      <SegmentedControl segments={VIEWS} value={view} onChange={setView} />
      {feed ? <FeedView reloadKey={reloads} /> : <Discover />}
    </TabScreen>
  );
}

/** Featured destinations, travel themes, wishlist countries and their holidays. */
function Discover() {
  const theme = useTheme();
  const { countries } = useTravelData();
  const featured = useRequest('featured', getFeatured);
  const [themeId, setThemeId] = useState<string | null>(null);
  const wishlist = countries.filter((c) => c.status === 'wishlist').map((c) => c.country_code);
  const holidays = useRequest(wishlist.length ? wishlist.slice(0, 10).join(',') : null, () => getHolidays(wishlist.slice(0, 10), 120));

  const destinations = featured.data?.destinations ?? [];
  const shown = themeId ? destinations.filter((d) => d.theme === themeId) : destinations;
  const openPlace = (d: Destination) => router.push({ pathname: '/explore/place/[title]', params: { title: d.title, country: d.country_code } });

  return (
    <>
      {featured.error ? (
        <Card>
          <ThemedText themeColor="danger">{featured.error}</ThemedText>
          <ActionButton secondary label="Try again" onPress={featured.retry} />
        </Card>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="Featured destinations" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
          {featured.isLoading ? [0, 1].map((i) => <View key={i} style={[styles.hero, { backgroundColor: theme.backgroundElement }]} />) : null}
          {shown.slice(0, 8).map((destination, index) => (
            <Animated.View key={destination.title} entering={FadeInRight.delay(index * 70).duration(350)}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${destination.name}, ${countryName(destination.country_code)}`} onPress={() => openPlace(destination)}>
                <View style={[styles.hero, { backgroundColor: theme.backgroundElement }]}>
                  {destination.image ? <Image source={imageSource(destination.image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} /> : null}
                  <View style={styles.shade} />
                  <ThemedText style={styles.rank}>{index + 1}</ThemedText>
                  <View style={styles.heroText}>
                    <ThemedText style={styles.heroName} numberOfLines={2}>{destination.name}</ThemedText>
                    <ThemedText style={styles.heroMeta}>{countryFlag(destination.country_code)} {countryName(destination.country_code)}</ThemedText>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          ))}
        </ScrollView>
      </View>

      {featured.data ? (
        <View style={styles.section}>
          <SectionTitle title="Discover by travel theme" />
          <View style={styles.themes}>
            {featured.data.themes.map((t) => {
              const on = themeId === t.id;
              return (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setThemeId(on ? null : t.id)}
                  style={({ pressed }) => [styles.theme, { backgroundColor: on ? theme.backgroundSelected : theme.backgroundElement, borderColor: on ? theme.primary : theme.border }, pressed && { opacity: 0.8 }]}>
                  <ThemedText style={styles.themeEmoji}>{t.emoji}</ThemedText>
                  <ThemedText type="smallBold">{t.label}</ThemedText>
                </Pressable>
              );
            })}
          </View>
          {themeId ? (
            <View style={styles.grid}>
              {shown.map((destination, index) => (
                <Animated.View key={destination.title} entering={FadeInDown.delay(index * 60).duration(300)} style={styles.gridCell}>
                  <Pressable accessibilityRole="button" onPress={() => openPlace(destination)}>
                    <View style={[styles.tile, { backgroundColor: theme.backgroundElement }]}>
                      {destination.image ? <Image source={imageSource(destination.image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} /> : null}
                      <View style={styles.shade} />
                      <ThemedText style={styles.tileName} numberOfLines={2}>{destination.name}</ThemedText>
                    </View>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{countryFlag(destination.country_code)} {countryName(destination.country_code)}</ThemedText>
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="Countries you want to visit" />
        {wishlist.length === 0 ? (
          <ThemedText themeColor="textSecondary">Mark countries as “Want to go” on the map and they’ll appear here with their holidays and weather.</ThemedText>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {wishlist.map((code) => (
              <Pressable
                key={code}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/explore/country/[code]', params: { code } })}
                style={({ pressed }) => [styles.country, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && { opacity: 0.8 }]}>
                <ThemedText style={styles.countryFlag}>{countryFlag(code)}</ThemedText>
                <ThemedText type="smallBold" numberOfLines={1}>{countryName(code)}</ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {holidays.data && holidays.data.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle title="Coming up in your wishlist" />
          <Card>
            {holidays.data.slice(0, 8).map((h) => (
              <Pressable
                key={`${h.country_code}-${h.date}-${h.name}`}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/explore/country/[code]', params: { code: h.country_code } })}
                style={styles.holiday}>
                <View style={[styles.date, { backgroundColor: theme.accent }]}>
                  <ThemedText style={styles.dateDay} themeColor="primary">{formatDate(h.date, { day: 'numeric' })}</ThemedText>
                  <ThemedText style={styles.dateMonth} themeColor="primary">{formatDate(h.date, { month: 'short' }).toUpperCase()}</ThemedText>
                </View>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{h.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">{countryFlag(h.country_code)} {countryName(h.country_code)} · {h.local_name}</ThemedText>
                </View>
                <AppIcon name="chevron" color={theme.textSecondary} size={16} />
              </Pressable>
            ))}
          </Card>
        </View>
      ) : null}

      <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>
        Text and photos: Wikipedia and Wikimedia Commons · Facts: Wikidata · Holidays: Nager.Date · Weather: Open-Meteo
      </ThemedText>
    </>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{title}</ThemedText>;
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
  sectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  carousel: { gap: Spacing.three, paddingRight: Spacing.three },
  hero: { width: 280, height: 340, borderRadius: Radius.card, overflow: 'hidden', justifyContent: 'flex-end' },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 11, 31, 0.35)' },
  rank: { position: 'absolute', top: Spacing.three, left: Spacing.four, color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontWeight: '800', textDecorationLine: 'underline' },
  heroText: { padding: Spacing.four, gap: Spacing.one },
  heroName: { color: '#FFFFFF', fontSize: 30, lineHeight: 36, fontWeight: '800' },
  heroMeta: { color: '#FFFFFF', fontSize: 16 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  theme: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: Spacing.three, minHeight: 48 },
  themeEmoji: { fontSize: 20, lineHeight: 26 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.one },
  gridCell: { width: '50%', padding: Spacing.one, gap: Spacing.one },
  tile: { height: 150, borderRadius: Radius.small + 6, overflow: 'hidden', justifyContent: 'flex-end', padding: Spacing.three },
  tileName: { color: '#FFFFFF', fontSize: 18, lineHeight: 22, fontWeight: '800' },
  country: { width: 120, borderRadius: Radius.card, borderWidth: 1, padding: Spacing.three, alignItems: 'center', gap: Spacing.one },
  countryFlag: { fontSize: 36, lineHeight: 44 },
  holiday: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56 },
  date: { width: 48, borderRadius: Radius.small, alignItems: 'center', paddingVertical: Spacing.one },
  dateDay: { fontSize: 18, lineHeight: 22, fontWeight: '800' },
  dateMonth: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  flex: { flex: 1 },
  credit: { textAlign: 'center' },
});
