import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { CountryStamp } from '@/components/passport/country-stamp';
import { ThemedText } from '@/components/themed-text';
import { RouteLine } from '@/components/trips/route-line';
import { ActionButton } from '@/components/ui/action-button';
import { DataStatus } from '@/components/ui/data-status';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { countryFlag, countryName } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { useDefaultCover } from '@/lib/default-cover';
import { imageSource } from '@/lib/image-source';
import { useTripPhotoUrl } from '@/lib/trip-photos';
import { asPlace } from '@/services/places';
import { listPhotos } from '@/services/photos';
import type { DiaryEntry, Trip, TripActivity } from '@/types/models';
import { daysBetween, formatDate, formatDateRange, todayISO } from '@/utils/format';
import { goBack } from '@/utils/navigation';
import { formatKm, mainCountry, routeKm, storyRoute, uniquePlaces, type StoryPoint } from '@/utils/story';

const MAX_MOMENTS = 5;
type Slide = { key: string; label: string; image?: string | null; render: () => ReactNode };

/** A trip retold as full-screen pages to swipe or tap through, ending with a card to share. */
export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trips, activities, entries, isLoading, error, reload } = useTravelData();
  const trip = trips.find((t) => t.id === id);
  if (!trip) {
    return (
      <Screen showBack title="Trip story">
        {isLoading || error ? <DataStatus isLoading={isLoading} error={error} onRetry={reload} />
          : <EmptyState icon="trips" title="This trip isn’t here anymore" description="It may have been deleted." />}
      </Screen>
    );
  }
  return <Story trip={trip} activities={activities.filter((a) => a.trip_id === trip.id)} entries={entries.filter((e) => e.trip_id === trip.id)} />;
}

