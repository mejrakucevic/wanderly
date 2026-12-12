import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { continentOf, type ContinentId } from '@/constants/continents';
import { countryFlag, countryName } from '@/constants/countries';
import { formatDate } from '@/utils/format';

/** Ink color per continent, so a page of stamps reads at a glance. */
const INK: Record<ContinentId, string> = {
  europe: '#8FB8FF',
  asia: '#FF8F86',
  africa: '#F5C45A',
  northAmerica: '#7EDDAA',
  southAmerica: '#C9A2FF',
  oceania: '#62D5E3',
};

/** Same country, same tilt and shape every time. */
function hash(code: string) {
  return [...code].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7);
}

/**
 * A passport stamp for a country you have visited. `delay` lets a page of stamps be pressed on
 * one after another when the passport opens. Without `onPress` it is only a picture, not a button.
 */
export function CountryStamp({ code, visitedAt, delay = 0, onPress }: {
  code: string;
  visitedAt: string | null;
  delay?: number;
  onPress?: () => void;
}) {
  const h = hash(code);
  const tilt = (h % 17) - 8; // -8°…8°
  const round = h % 2 === 0;
  const continent = continentOf(code);
  const ink = continent ? INK[continent] : '#C7B8DA';
  const name = countryName(code);
  const date = visitedAt ? formatDate(visitedAt, { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() : 'VISITED';
  // Pressed onto the page: starts big and faint, lands at full ink.
  const press = new Keyframe({
    0: { opacity: 0, transform: [{ scale: 1.7 }, { rotate: `${tilt}deg` }] },
    100: { opacity: 1, transform: [{ scale: 1 }, { rotate: `${tilt}deg` }], easing: Easing.out(Easing.cubic) },
  }).duration(260).delay(delay);

  const label = `${name} stamp, ${date.toLowerCase()}`;
  const stamp = (
      <Animated.View entering={press} style={[styles.stamp, round ? styles.round : styles.square, { borderColor: ink, transform: [{ rotate: `${tilt}deg` }] }]}>
        <View style={[StyleSheet.absoluteFill, styles.inner, round ? styles.round : styles.squareInner, { borderColor: ink }]} />
        <ThemedText style={[styles.code, { color: ink }]}>{code}</ThemedText>
        <ThemedText style={styles.flag}>{countryFlag(code)}</ThemedText>
        <ThemedText numberOfLines={1} adjustsFontSizeToFit style={[styles.name, { color: ink }]}>{name.toUpperCase()}</ThemedText>
        <ThemedText numberOfLines={1} adjustsFontSizeToFit style={[styles.date, { color: ink }]}>{date}</ThemedText>
      </Animated.View>
  );
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.cell}>{stamp}</Pressable>
    : <View accessible accessibilityLabel={label} style={styles.cell}>{stamp}</View>;
}

const SIZE = 100;

const styles = StyleSheet.create({
  cell: { width: '33.33%', alignItems: 'center', paddingVertical: 6 },
  stamp: { width: SIZE, height: SIZE, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center', padding: 10, opacity: 0.92 },
  round: { borderRadius: SIZE / 2 },
  square: { borderRadius: 14 },
  squareInner: { borderRadius: 10 },
  inner: { margin: 4, borderWidth: 1, borderStyle: 'dashed' },
  code: { fontSize: 18, lineHeight: 20, fontWeight: '900', letterSpacing: 2 },
  flag: { fontSize: 20, lineHeight: 24 },
  name: { fontSize: 9, lineHeight: 12, fontWeight: '800', letterSpacing: 1, maxWidth: SIZE - 24 },
  date: { fontSize: 8, lineHeight: 10, fontWeight: '700', letterSpacing: 0.5, maxWidth: SIZE - 28 },
});
