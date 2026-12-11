import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SPRING = { damping: 20, stiffness: 260, mass: 0.7 };

/** Equal-width segments with a highlight that slides to the chosen one. */
export function SegmentedControl<T extends string>({ segments, value, onChange }: {
  segments: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, segments.findIndex((segment) => segment.value === value));
  const segmentWidth = width / Math.max(1, segments.length);
  const indicator = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: reduceMotion ? index * segmentWidth : withSpring(index * segmentWidth, SPRING) }],
  }));
  return (
    <View accessibilityRole="tablist" style={[styles.track, { backgroundColor: theme.accent }]}>
      <View style={styles.inner} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? <Animated.View pointerEvents="none" style={[styles.indicator, { backgroundColor: theme.backgroundElement }, indicator]} /> : null}
        {segments.map((segment) => {
          const selected = segment.value === value;
          return (
            <Pressable
              key={segment.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(segment.value)}
              style={[styles.segment, selected && width === 0 && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold" themeColor={selected ? 'primary' : 'textSecondary'} numberOfLines={1}>{segment.label}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: Radius.pill, padding: Spacing.one },
  inner: { flexDirection: 'row' },
  indicator: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: Radius.pill, boxShadow: '0 1px 3px rgba(45, 25, 61, 0.15)' },
  segment: { flex: 1, minHeight: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.one },
});
