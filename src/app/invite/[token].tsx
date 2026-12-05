import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TripCover } from '@/components/trips/trip-cover';
import { ActionButton } from '@/components/ui/action-button';
import { DataStatus } from '@/components/ui/data-status';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { errorMessage, memberActions } from '@/data/travel-store';
import { useAuth } from '@/providers/auth-provider';
import { previewInvite } from '@/services/members';
import type { InvitePreview } from '@/types/models';
import { formatDate, formatDateRange } from '@/utils/format';
import { parseInviteToken, rememberInvite } from '@/utils/invites';

/**
 * Opened from an invite link (wanderly://invite/<token>). Shows which trip it is and the role,
 * then joins. Works signed out too: the link is remembered and opened again after signing in.
 */
export default function InviteScreen() {
  const { token: raw } = useLocalSearchParams<{ token: string }>();
  const token = parseInviteToken(raw ?? '');
  const { session } = useAuth();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(session && token));
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    if (!session || !token) return;
    let active = true;
    previewInvite(token)
      .then((result) => {
        if (!active) return;
        // Already in the trip: go straight to it.
        if (result.already_member) router.replace({ pathname: '/trip/[id]', params: { id: result.trip.id } });
        else setPreview(result);
      })
      .catch((cause) => active && setLoadError(errorMessage(cause)))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [session, token]);

  if (!token) {
    return (
      <Screen showBack title="Trip invite">
        <EmptyState icon="link" title="This isn’t an invite link" description="Ask the trip owner to send the link again." />
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen title="You’re invited" eyebrow="Wanderly" description="Log in or create an account to join this trip.">
        <ActionButton label="Log in to join" onPress={() => { rememberInvite(token); router.replace('/sign-in'); }} />
      </Screen>
    );
  }

  if (!preview) {
    return (
      <Screen showBack title="Trip invite">
        {loadError
          ? <EmptyState icon="link" title="This invite doesn’t work anymore" description="It may have expired, been used up or revoked. Ask for a new link." />
          : <DataStatus isLoading={isLoading} error={null} onRetry={() => router.replace({ pathname: '/invite/[token]', params: { token } })} />}
        {loadError ? <ActionButton secondary label="Go to my trips" onPress={() => router.replace('/trips')} /> : null}
      </Screen>
    );
  }

  async function join() {
    if (!token || joining) return;
    setJoining(true);
    setJoinError(null);
    try {
      const trip = await memberActions.accept(token);
      router.replace({ pathname: '/trip/[id]', params: { id: trip.id } });
    } catch (cause) {
      setJoinError(errorMessage(cause));
      setJoining(false);
    }
  }

  const { trip, role, expires_at } = preview;
  return (
    <Screen showBack eyebrow="You’re invited" title={trip.title}
      description={role === 'editor' ? 'Join to plan this trip together and keep your own diary.' : 'Join to follow the plan and spending, and keep your own diary.'}>
      <TripCover id={trip.id} destination={trip.destination} height={150} label={formatDateRange(trip.start_date, trip.end_date)} />
      <View style={styles.info}>
        <ThemedText themeColor="textSecondary">
          You’ll join as <ThemedText style={styles.bold}>{role === 'editor' ? 'an editor' : 'a viewer'}</ThemedText>. The invite is valid until {formatDate(expires_at.slice(0, 10))}.
        </ThemedText>
      </View>
      {joinError ? <ThemedText accessibilityRole="alert" themeColor="danger">{joinError}</ThemedText> : null}
      <ActionButton label={joining ? 'Joining…' : 'Join trip'} loading={joining} onPress={() => void join()} />
      <ActionButton secondary label="Not now" disabled={joining} onPress={() => router.replace('/trips')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { gap: Spacing.two },
  bold: { fontWeight: '700' },
});
