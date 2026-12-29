import type { PropsWithChildren, ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/navigation/top-bar';
import { MaxContentWidth, Spacing, TabBarHeight } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = PropsWithChildren<{
  title?: string;
  /** Shows the search pill in the top bar instead of a title. */
  search?: boolean | 'explore';
  /** Round button on the right of the top bar. */
  action?: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}>;

/** Layout for the tabs: a fixed top bar, then scrolling content that stays clear of the bottom menu. */
export function TabScreen({ title, search, action, onRefresh, refreshing = false, children }: Props) {
  const theme = useTheme();
  const bottom = TabBarHeight + Math.max(useSafeAreaInsets().bottom, Spacing.two) + Spacing.four;
  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: theme.bar }}>
        <TopBar title={title} search={search} action={action} />
      </SafeAreaView>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottom }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} /> : undefined}>
        <Animated.View entering={FadeIn.duration(250)} style={styles.content}>{children}</Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, padding: Spacing.three, alignItems: 'center' },
  content: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four },
});
