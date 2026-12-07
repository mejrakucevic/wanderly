import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Tab icons by route name (the route files in src/app/(tabs)). */
const ICONS: Record<string, AppIconName> = { index: 'map', passport: 'passport', explore: 'compass', trips: 'trips', diary: 'diary', friends: 'people' };
const PADDING = Spacing.one + 2;
const GAP = Spacing.one;
const SPRING = { damping: 18, stiffness: 180, mass: 0.8 };

/**
 * A rounded bar floating over the bottom of the screen. The lighter pill slides to the selected
 * tab and its icon pops slightly. Screens leave `FloatingTabBarSpace` free at the bottom.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const itemWidth = width > 0 ? (width - PADDING * 2 - GAP * (count - 1)) / count : 0;
  const offset = useSharedValue(0);

  useEffect(() => {
    const target = state.index * (itemWidth + GAP);
    offset.value = reduceMotion ? target : withSpring(target, SPRING);
  }, [state.index, itemWidth, reduceMotion, offset]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
      <View
        role="tablist"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[styles.bar, { backgroundColor: theme.bar, borderColor: theme.border }]}>
        {itemWidth > 0 ? (
          <Animated.View pointerEvents="none" style={[styles.pill, { width: itemWidth, backgroundColor: theme.backgroundSelected }, pill]} />
        ) : null}
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              role="tab"
              accessibilityRole="tab"
              accessibilityLabel={`${label}, tab, ${index + 1} of ${count}`}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
              <TabIcon name={ICONS[route.name] ?? 'map'} focused={focused} />
              <ThemedText numberOfLines={1} style={[styles.label, { color: focused ? theme.primary : theme.text }]}>{label}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TabIcon({ name, focused }: { name: AppIconName; focused: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    scale.value = withSpring(focused ? 1.15 : 1, SPRING);
  }, [focused, reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <AppIcon name={name} color={focused ? theme.primary : theme.text} size={24} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: Spacing.three },
  bar: {
    flexDirection: 'row', width: '100%', maxWidth: 560, borderRadius: Radius.pill, borderWidth: StyleSheet.hairlineWidth,
    padding: PADDING, gap: GAP, boxShadow: '0 6px 24px rgba(0, 0, 0, 0.45)',
  },
  pill: { position: 'absolute', top: PADDING, bottom: PADDING, left: PADDING, borderRadius: Radius.pill },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 58, borderRadius: Radius.pill, paddingHorizontal: Spacing.one },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
});
