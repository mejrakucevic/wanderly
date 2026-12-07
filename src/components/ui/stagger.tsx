import type { PropsWithChildren } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';

/** Slides a list item up into place, a little after the one before it (the first eight only). */
export function Stagger({ index, children }: PropsWithChildren<{ index: number }>) {
  return <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 60).duration(350)}>{children}</Animated.View>;
}
