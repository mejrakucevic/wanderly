import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { MaxContentWidth, Spacing, TabBarHeight } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Tab icons by route name (the route files in src/app/(tabs)). */
const ICONS: Record<string, AppIconName> = { index: 'tab-home', explore: 'tab-explore', trips: 'tab-trips', passport: 'tab-profile' };

/**
 * A plain bar along the bottom edge: an icon with its name for each tab, the open one in the app's
 * color. It lies over the screen (the globe reaches under it); screens leave `TabBarHeight` plus the
 * bottom safe area free.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const count = state.routes.length;
  return (
    <View style={[styles.bar, { backgroundColor: theme.bar, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, Spacing.two) }]}>
      <View role="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const label = descriptors[route.key].options.title ?? route.name;
          const color = focused ? theme.primary : theme.textSecondary;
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
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
              <AppIcon name={ICONS[route.name] ?? 'tab-home'} color={color} size={24} />
              <ThemedText numberOfLines={1} style={[styles.label, { color }, focused && styles.focused]}>{label}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', height: TabBarHeight },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 12, lineHeight: 15, fontWeight: '500' },
  focused: { fontWeight: '700' },
});
