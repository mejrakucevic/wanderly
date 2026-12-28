import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { DataStatus } from '@/components/ui/data-status';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { Stagger } from '@/components/ui/stagger';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage, useTravelData } from '@/data/travel-store';
import { useCapsules } from '@/hooks/use-capsules';
import { useTheme } from '@/hooks/use-theme';
import { memberName, useTripMembers } from '@/hooks/use-trip-members';
import { useAuth } from '@/providers/auth-provider';
import { deleteCapsule, removeCapsuleNote, type Capsule } from '@/services/capsules';
import { daysBetween, formatDate, todayISO } from '@/utils/format';
import { showAlert } from '@/lib/alert';

/** A trip's time capsules: sealed ones count down, opened ones can be unsealed and read. */
export default function CapsulesScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { trips } = useTravelData();
  const trip = trips.find((t) => t.id === tripId);
  const myId = useAuth().session?.user.id ?? '';
  const { members } = useTripMembers(tripId);
  const { capsules, error, reload } = useCapsules(tripId);
  const nameOf = (author: { user_id: string; name: string | null }) => (author.user_id === myId
    ? 'You' : author.name ?? memberName(members.find((m) => m.user_id === author.user_id)));
  const start = () => router.push({ pathname: '/capsule-form', params: { tripId } });

  return (
    <Screen
      showBack
      eyebrow={trip?.title}
      title="Time capsules"
      description="Write something now, read it together later. Nobody can peek before the day, not even you.">
      <DataStatus isLoading={!capsules && !error} error={error} onRetry={() => void reload()} />
      {capsules?.length === 0 ? (
        <EmptyState icon="lock" title="Nothing sealed yet" description="What do you want to remember about this trip in a year? Everyone in the trip can add a message." />
      ) : null}
      {capsules ? <ActionButton label="Seal a new capsule" onPress={start} /> : null}
      {(capsules ?? []).map((capsule, index) => (
        <Stagger key={capsule.id} index={index}>
          <CapsuleItem tripId={tripId} capsule={capsule} nameOf={nameOf} onChange={reload} />
        </Stagger>
      ))}
    </Screen>
  );
}

function countdown(opensOn: string) {
  const days = daysBetween(todayISO(), opensOn);
  if (days <= 0) return 'Opens very soon';
  if (days === 1) return 'Opens tomorrow';
  if (days < 60) return `Opens in ${days} days`;
  const months = Math.round(days / 30.4);
  return months < 24 ? `Opens in ${months} months` : `Opens in ${Math.round(days / 365)} years`;
}

function CapsuleItem({ tripId, capsule, nameOf, onChange }: {
  tripId: string;
  capsule: Capsule;
  nameOf: (author: { user_id: string; name: string | null }) => string;
  onChange: () => Promise<void>;
}) {
  const theme = useTheme();
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
      await onChange();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  function menu() {
    const others = capsule.authors.length - (capsule.i_added ? 1 : 0);
    showAlert(capsule.title, undefined, [
      ...(capsule.i_added && !capsule.is_open ? [{ text: 'Take my message out', onPress: () => void run(() => removeCapsuleNote(tripId, capsule.id)) }] : []),
      ...(capsule.can_delete ? [{
        text: 'Delete capsule', style: 'destructive' as const, onPress: () => showAlert(
          'Delete this capsule?',
          others > 0 ? `${others} other message${others === 1 ? '' : 's'} will be lost too. This can’t be undone.` : 'This can’t be undone.',
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void run(() => deleteCapsule(tripId, capsule.id)) }],
        ),
      }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  const names = capsule.authors.map(nameOf);
  const hasMenu = capsule.can_delete || (capsule.i_added && !capsule.is_open);
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Seal open={capsule.is_open} waiting={capsule.is_open && !revealed} />
        <View style={styles.flex}>
          <ThemedText style={styles.title}>{capsule.title}</ThemedText>
          <ThemedText type="small" themeColor={capsule.is_open ? 'gold' : 'primary'}>
            {capsule.is_open ? `Opened ${formatDate(capsule.opens_on)}` : `${countdown(capsule.opens_on)} · ${formatDate(capsule.opens_on)}`}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{names.length ? `From ${names.join(', ')}` : 'Empty'}</ThemedText>
        </View>
        {hasMenu ? <IconButton icon="more" label={`Options for ${capsule.title}`} size={36} onPress={menu} /> : null}
      </View>
      {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}
      {!capsule.is_open && !capsule.i_added
        ? <ActionButton secondary label="Add my message" onPress={() => router.push({ pathname: '/capsule-form', params: { tripId, capsuleId: capsule.id } })} /> : null}
      {capsule.is_open && !revealed && capsule.notes?.length ? <ActionButton label="Break the seal" onPress={() => setRevealed(true)} /> : null}
      {revealed ? (capsule.notes ?? []).map((note, index) => (
        <Animated.View key={note.id} entering={FadeInDown.delay(250 + index * 350).duration(500)} style={[styles.note, { backgroundColor: theme.background, borderColor: theme.gold }]}>
          <ThemedText type="smallBold" themeColor="gold">{nameOf(note)}</ThemedText>
          {note.photo_url ? <Image source={{ uri: note.photo_url }} style={styles.photo} contentFit="cover" transition={300} accessibilityLabel={`Photo from ${nameOf(note)}`} />
            : note.has_photo ? <ThemedText type="small" themeColor="textSecondary">The photo can’t be shown right now.</ThemedText> : null}
          {note.message ? <ThemedText selectable>{note.message}</ThemedText> : null}
          <ThemedText type="small" themeColor="textSecondary">Written {formatDate(note.created_at.slice(0, 10))}</ThemedText>
        </Animated.View>
      )) : null}
    </Card>
  );
}

/** The round seal: a lock, or a glowing star once the capsule can be opened. */
function Seal({ open, waiting }: { open: boolean; waiting: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.set(waiting && !reduceMotion ? withRepeat(withSequence(withTiming(1.1, { duration: 900 }), withTiming(1, { duration: 900 })), -1) : withTiming(1));
  }, [waiting, reduceMotion, scale]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[styles.seal, { backgroundColor: theme.passport, borderColor: open ? theme.gold : theme.border }, pulse]}>
      <Animated.View key={String(open)} entering={ZoomIn.duration(300)}><AppIcon name={open ? 'sparkles' : 'lock'} color={theme.gold} size={24} /></Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  seal: { width: 56, height: 56, borderRadius: Radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  note: { borderLeftWidth: 3, borderRadius: Radius.small, padding: Spacing.three, gap: Spacing.two },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.small },
});
