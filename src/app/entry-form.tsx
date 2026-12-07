import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { ChipGroup } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { FormSheet } from '@/components/ui/form-sheet';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { entryActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import type { DiaryVisibility } from '@/types/models';
import { parseISODate, todayISO } from '@/utils/format';
import { goBack } from '@/utils/navigation';

const VISIBILITY_OPTIONS = [
  { value: 'private', label: 'Only me' },
  { value: 'trip', label: 'Trip members' },
] as const;

export default function EntryFormScreen() {
  const theme = useTheme();
  const { id, tripId } = useLocalSearchParams<{ id?: string; tripId?: string }>();
  const { trips, entries } = useTravelData();
  const existing = entries.find((e) => e.id === id);
  const isEdit = Boolean(existing);
  const tripOptions = [...trips].sort((a, b) => b.start_date.localeCompare(a.start_date)).map((t) => ({ value: t.id, label: t.title }));

  const [selectedTrip, setSelectedTrip] = useState(existing?.trip_id ?? tripId ?? tripOptions[0]?.value ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [content, setContent] = useState(existing?.content ?? '');
  const [date, setDate] = useState(existing?.entry_date ?? todayISO());
  const [visibility, setVisibility] = useState<DiaryVisibility>(existing?.visibility === 'trip' ? 'trip' : 'private');
  const chosenTrip = trips.find((t) => t.id === selectedTrip);
  const [errors, setErrors] = useState<{ title?: string; date?: string; trip?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function save() {
    if (saving) return;
    const next: typeof errors = {};
    if (!trips.some((t) => t.id === selectedTrip)) next.trip = 'Choose the trip this memory belongs to.';
    if (!title.trim()) next.title = 'Give this entry a title.';
    if (!parseISODate(date)) next.date = 'Choose a date.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const input = { trip_id: selectedTrip, title: title.trim(), content: content.trim(), entry_date: date, visibility };
    setSaving(true);
    setSaveError(null);
    try {
      if (existing) {
        await entryActions.update(existing.id, input);
        goBack({ pathname: '/entry/[id]', params: { id: existing.id } });
      } else {
        const entry = await entryActions.create(input);
        goBack({ pathname: '/trips', params: { view: 'diary' } });
        router.push({ pathname: '/entry/[id]', params: { id: entry.id } });
      }
    } catch (cause) {
      setSaveError(errorMessage(cause));
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert('Delete this entry?', 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setSaving(true);
          try {
            await entryActions.remove(existing.id);
            router.dismissTo({ pathname: '/trips', params: { view: 'diary' } }); // the entry is gone, so return to the diary
          } catch (cause) {
            setSaveError(errorMessage(cause));
            setSaving(false);
          }
        },
      },
    ]);
  }

  return (
    <FormSheet title={isEdit ? 'Edit entry' : 'New entry'} onSave={save} saving={saving} error={saveError}>
      <View style={styles.group}>
        <ThemedText type="smallBold">Trip</ThemedText>
        {tripOptions.length > 0
          ? <ChipGroup label="Trip" options={tripOptions} value={selectedTrip} onChange={setSelectedTrip} />
          : <ThemedText themeColor="textSecondary">Create a trip first. Every diary entry belongs to a trip.</ThemedText>}
        {errors.trip ? <ThemedText type="small" themeColor="danger">{errors.trip}</ThemedText> : null}
      </View>
      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="The best sunset so far" error={errors.title} maxLength={150} />
      <DateField label="Date" value={date} onChange={setDate} error={errors.date} />
      <TextField label="Your story" value={content} onChangeText={setContent} placeholder="What happened today? What do you want to remember?" multiline maxLength={50000} />
      <View style={styles.group}>
        <ThemedText type="smallBold">Who can read it</ThemedText>
        <ChipGroup label="Who can read it" options={VISIBILITY_OPTIONS} value={visibility} onChange={setVisibility} />
        <ThemedText type="small" themeColor="textSecondary">
          {visibility === 'trip'
            ? (chosenTrip && chosenTrip.role === 'owner' ? 'Everyone you invite to this trip can read it.' : 'Everyone in this trip can read it.')
            : 'Only you can read this entry.'}
        </ThemedText>
      </View>
      <View style={[styles.photos, { borderColor: theme.border }]}>
        <AppIcon name="photo" color={theme.textSecondary} size={28} />
        <ThemedText type="small" themeColor="textSecondary">Adding photos is coming soon.</ThemedText>
      </View>
      {isEdit ? <ActionButton secondary label="Delete entry" onPress={confirmDelete} disabled={saving} /> : null}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  photos: { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius.card, padding: Spacing.four, alignItems: 'center', gap: Spacing.two },
});
