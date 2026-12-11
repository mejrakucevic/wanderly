import { Image } from 'expo-image';
import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { IconButton } from '@/components/ui/icon-button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { goBack } from '@/utils/navigation';
import { imageSource } from '@/lib/image-source';

/** Detail page with a big photo on top (or a purple band without one), a back button and the content below. */
export function HeroScreen({ image, kicker, title, subtitle, children }: PropsWithChildren<{
  image: string | null | undefined;
  kicker?: string;
  title: string;
  subtitle?: string | null;
}>) {
  const theme = useTheme();
  const safe = useSafeAreaInsets();
  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.hero, { backgroundColor: theme.passport, paddingTop: safe.top + 60 }]}>
          {image ? (
            <Animated.View entering={FadeIn.duration(400)} style={StyleSheet.absoluteFill}>
              <Image source={imageSource(image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} accessibilityIgnoresInvertColors />
            </Animated.View>
          ) : null}
          <View style={styles.shade} />
          <Animated.View entering={FadeInDown.duration(350)} style={styles.heroText}>
            {kicker ? <ThemedText style={styles.kicker}>{kicker}</ThemedText> : null}
            <ThemedText accessibilityRole="header" style={styles.title}>{title}</ThemedText>
            {subtitle ? <ThemedText style={styles.subtitle}>{subtitle}</ThemedText> : null}
          </Animated.View>
        </View>
        <Animated.View entering={FadeInDown.delay(120).duration(350)} style={styles.content}>{children}</Animated.View>
      </ScrollView>
      <View style={[styles.back, { top: safe.top + Spacing.two }]}>
        <IconButton icon="back" label="Go back" onPress={() => goBack('/explore')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { paddingBottom: Spacing.six, alignItems: 'center' },
  hero: { width: '100%', minHeight: 320, justifyContent: 'flex-end' },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 11, 31, 0.4)' },
  heroText: { padding: Spacing.four, gap: Spacing.one },
  kicker: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: '#FFFFFF', fontSize: 38, lineHeight: 44, fontWeight: '800' },
  subtitle: { color: '#FFFFFF', fontSize: 16, lineHeight: 22 },
  content: { width: '100%', maxWidth: MaxContentWidth, padding: Spacing.three, gap: Spacing.three },
  back: { position: 'absolute', left: Spacing.three },
});
