import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { ChipGroup } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { FormSheet } from '@/components/ui/form-sheet';
import { useDirty } from '@/hooks/use-dirty';
import { IconButton } from '@/components/ui/icon-button';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { pickPhotos, removeTripPhoto, uploadTripPhoto, type PickedPhoto } from '@/lib/trip-photos';
import { useAuth } from '@/providers/auth-provider';
import { addCapsuleNote, createCapsule } from '@/services/capsules';
import { addDays, addMonths, formatDate, todayISO } from '@/utils/format';
import { goBack } from '@/utils/navigation';

/** Starts a capsule, or (with capsuleId) adds your message to one. */
export default function CapsuleFormScreen() {
  const theme = useTheme();
  const { tripId, capsuleId } = useLocalSearchParams<{ tripId: string; capsuleId?: string }>();
  const userId = useAuth().session?.user.id ?? '';
  const { trips } = useTravelData();
  const trip = trips.find((t) => t.id === tripId);
  const today = todayISO();
  const anniversary = trip ? addMonths(trip.end_date, 12) : null;
  const choices = [
    { value: addMonths(today, 6), label: 'In 6 months' },
    { value: addMonths(today, 12), label: 'In a year' },
    ...(anniversary && anniversary > today ? [{ value: anniversary, label: 'Trip anniversary' }] : []),
    { value: addMonths(today, 60), label: 'In 5 years' },
  ];

  const [title, setTitle] = useState('');
  const [opensOn, setOpensOn] = useState(addMonths(today, 12));
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = useDirty({ title, opensOn, message, photo: Boolean(photo) });

  async function choosePhoto() {
    try {
      const [picked] = await pickPhotos();
      if (picked) setPhoto(picked);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The photo could not be added.');
    }
  }

  async function seal() {
    if (saving) return;
    if (!message.trim() && !photo) {
      setError('Write a message or add a photo.');
      return;
    }
    setSaving(true);
    setError(null);
    let path: string | null = null;
    try {
      path = photo ? await uploadTripPhoto(tripId, userId, photo) : null;
      const note = { message: message.trim(), photo_path: path };
      if (capsuleId) await addCapsuleNote(tripId, capsuleId, note);
      else await createCapsule(tripId, { title: title.trim() || 'To our future selves', opens_on: opensOn, ...note });
      goBack({ pathname: '/capsules', params: { tripId } });
    } catch (cause) {
      if (path) void removeTripPhoto(path).catch(() => undefined); // don't leave an unused file behind
      setError(errorMessage(cause));
      setSaving(false);
    }
  }

  return (
    <FormSheet title={capsuleId ? 'Add my message' : 'New time capsule'} saveLabel="Seal" onSave={seal} saving={saving} error={error} dirty={dirty}>
      <TextField
        label="Your message"
        value={message}
        onChangeText={setMessage}
        placeholder="What made you laugh today? What do you hope is different by then?"
        multiline
        maxLength={2000}
      />
      {photo ? (
        <View>
          <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" accessibilityLabel="Chosen photo" />
          <View style={styles.remove}><IconButton icon="close" label="Remove photo" variant="primary" size={36} onPress={() => setPhoto(null)} /></View>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => void choosePhoto()} style={({ pressed }) => [styles.add, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
          <AppIcon name="photo" color={theme.primary} size={24} />
          <ThemedText type="smallBold" themeColor="primary">Add a photo</ThemedText>
        </Pressable>
      )}
      {capsuleId ? null : (
        <>
          <TextField label="Name" value={title} onChangeText={setTitle} placeholder="To our future selves" maxLength={100} hint="Optional. Everyone in the trip sees the name." />
          <View style={styles.group}>
            <ThemedText type="smallBold">When can it be opened?</ThemedText>
            <ChipGroup label="When can it be opened?" options={choices} value={opensOn} onChange={setOpensOn} />
            <DateField label="Or pick a day" value={opensOn} onChange={setOpensOn} minimumDate={addDays(today, 1)} maximumDate={addDays(today, 3650)} />
          </View>
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        {capsuleId
          ? 'Once sealed, you can’t read or change your message until the capsule opens. You can take it out again.'
          : `Once sealed, nobody can read it until ${formatDate(opensOn)}, not even you. Others in the trip can add their own messages.`}
      </ThemedText>
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: Radius.card },
  remove: { position: 'absolute', top: Spacing.two, right: Spacing.two },
  add: { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius.card, padding: Spacing.four, alignItems: 'center', gap: Spacing.two },
});
