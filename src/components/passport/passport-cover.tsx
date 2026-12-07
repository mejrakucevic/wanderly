import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const OPEN_MS = 900;
const DELAY_MS = 250;

/**
 * The passport's cover, laid over the passport page and swung open around its left edge like a
 * book, each time `play` changes (every time the tab opens). Skipped when the device asks for
 * reduced motion. It never blocks touches.
 */
export function PassportCover({ play }: { play: number }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const [done, setDone] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) return;
    progress.value = 0;
    progress.value = withDelay(DELAY_MS, withTiming(1, { duration: OPEN_MS, easing: Easing.inOut(Easing.cubic) }));
    const timer = setTimeout(() => setDone(true), DELAY_MS + OPEN_MS + 50);
    return () => {
      clearTimeout(timer);
      setDone(false); // shown again for the next opening
    };
  }, [play, reduceMotion, progress]);

  const cover = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.7, 1], [1, 1, 0]),
    transform: [{ perspective: 1400 }, { rotateY: `${interpolate(progress.value, [0, 1], [0, -165])}deg` }],
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.8], [1, 0], 'clamp') }));

  if (done) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }, backdrop]} />
      <View style={styles.center}>
        <Animated.View style={[styles.book, { backgroundColor: theme.passport, borderColor: theme.gold }, cover]}>
          <View style={[styles.spine, { backgroundColor: 'rgba(0, 0, 0, 0.25)' }]} />
          <ThemedText style={[styles.small, { color: theme.gold }]}>WANDERLY</ThemedText>
          <View style={[styles.emblem, { borderColor: theme.gold }]}>
            <AppIcon name="globe" color={theme.gold} size={64} />
          </View>
          <ThemedText style={[styles.title, { color: theme.gold }]}>PASSPORT</ThemedText>
          <ThemedText style={[styles.small, { color: theme.gold }]}>TRAVEL · EXPLORE · REMEMBER</ThemedText>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  book: {
    width: '72%', maxWidth: 320, aspectRatio: 0.7, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    gap: Spacing.four, transformOrigin: 'left center', boxShadow: '0 18px 40px rgba(0, 0, 0, 0.5)', overflow: 'hidden',
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 14 },
  emblem: { width: 120, height: 120, borderRadius: 60, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: 6 },
  small: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 3 },
});
