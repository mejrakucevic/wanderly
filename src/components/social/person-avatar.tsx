import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

/** Someone's profile photo, or the first letter of their name on violet. */
export function PersonAvatar({ name, url, size = 44 }: { name: string; url: string | null; size?: number }) {
  const theme = useTheme();
  const initial = name.replace(/^@/, '').charAt(0).toUpperCase() || '?';
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.primary }]}>
      {url ? <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : (
        <ThemedText themeColor="onPrimary" style={{ fontSize: size * 0.42, lineHeight: size * 0.55, fontWeight: '700' }}>{initial}</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
