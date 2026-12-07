import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useProfile } from '@/data/profile-store';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';

/** Your profile photo, or the first letter of your name or email on a purple circle. */
export function UserAvatar({ size = 52, ring = true }: { size?: number; ring?: boolean }) {
  const theme = useTheme();
  const { profile, photoUrl } = useProfile();
  const email = useAuth().session?.user.email ?? '';
  const initial = (profile?.full_name || email).charAt(0).toUpperCase() || '?';
  return (
    <View style={[styles.circle, {
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: theme.primary, borderColor: ring ? theme.text : 'transparent', borderWidth: ring ? 2 : 0,
    }]}>
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityIgnoresInvertColors />
      ) : (
        <ThemedText themeColor="onPrimary" style={{ fontSize: size * 0.42, lineHeight: size * 0.55, fontWeight: '700' }}>{initial}</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
