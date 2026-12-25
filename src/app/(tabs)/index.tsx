import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CountryMap } from '@/components/map/country-map';
import { Globe } from '@/components/map/globe';
import { CountrySheet } from '@/components/map/country-sheet';
import { TopBar, TopBarButton } from '@/components/navigation/top-bar';
import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { FloatingTabBarSpace, Radius, Spacing } from '@/constants/theme';
import { hasOutline } from '@/constants/world';
import { useTravelData } from '@/data/travel-store';
import { useCurrentCountry } from '@/hooks/use-current-country';
import { useTheme } from '@/hooks/use-theme';

const TOP_BAR_HEIGHT = 110; // top bar plus the legend under it

/**
 * Home: a globe with your countries in color. Tapping a country flies into it and the map takes
 * over, with the country's panel; closing the panel (or tapping the sea) goes back out to the globe.
 */
export default function MapScreen() {
  const theme = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { countries, cities } = useTravelData();
  const [selected, setSelected] = useState<string | null>(null);
  // 'globe' while out in space; 'map' once the globe has flown into a country.
  const [mode, setMode] = useState<'globe' | 'map'>('globe');
  const [diveTo, setDiveTo] = useState<string | null>(null);
  // The map loads on the first dive and then stays, so later dives are instant.
  const [hasMap, setHasMap] = useState(false);

  function open(code: string | null) {
    if (!code) return;
    setSelected(code);
    setHasMap(true);
    if (mode === 'globe') setDiveTo(code);
  }
  function backToGlobe() {
    setSelected(null);
    setDiveTo(null);
    setMode('globe');
  }
  const current = useCurrentCountry();
  // After "where am I", open the country the phone is in as soon as it is known.
  const [locating, setLocating] = useState(false);
  if (locating && !current.isLocating && current.source === 'location') {
    setLocating(false);
    if (current.countryCode) open(current.countryCode);
  }

  // Search opens the map with ?country=FR: select it once, then clear the parameter.
  const requested = useLocalSearchParams<{ country?: string }>().country?.toUpperCase();
  const [handled, setHandled] = useState<string | undefined>();
  if (requested !== handled) {
    setHandled(requested);
    if (requested) open(requested);
  }
  useEffect(() => {
    if (requested) router.setParams({ country: undefined });
  }, [requested]);

  const visited = new Set(countries.filter((c) => c.status === 'visited').map((c) => c.country_code));
  const wishlist = new Set(countries.filter((c) => c.status === 'wishlist').map((c) => c.country_code));
  const bottom = FloatingTabBarSpace + safe.bottom / 2;
  const sheetHeight = Math.min(440, height * 0.5) + bottom;
  // The globe sits between the legend and the buttons at the bottom.
  const globeTop = safe.top + TOP_BAR_HEIGHT;
  const globeCenter = (globeTop + height - bottom - 80) / 2;
  const dots = [...visited, ...wishlist].filter((code) => !hasOutline(code));

  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      {hasMap ? (
        <CountryMap
          visited={visited}
          wishlist={wishlist}
          selected={selected}
          onSelect={(code) => (code ? setSelected(code) : backToGlobe())}
          showsUserLocation={current.hasPermission}
          cities={cities}
          insets={{ top: safe.top + TOP_BAR_HEIGHT, bottom: selected ? sheetHeight : bottom }}
        />
      ) : null}
      {/* Always there: hidden while the map is open, so it can zoom back out from the same country. */}
      <Globe
        width={width}
        height={height}
        centerY={globeCenter}
        visited={visited}
        wishlist={wishlist}
        dots={dots}
        diveTo={diveTo}
        onSelect={open}
        onDived={() => setMode('map')}
      />

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: safe.top }]}>
        <TopBar
          search
          transparent
          action={Platform.OS !== 'web' ? (
            <TopBarButton icon="pin" label="Show the country I’m in" onPress={() => { setLocating(true); void current.locate(); }} />
          ) : undefined}
        />
        <View pointerEvents="none" style={styles.legend}>
          <Legend color={theme.visited} label={`${visited.size} visited`} />
          <Legend color={theme.pinWishlist} label={`${wishlist.size} want to go`} />
        </View>
      </View>

      {mode === 'map' && selected ? (
        // The panel reaches the bottom of the screen; its content stops above the floating tab bar.
        <Animated.View key={selected} entering={FadeInDown.duration(220).easing(Easing.out(Easing.quad))} exiting={FadeOutDown.duration(160)} style={styles.sheet}>
          <CountrySheet code={selected} onClose={backToGlobe} maxHeight={sheetHeight} bottomInset={bottom} />
        </Animated.View>
      ) : mode === 'globe' && !diveTo ? (
        <Animated.View entering={FadeIn.delay(150)} exiting={FadeOut.duration(150)} pointerEvents="box-none" style={[styles.controls, { bottom }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My countries"
            onPress={() => router.push('/countries')}
            style={({ pressed }) => [styles.pill, { backgroundColor: theme.bar, borderColor: theme.border }, pressed && { opacity: 0.8 }]}>
            <AppIcon name="globe" color={theme.text} size={24} />
            <ThemedText style={styles.pillLabel}>Countries</ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a country"
            onPress={() => router.push('/country-picker')}
            style={({ pressed }) => [styles.fab, { backgroundColor: theme.primary }, pressed && { opacity: 0.85 }]}>
            <AppIcon name="add" color={theme.onPrimary} size={30} />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.legendItem, { backgroundColor: theme.bar }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <ThemedText type="small">{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  legend: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.three },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one + 2, opacity: 0.92 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  controls: { position: 'absolute', left: Spacing.three, right: Spacing.three, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 60, borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: Spacing.four },
  pillLabel: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  fab: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
