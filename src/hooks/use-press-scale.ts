import { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

/** A gentle "pressed in" shrink for buttons and cards; nothing moves when Reduce Motion is on. */
export function usePressScale(pressedScale = 0.97) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    onPressIn: () => { if (!reduceMotion) scale.set(withSpring(pressedScale, SPRING)); },
    onPressOut: () => { scale.set(reduceMotion ? 1 : withSpring(1, SPRING)); },
  };
}