function Story({ trip, activities, entries }: { trip: Trip; activities: TripActivity[]; entries: DiaryEntry[] }) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);

  // Only what has happened: on a trip that is still going, plans for later are not part of the story.
  const today = todayISO();
  const done = activities.filter((a) => a.activity_date <= today);
  const written = entries.filter((e) => e.entry_date <= today).sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  const lastDay = trip.end_date < today ? trip.end_date : today;
  const days = Math.max(1, daysBetween(trip.start_date, lastDay) + 1);

  const route = storyRoute([
    ...done.map((a) => ({ date: a.activity_date, time: a.start_time, place: asPlace(a.place) })),
    ...written.map((e) => ({ date: e.entry_date, place: asPlace(e.place) })),
  ]);
  const places = uniquePlaces(route);
  const km = routeKm(route);

  const ownCover = useTripPhotoUrl(trip.cover_image_path);
  const defaultCover = useDefaultCover(trip.destination, true);
  const cover = ownCover ?? defaultCover?.image ?? null;
  const country = mainCountry(places) ?? defaultCover?.country_code ?? null;

  // Photos of the diary entries; an entry whose photos can't load is told without them.
  const photos = useRequest(
    written.length ? `story-${written.map((e) => `${e.id}:${e.updated_at}`).join(',')}` : null,
    async () => Object.fromEntries(await Promise.all(written.map(async (e) => [e.id, (await listPhotos(e.id).catch(() => []))[0]?.url ?? null] as const))),
  );
  const photoOf = (entry: DiaryEntry) => photos.data?.[entry.id] ?? null;
  // Moments with a photo first, then shown in the order they happened.
  const moments = [...written].sort((a, b) => Number(Boolean(photoOf(b))) - Number(Boolean(photoOf(a)))).slice(0, MAX_MOMENTS)
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));

  const stats = [
    { value: days, label: days === 1 ? 'day' : 'days' },
    ...(places.length ? [{ value: places.length, label: places.length === 1 ? 'place' : 'places' }] : []),
    ...(done.length ? [{ value: done.length, label: done.length === 1 ? 'plan done' : 'plans done' }] : []),
    ...(written.length ? [{ value: written.length, label: written.length === 1 ? 'memory' : 'memories' }] : []),
  ];

  const slides: Slide[] = [
    {
      key: 'cover', label: 'Cover', image: cover,
      render: () => (
        <View style={styles.bottom}>
          <Reveal><ThemedText type="smallBold" themeColor="gold" style={styles.kicker}>THE STORY OF</ThemedText></Reveal>
          <Reveal delay={150}><ThemedText style={styles.hero}>{trip.title}</ThemedText></Reveal>
          <Reveal delay={300}><ThemedText style={styles.white}>{trip.destination} · {formatDateRange(trip.start_date, trip.end_date)}</ThemedText></Reveal>
          <Reveal delay={900}><ThemedText type="small" style={[styles.soft, styles.left]}>Tap or swipe to relive it</ThemedText></Reveal>
        </View>
      ),
    },
    ...(places.length > 1 ? [{
      key: 'route', label: `You went to ${places.length} places`,
      render: () => (
        <View style={styles.center}>
          <Reveal><ThemedText style={styles.heading}>Your path through {trip.destination.split(',')[0]}</ThemedText></Reveal>
          <RouteLine animated route={route} width={Math.min(width - 48, 420)} height={Math.min(height * 0.42, 420)} line={theme.primary} dot={theme.gold} />
          <Reveal delay={1800}><ThemedText style={styles.big} themeColor="gold">{formatKm(km)}</ThemedText></Reveal>
          <Reveal delay={2000}><ThemedText style={styles.soft}>in a straight line, from {places[0].name} to {route[route.length - 1].name}</ThemedText></Reveal>
        </View>
      ),
    }] : []),
    {
      key: 'stats', label: 'In numbers',
      render: () => (
        <View style={styles.center}>
          <Reveal><ThemedText style={styles.heading}>The trip in numbers</ThemedText></Reveal>
          {stats.map((stat, i) => (
            <Reveal key={stat.label} delay={200 + i * 180}>
              <View style={styles.stat}>
                <CountUp value={stat.value} delay={200 + i * 180} />
                <ThemedText style={styles.statLabel}>{stat.label}</ThemedText>
              </View>
            </Reveal>
          ))}
        </View>
      ),
    },
    ...moments.map((entry) => ({
      key: entry.id, label: entry.title, image: photoOf(entry),
      render: () => (
        <View style={photoOf(entry) ? styles.bottom : styles.center}>
          <Reveal><ThemedText type="smallBold" themeColor="gold">{formatDate(entry.entry_date, { weekday: 'long', day: 'numeric', month: 'long' })}</ThemedText></Reveal>
          <Reveal delay={150}><ThemedText style={[styles.heading, photoOf(entry) && styles.left]}>{entry.title}</ThemedText></Reveal>
          {entry.content ? <Reveal delay={300}><ThemedText style={[styles.white, !photoOf(entry) && styles.centered]} numberOfLines={photoOf(entry) ? 5 : 12}>{entry.content}</ThemedText></Reveal> : null}
        </View>
      ),
    })),
    ...(country ? [{
      key: 'stamp', label: `${countryName(country)} stamp`,
      render: () => (
        <View style={styles.center}>
          <Reveal><ThemedText style={styles.heading}>Stamped in your passport</ThemedText></Reveal>
          <View style={[styles.page, { backgroundColor: theme.passport, borderColor: theme.gold }]}>
            <View style={styles.stamp}><CountryStamp code={country} visitedAt={trip.start_date} delay={600} /></View>
          </View>
        </View>
      ),
    }] : []),
    {
      key: 'share', label: 'Share',
      render: () => <ShareCard trip={trip} cover={cover} country={country} route={route} placeCount={places.length} km={km} stats={stats} width={Math.min(width - 72, (height - insets.top - insets.bottom - 220) * 0.625, 340)} />,
    },
  ];

  const current = Math.min(index, slides.length - 1);
  const go = (to: number) => {
    const next = Math.max(0, Math.min(slides.length - 1, to));
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: true });
  };
  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}>
        {slides.map((slide, i) => {
          const content = (
            <>
              {slide.image ? (
                <>
                  <Image source={imageSource(slide.image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
                  <View style={[StyleSheet.absoluteFill, styles.shade]} />
                </>
              ) : null}
              {/* Drawn when reached, so its animation plays then. */}
              <View key={i === current ? 'shown' : 'waiting'} style={[styles.flex, { paddingTop: insets.top + 64, paddingBottom: insets.bottom + Spacing.four }]}>
                {i === current ? slide.render() : null}
              </View>
            </>
          );
          const size = { width, height };
          return i === slides.length - 1 ? <View key={slide.key} style={size}>{content}</View> : (
            <Pressable
              key={slide.key}
              accessibilityRole="button"
              accessibilityLabel={slide.label}
              accessibilityHint="Goes to the next page"
              onPress={({ nativeEvent }) => go(nativeEvent.pageX < width * 0.28 ? i - 1 : i + 1)}
              style={size}>
              {content}
            </Pressable>
          );
        })}
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.top, { top: insets.top + Spacing.two }]}>
        <View accessibilityLabel={`Page ${current + 1} of ${slides.length}`} style={styles.bars}>
          {slides.map((slide, i) => <View key={slide.key} style={[styles.bar, { backgroundColor: i <= current ? '#FFFFFF' : 'rgba(255,255,255,0.3)' }]} />)}
        </View>
        <View style={styles.close}><IconButton icon="close" label="Close story" onPress={() => goBack({ pathname: '/trip/[id]', params: { id: trip.id } })} /></View>
      </View>
    </View>
  );
}

