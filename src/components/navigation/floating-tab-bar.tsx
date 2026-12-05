import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Tab icons by route name (the route files in src/app/(tabs)). */
const ICONS: Record<string, AppIconName> = { index: 'map', passport: 'passport', trips: 'trips', diary: 'diary', friends: 'people' };

/**
 * A rounded bar floating over the bottom of the screen; the selected tab sits on a lighter pill.
 * Screens underneath leave `FloatingTabBarSpace` free at the bottom so nothing is hidden.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
      <View role="tablist" style={[styles.bar, { backgroundColor: theme.bar, borderColor: theme.border }]}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const color = focused ? theme.primary : theme.text;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              role="tab"
              accessibilityRole="tab"
              accessibilityLabel={`${label}, tab, ${index + 1} of ${state.routes.length}`}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.item, focused && { backgroundColor: theme.backgroundSelected }, pressed && { opacity: 0.7 }]}>
              <AppIcon name={ICONS[route.name] ?? 'map'} color={color} size={24} />
              <ThemedText numberOfLines={1} style={[styles.label, { color }]}>{label}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: Spacing.three },
  bar: {
    flexDirection: 'row', width: '100%', maxWidth: 560, borderRadius: Radius.pill, borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.one + 2, gap: Spacing.one, boxShadow: '0 6px 24px rgba(0, 0, 0, 0.45)',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 58, borderRadius: Radius.pill, paddingHorizontal: Spacing.one },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
});
