import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import Animated from 'react-native-reanimated';

import { Radius, Spacing } from '@/constants/theme';
import { usePressScale } from '@/hooks/use-press-scale';
import { useTheme } from '@/hooks/use-theme';

type Props = PropsWithChildren<{
  onPress?: () => void;
  /** Screen-reader summary for tappable cards. */
  accessibilityLabel?: string;
  /**
   * A boxed surface, for the few things that should stand out (a trip with its cover, a highlight).
   * Without it a card is a flat section: no box, just a thin line above it.
   */
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

/** A Wanderly section: flat by default, boxed when `raised`, and tappable when `onPress` is set. */
export function Card({ onPress, accessibilityLabel, raised = false, style, children }: Props) {
  const theme = useTheme();
  const press = usePressScale(raised ? 0.985 : 1);
  const surface = raised
    ? [styles.raised, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, style]
    // Flat sections line up with the screen's text, so a card's own side padding is dropped.
    : [styles.flat, { borderTopColor: theme.border }, style, styles.noSides];
  if (!onPress) return <View style={surface}>{children}</View>;
  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [surface, pressed && { opacity: raised ? 0.9 : 0.6 }]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  raised: { borderWidth: 1, borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two, overflow: 'hidden' },
  flat: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.three, gap: Spacing.two },
  noSides: { paddingHorizontal: 0, paddingLeft: 0, paddingRight: 0 },
});
