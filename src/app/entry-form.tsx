import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PlaceField } from '@/components/places/place-field';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { ChipGroup } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { FormGone } from '@/components/ui/form-gone';
import { FormSheet } from '@/components/ui/form-sheet';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { entryActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useProfile } from '@/data/profile-store';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { pickPhotos, removeTripPhoto, takePhoto, uploadTripPhoto, type PickedPhoto } from '@/lib/trip-photos';
import { useDirty } from '@/hooks/use-dirty';
import { dateInRange } from '@/utils/validate';
import { useAuth } from '@/providers/auth-provider';
import * as photosApi from '@/services/photos';
import type { DiaryVisibility } from '@/types/models';
import { parseISODate, todayISO } from '@/utils/format';
import { asPlace, middleOf, type Place } from '@/services/places';
import { goBack } from '@/utils/navigation';
import { showAlert } from '@/lib/alert';

/** Who can read an entry. "feed" is a public entry that is also posted to the Wanderly feed. */
type Audience = DiaryVisibility | 'feed';
const AUDIENCES: { value: Audience; label: string; icon: 'lock' | 'people' | 'link' | 'globe'; detail: string }[] = [
  { value: 'feed', label: 'Wanderly feed', icon: 'globe', detail: 'Every Wanderly traveler sees it in Friends → Feed, with your name and profile photo. Your trip and email stay hidden.' },
  { value: 'trip', label: 'My trip', icon: 'people', detail: 'Everyone in this trip can read it.' },
  { value: 'public', label: 'Share links', icon: 'link', detail: 'Everyone in this trip, and people you send a share link that shows the diary.' },
  { value: 'private', label: 'Only me', icon: 'lock', detail: 'Only you can read this entry.' },
];

