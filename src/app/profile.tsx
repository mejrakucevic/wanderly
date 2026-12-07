import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Screen } from '@/components/ui/screen';
import { UserAvatar } from '@/components/ui/user-avatar';
import { profileActions, useProfile } from '@/data/profile-store';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ActionButton } from '@/components/ui/action-button';
import { errorMessage, useTravelData } from '@/data/travel-store';
import { tripPhase } from '@/utils/format';
import { useAuth } from '@/providers/auth-provider';
import { signOut } from '@/services/auth';

export default function ProfileScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const { countries, trips, isLoading } = useTravelData();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useProfile();
  const [photoBusy, setPhotoBusy] = useState(false);

  async function changePhoto() {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset?.base64) return;
    setPhotoBusy(true);
    setError(null);
    try {
      await profileActions.setPhoto(asset.base64, asset.mimeType);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPhotoBusy(false);
    }
  }

  function photoOptions() {
    if (!profile?.avatar_path) return void changePhoto();
    Alert.alert('Profile photo', undefined, [
      { text: 'Choose a new photo', onPress: () => void changePhoto() },
      {
        text: 'Remove photo', style: 'destructive', onPress: async () => {
          setPhotoBusy(true);
          try { await profileActions.removePhoto(); } catch (cause) { setError(errorMessage(cause)); } finally { setPhotoBusy(false); }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  }
  return (
    <Screen showBack eyebrow="Your travel story" title="Profile" description="See how far your curiosity takes you.">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={profile?.avatar_path ? 'Change or remove your profile photo' : 'Add a profile photo'}
        accessibilityState={{ busy: photoBusy }}
        disabled={photoBusy}
        onPress={photoOptions}
        style={({ pressed }) => [styles.photo, pressed && { opacity: 0.8 }]}>
        <UserAvatar size={120} />
        <ThemedText type="smallBold" themeColor="primary">{photoBusy ? 'Saving…' : profile?.avatar_path ? 'Change photo' : 'Add a photo'}</ThemedText>
      </Pressable>
      <View style={[styles.account, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="smallBold" themeColor="primary">Your account</ThemedText>
        <ThemedText selectable>{session?.user.email}</ThemedText>
        {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}
        <ActionButton secondary label={isSigningOut ? 'Signing out…' : 'Sign out'} loading={isSigningOut} onPress={() => void handleSignOut()} />
      </View>
      <View style={styles.stats}>
        {[
          { label: 'Countries visited', value: countries.filter((c) => c.status === 'visited').length },
          { label: 'Countries on my wishlist', value: countries.filter((c) => c.status === 'wishlist').length },
          { label: 'Trips completed', value: trips.filter((t) => tripPhase(t) === 'past').length },
        ].map(({ label, value }) => (
          <View key={label} style={[styles.stat, { backgroundColor: theme.accent }]}>
            <ThemedText style={styles.value} themeColor="primary">{isLoading ? '—' : value}</ThemedText>
            <ThemedText type="small" style={styles.label}>{label}</ThemedText>
          </View>
        ))}
      </View>
      <ActionButton secondary label="My countries" onPress={() => router.push('/countries')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center', gap: Spacing.two },
  account: { borderWidth: 1, borderRadius: Radius.card, padding: Spacing.four, gap: Spacing.three },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  stat: { flex: 1, minWidth: 130, borderRadius: Radius.card, padding: Spacing.four, gap: Spacing.two },
  value: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  label: { flexShrink: 1 },
});