const Reveal = ({ delay = 0, children }: { delay?: number; children: ReactNode }) => (
  <Animated.View entering={FadeInDown.delay(delay).duration(500)}>{children}</Animated.View>
);

/** Counts from 0 to `value` in well under a second. */
function CountUp({ value, delay }: { value: number; delay: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const started = Date.now() + delay;
    const timer = setInterval(() => {
      const part = Math.max(0, Math.min(1, (Date.now() - started) / 700));
      setShown(Math.round(value * part));
      if (part === 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [value, delay]);
  return <ThemedText accessibilityLabel={String(value)} themeColor="gold" style={styles.statValue}>{shown}</ThemedText>;
}

/** The last page: a picture of the trip to share. It holds no diary text, costs or other people's names. */
function ShareCard({ trip, cover, country, route, placeCount, km, stats, width }: {
  trip: Trip; cover: string | null; country: string | null; route: StoryPoint[]; placeCount: number; km: number; stats: { value: number; label: string }[]; width: number;
}) {
  const theme = useTheme();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    setError(null);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available on this device. You can take a screenshot instead.');
      const file = await captureRef(card, { format: 'png', quality: 1, width: 1080 });
      await Sharing.shareAsync(file, { mimeType: 'image/png', dialogTitle: `Share ${trip.title}` });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The picture could not be shared.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Animated.View entering={FadeInUp.duration(450)} style={styles.center}>
      <View ref={card} collapsable={false} style={[styles.card, { width, height: width * 1.6, backgroundColor: theme.passport }]}>
        {cover ? <Image source={imageSource(cover)} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <View style={[StyleSheet.absoluteFill, styles.cardShade]} />
        <View style={styles.cardTop}>
          <ThemedText type="smallBold" themeColor="gold" style={styles.kicker}>WANDERLY</ThemedText>
          {country ? <ThemedText style={styles.flag}>{countryFlag(country)}</ThemedText> : null}
        </View>
        {/* In a View because on the web a bare svg is painted under the cover. */}
        {placeCount > 1 ? <View><RouteLine route={route} width={width - 32} height={width * 0.6} line="#FFFFFF" dot={theme.gold} /></View> : null}
        <View style={styles.cardText}>
          <ThemedText style={styles.cardTitle} numberOfLines={2}>{trip.title}</ThemedText>
          <ThemedText type="small" style={styles.white}>{trip.destination} · {formatDateRange(trip.start_date, trip.end_date)}</ThemedText>
          <ThemedText type="smallBold" themeColor="gold">
            {[...stats.slice(0, 2).map((s) => `${s.value} ${s.label}`), ...(placeCount > 1 ? [formatKm(km)] : [])].join('  ·  ')}
          </ThemedText>
        </View>
      </View>
      {error ? <ThemedText accessibilityRole="alert" themeColor="danger" style={styles.error}>{error}</ThemedText> : null}
      <ActionButton label="Share as a picture" loading={busy} onPress={() => void share()} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bottom: { flex: 1, justifyContent: 'flex-end', gap: Spacing.two, padding: Spacing.four },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, paddingHorizontal: Spacing.four },
  shade: { backgroundColor: 'rgba(15,8,24,0.52)' },
  top: { position: 'absolute', left: Spacing.three, right: Spacing.three, gap: Spacing.two },
  bars: { flexDirection: 'row', gap: Spacing.one },
  bar: { flex: 1, height: 3, borderRadius: Radius.pill },
  close: { alignSelf: 'flex-end' },
  kicker: { letterSpacing: 3 },
  hero: { color: '#FFFFFF', fontSize: 44, lineHeight: 50, fontWeight: '800' },
  heading: { color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontWeight: '800', textAlign: 'center' },
  big: { fontSize: 48, lineHeight: 56, fontWeight: '800', textAlign: 'center' },
  white: { color: '#FFFFFF' },
  left: { textAlign: 'left' },
  centered: { textAlign: 'center' },
  soft: { color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.three, width: 260 },
  statValue: { fontSize: 56, lineHeight: 64, fontWeight: '800', minWidth: 96, textAlign: 'right' },
  statLabel: { color: '#FFFFFF', fontSize: 22, lineHeight: 28 },
  page: { width: 260, height: 260, borderRadius: Radius.card, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stamp: { width: 360, alignItems: 'center', transform: [{ scale: 1.8 }] },
  card: { borderRadius: Radius.card, overflow: 'hidden', padding: Spacing.three, justifyContent: 'space-between' },
  cardShade: { backgroundColor: 'rgba(26,16,38,0.55)' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flag: { fontSize: 28, lineHeight: 34 },
  cardText: { gap: Spacing.one },
  cardTitle: { color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontWeight: '800' },
  error: { textAlign: 'center' },
});