function EntryForm() {
  const theme = useTheme();
  // post=1 opens the form as a feed post (from Friends → Feed).
  const { id, tripId, post } = useLocalSearchParams<{ id?: string; tripId?: string; post?: string }>();
  const { trips, entries, activities } = useTravelData();
  const existing = entries.find((e) => e.id === id);
  const isEdit = Boolean(existing);
  const tripOptions = [...trips].sort((a, b) => b.start_date.localeCompare(a.start_date)).map((t) => ({ value: t.id, label: t.title }));

  const [selectedTrip, setSelectedTrip] = useState(existing?.trip_id ?? tripId ?? tripOptions[0]?.value ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [content, setContent] = useState(existing?.content ?? '');
  const [date, setDate] = useState(existing?.entry_date ?? todayISO());
  const [audience, setAudience] = useState<Audience>(
    post === '1' || existing?.posted_at ? 'feed'
      : existing?.visibility === 'trip' || existing?.visibility === 'public' ? existing.visibility : 'private');
  const visibility: DiaryVisibility = audience === 'feed' ? 'public' : audience;
  const isPost = audience === 'feed';
  const [errors, setErrors] = useState<{ title?: string; date?: string; trip?: string }>({});
  const [place, setPlace] = useState<Place | null>(asPlace(existing?.place));
  const { profile } = useProfile();
  // Read optional values outside callbacks: the React Compiler turns `x?.id` inside them into `x.id`.
  const existingId = existing?.id ?? null;
  const version = existing?.updated_at;
  const near = middleOf([...activities.filter((a) => a.trip_id === selectedTrip).map((a) => asPlace(a.place)), ...entries.filter((e) => e.trip_id === selectedTrip && e.id !== existingId).map((e) => asPlace(e.place))]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const userId = useAuth().session?.user.id ?? '';
  // Photos: the ones already saved (minus those removed here) and new ones, uploaded on save.
  const saved = useRequest(existingId ? `photos-${existingId}` : null, () => photosApi.listPhotos(existingId ?? ''));
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<PickedPhoto[]>([]);
  const keptPhotos = (saved.data ?? []).filter((p) => !removed.includes(p.id));
  const photoCount = keptPhotos.length + added.length;
  const dirty = useDirty({ selectedTrip, title, content, date, audience, place, removed: removed.length, added: added.length });

  const [photoError, setPhotoError] = useState<string | null>(null);
  async function choosePhotos(fromCamera: boolean) {
    setPhotoError(null);
    try {
      const picked = fromCamera ? [await takePhoto()].filter((photo) => photo !== null) : await pickPhotos({ multiple: true });
      setAdded((list) => [...list, ...picked].slice(0, Math.max(0, 10 - keptPhotos.length)));
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : 'The photo could not be added.');
    }
  }

  /** Removes photos taken out here, then uploads and adds the new ones. */
  async function savePhotos(entryId: string, tripOfEntry: string) {
    for (const id of removed) await photosApi.deletePhoto(entryId, id);
    for (const photo of added) {
      const path = await uploadTripPhoto(tripOfEntry, userId, photo);
      try {
        await photosApi.addPhoto(entryId, path);
      } catch (cause) {
        // The file is uploaded but not part of the entry: remove it rather than leave it behind.
        await removeTripPhoto(path).catch(() => {});
        throw cause;
      }
    }
  }

  async function save() {
    if (saving) return;
    const next: typeof errors = {};
    if (!trips.some((t) => t.id === selectedTrip)) next.trip = 'Choose the trip this memory belongs to.';
    if (!title.trim()) next.title = 'Give this entry a title.';
    if (!parseISODate(date)) next.date = 'Choose a date.';
    else if (!dateInRange(date)) next.date = 'Check the year: use a date between 1900 and 2100.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    // Only public entries can be in the feed; anything else takes the entry off it.
    const input = { trip_id: selectedTrip, title: title.trim(), content: content.trim(), entry_date: date, visibility, place, in_feed: isPost };
    setSaving(true);
    setSaveError(null);
    try {
      if (existing) {
        const updated = await entryActions.update(existing.id, input, version);
        await savePhotos(existing.id, updated.trip_id);
        goBack({ pathname: '/entry/[id]', params: { id: existing.id } });
      } else {
        const entry = await entryActions.create(input);
        // The entry is saved now: a photo problem must not leave the form open (saving again would
        // make a second entry), so it is reported and the photos can be added from the entry.
        try {
          await savePhotos(entry.id, entry.trip_id);
        } catch (cause) {
          showAlert('Entry saved, photos not added', `${errorMessage(cause)} Open the entry and tap edit to try the photos again.`);
        }
        // A post written from the feed goes back to the feed, which shows it at the top.
        if (post === '1') { goBack({ pathname: '/friends' }); return; }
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
    showAlert('Delete this entry?', 'This can’t be undone.', [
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
    <FormSheet title={isEdit ? 'Edit entry' : post === '1' ? 'New post' : 'New entry'} saveLabel={isPost && !existing?.posted_at ? 'Post' : 'Save'} onSave={save} saving={saving} error={saveError} dirty={dirty}>
      <View style={styles.group}>
        <ThemedText type="smallBold">Trip</ThemedText>
        {tripOptions.length > 0
          ? <ChipGroup label="Trip" options={tripOptions} value={selectedTrip} onChange={setSelectedTrip} />
          : <ThemedText themeColor="textSecondary">Create a trip first. Every diary entry belongs to a trip.</ThemedText>}
        {errors.trip ? <ThemedText type="small" themeColor="danger">{errors.trip}</ThemedText> : null}
      </View>
      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="The best sunset so far" error={errors.title} maxLength={150} />
      <DateField label="Date" value={date} onChange={setDate} error={errors.date} />
      <PlaceField value={place} onChange={setPlace} near={near} />
      <TextField label="Your story" value={content} onChangeText={setContent} placeholder="What happened today? What do you want to remember?" multiline maxLength={50000} />
      <View style={styles.group}>
        <ThemedText type="smallBold">Who can see it</ThemedText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Who can see it" style={styles.audiences}>
          {AUDIENCES.map((option) => {
            const selected = option.value === audience;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected, checked: selected }}
                accessibilityLabel={`${option.label}. ${option.detail}`}
                onPress={() => setAudience(option.value)}
                style={({ pressed }) => [styles.audience, {
                  borderColor: selected ? theme.primary : theme.border,
                  backgroundColor: selected ? theme.accent : 'transparent',
                }, pressed && { opacity: 0.8 }]}>
                <AppIcon name={option.icon} color={selected ? theme.primary : theme.textSecondary} size={20} />
                <View style={styles.flexFill}>
                  <ThemedText type="smallBold" themeColor={selected ? 'primary' : 'text'}>{option.label}</ThemedText>
                  {selected ? <ThemedText type="small" themeColor="textSecondary">{option.detail}</ThemedText> : null}
                </View>
                {selected ? <AppIcon name="check" color={theme.primary} size={18} /> : null}
              </Pressable>
            );
          })}
        </View>
        {isPost && !profile?.full_name && !profile?.username ? (
          <ThemedText type="small" themeColor="primary">Add a name on your Profile, or your post shows as “Wanderly traveler”.</ThemedText>
        ) : null}
        {existing?.posted_at && !isPost ? (
          <ThemedText type="small" themeColor="textSecondary">Saving takes this entry off the Wanderly feed.</ThemedText>
        ) : null}
      </View>
      <View style={styles.group}>
        <ThemedText type="smallBold">Photos {photoCount ? `· ${photoCount} of 10` : ''}</ThemedText>
        {photoCount > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
            {keptPhotos.map((photo) => (
              <Thumb key={photo.id} uri={photo.url} onRemove={() => setRemoved((ids) => [...ids, photo.id])} />
            ))}
            {added.map((photo, index) => (
              <Thumb key={`${photo.uri}-${index}`} uri={photo.uri} onRemove={() => setAdded((list) => list.filter((_, i) => i !== index))} />
            ))}
          </ScrollView>
        ) : null}
        {photoError ? <ThemedText accessibilityRole="alert" themeColor="danger">{photoError}</ThemedText> : null}
        {photoCount < 10 ? (
          <View style={styles.photoChoices}>
            {/* The camera only on phones; a computer chooses files. */}
            {Platform.OS !== 'web' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void choosePhotos(true)}
                style={({ pressed }) => [styles.photos, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
                <AppIcon name="camera" color={theme.primary} size={28} />
                <ThemedText type="smallBold" themeColor="primary">Take a photo</ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => void choosePhotos(false)}
              style={({ pressed }) => [styles.photos, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
              <AppIcon name="photo" color={theme.primary} size={28} />
              <ThemedText type="smallBold" themeColor="primary">{photoCount ? 'Choose more' : 'Choose photos'}</ThemedText>
            </Pressable>
          </View>
        ) : null}
      </View>
      {isEdit ? <ActionButton secondary label="Delete entry" onPress={confirmDelete} disabled={saving} /> : null}
    </FormSheet>
  );
}

/** A photo in the form with a button to take it out. */
function Thumb({ uri, onRemove }: { uri: string | null; onRemove: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={onRemove} hitSlop={8} style={[styles.remove, { backgroundColor: theme.bar }]}>
        <AppIcon name="close" color={theme.text} size={14} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  audiences: { gap: Spacing.two },
  audience: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderWidth: 1, borderRadius: Radius.small, padding: Spacing.three, minHeight: 52 },
  flexFill: { flex: 1, gap: Spacing.one },
  strip: { gap: Spacing.two },
  thumb: { width: 96, height: 96, borderRadius: Radius.small, overflow: 'hidden' },
  remove: { position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  group: { gap: Spacing.two },
  photoChoices: { flexDirection: 'row', gap: Spacing.two },
  photos: { flex: 1, borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius.card, padding: Spacing.three, alignItems: 'center', gap: Spacing.two },
});

/** Editing waits until the diary entry is loaded, and says so when it is gone. */
export default function EntryFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { entries, isLoading } = useTravelData();
  if (id && !entries.some((item) => item.id === id)) return <FormGone title="Edit entry" what="diary entry" loading={isLoading} />;
  return <EntryForm />;
}
