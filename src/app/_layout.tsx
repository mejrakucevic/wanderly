import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AlertHost } from '@/components/ui/alert-host';
import { useTheme } from '@/hooks/use-theme';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { takePendingInvite } from '@/utils/invites';

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const theme = useTheme();

  // An invite link opened while signed out continues right after signing in.
  useEffect(() => {
    if (!session) return;
    const token = takePendingInvite();
    if (token) router.push({ pathname: '/invite/[token]', params: { token } });
  }, [session]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator accessibilityLabel="Restoring your session" color={theme.primary} size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={Boolean(session)}>
        <Stack.Screen name="(tabs)" />
        {/* Detail screens sit above the tabs so "back" always returns to where the user came from. */}
        <Stack.Screen name="trip/[id]" />
        <Stack.Screen name="entry/[id]" />
        <Stack.Screen name="countries" />
        <Stack.Screen name="trip-ai" />
        <Stack.Screen name="capsules" />
        <Stack.Screen name="updates" />
        <Stack.Screen name="story/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen name="profile" />
        <Stack.Screen name="friends" />
        <Stack.Screen name="person/[id]" />
        <Stack.Screen name="explore/country/[code]" />
        <Stack.Screen name="explore/place/[title]" />
        {/* Create/edit forms open as modals (swipe down to dismiss on iOS). */}
        <Stack.Screen name="trip-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="entry-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="expense-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="country-picker" options={{ presentation: 'modal' }} />
        <Stack.Screen name="activity-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="capsule-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="join-trip" options={{ presentation: 'modal' }} />
        <Stack.Screen name="search" options={{ presentation: 'modal' }} />
        <Stack.Screen name="city-search" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      {/* Invite links open signed in or out; the screen asks to log in first when needed. */}
      <Stack.Screen name="invite/[token]" />
      {/* Public share links work for anyone, signed in or not. */}
      <Stack.Screen name="share/[token]" />
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // Wanderly always uses its dark look.
  const colors = useTheme();
  const baseTheme = DarkTheme;

  return (
    // Needed by the globe's drag, pinch and tap.
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
    <AuthProvider>
      <ThemeProvider value={{ ...baseTheme, colors: {
        ...baseTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.backgroundElement,
        text: colors.text,
        border: colors.border,
      } }}>
        <StatusBar style="light" />
        <RootNavigator />
        <AlertHost />
      </ThemeProvider>
    </AuthProvider>
    </GestureHandlerRootView>
  );
}
