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
        <Animated.View style={[styles.book, { backgroundColor: theme.passport }, cover]}>
          <View style={styles.spine} />
          <View style={[styles.frame, { borderColor: theme.gold }]}>
            <ThemedText style={[styles.small, { color: theme.gold }]}>WANDERLY</ThemedText>
            <View style={[styles.crest, { borderColor: theme.gold }]}>
              <View style={[styles.crestInner, { borderColor: theme.gold }]}>
                <AppIcon name="globe" color={theme.gold} size={56} />
              </View>
            </View>
            <ThemedText style={[styles.title, { color: theme.gold }]}>PASSPORT</ThemedText>
            <View style={[styles.chip, { borderColor: theme.gold }]}>
              <View style={[styles.chipLine, { backgroundColor: theme.gold }]} />
            </View>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  book: {
    width: '64%', maxWidth: 280, aspectRatio: 0.7, borderRadius: 16, padding: 14,
    transformOrigin: 'left center', boxShadow: '0 18px 40px rgba(0, 0, 0, 0.55)', overflow: 'hidden',
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 10, backgroundColor: 'rgba(0, 0, 0, 0.28)' },
  frame: { flex: 1, borderWidth: 1.5, borderRadius: 10, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: Spacing.three },
  crest: { width: 108, height: 108, borderRadius: 54, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  crestInner: { width: 90, height: 90, borderRadius: 45, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: 4 },
  small: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 3 },
  // The little biometric-chip symbol printed on real passports.
  chip: { width: 30, height: 20, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  chipLine: { width: 14, height: 1.5 },
});
