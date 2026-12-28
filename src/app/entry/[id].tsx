import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TripCard } from '@/components/trips/trip-card';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { DataStatus } from '@/components/ui/data-status';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { Radius, Spacing } from '@/constants/theme';
import { entryActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { listPhotos } from '@/services/photos';
import { useAuth } from '@/providers/auth-provider';
import { formatDate } from '@/utils/format';
import { showAlert } from '@/lib/alert';

export default function EntryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { entries, trips, isLoading, error, reload } = useTravelData();
  const entry = entries.find((e) => e.id === id);
  const entryTripId = entry?.trip_id; // outside the callback (React Compiler and `?.`)
  const trip = trips.find((t) => t.id === entryTripId);
  const isMine = entry?.user_id === useAuth().session?.user.id;
  const [posting, setPosting] = useState(false);

  if (!entry && (isLoading || error)) {
    return (
      <Screen showBack title="Diary entry">
        <DataStatus isLoading={isLoading} error={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!entry) {
    return (
      <Screen showBack title="Entry not found">
        <EmptyState icon="diary" title="This entry isn’t here anymore" description="It may have been deleted." />
      </Screen>
    );
  }

  return (
    <Screen
      showBack
      eyebrow={formatDate(entry.entry_date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      title={entry.title}
      action={isMine ? <IconButton icon="edit" label="Edit entry" onPress={() => router.push({ pathname: '/entry-form', params: { id: entry.id } })} /> : undefined}>
      {!isMine ? <ThemedText type="small" themeColor="primary">Shared with the trip by another traveller</ThemedText> : null}
      {isMine && entry.visibility === 'trip' ? <ThemedText type="small" themeColor="textSecondary">Everyone in the trip can read this entry.</ThemedText> : null}
      {isMine && entry.visibility === 'public' ? <ThemedText type="small" themeColor="textSecondary">Public: the trip and your share links that show the diary can read this entry.</ThemedText> : null}
      {entry.posted_at ? <ThemedText type="smallBold" themeColor="primary">🌍 In the Wanderly feed</ThemedText> : null}
      {isMine && !entry.posted_at ? (
        <ActionButton
          secondary
          label="Post to the Wanderly feed"
          loading={posting}
          onPress={() => showAlert(
            'Post to the Wanderly feed?',
            'Every Wanderly traveler can read this entry and see its photos, with your name and profile photo. Your trip and email stay hidden. You can take it off the feed any time by editing the entry.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Post', onPress: async () => {
                  setPosting(true);
                  try {
                    await entryActions.update(entry.id, { visibility: 'public', in_feed: true });
                  } catch (cause) {
                    showAlert('Post', errorMessage(cause));
                  } finally {
                    setPosting(false);
                  }
                },
              },
            ],
          )}
        />
      ) : null}
      <EntryPhotos entryId={entry.id} version={entry.updated_at} canAdd={isMine} />
      {entry.content
        ? <ThemedText selectable style={styles.body}>{entry.content}</ThemedText>
        : <ThemedText themeColor="textSecondary">{isMine ? 'No story written yet. Tap edit to add one.' : 'No story written yet.'}</ThemedText>}
      {trip ? (
        <View style={styles.trip}>
          <ThemedText type="smallBold" themeColor="textSecondary">From the trip</ThemedText>
          <TripCard trip={trip} compact />
        </View>
      ) : null}
    </Screen>
  );
}

/** The entry's photos, swiped through one at a time. */
function EntryPhotos({ entryId, version, canAdd }: { entryId: string; version: string; canAdd: boolean }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const photos = useRequest(`${entryId}-${version}`, () => listPhotos(entryId));
  const size = Math.min(width - Spacing.four * 2, 760);
  const list = photos.data ?? [];
  if (!list.length) {
    return canAdd && photos.data ? (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/entry-form', params: { id: entryId } })}
        style={({ pressed }) => [styles.photo, { backgroundColor: theme.accent }, pressed && { opacity: 0.8 }]}>
        <AppIcon name="photo" color={theme.primary} size={32} />
        <ThemedText type="smallBold" themeColor="primary">Add photos</ThemedText>
      </Pressable>
    ) : null;
  }
  return (
    <View style={styles.gallery}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: size }}>
        {list.map((photo) => (
          <View key={photo.id} style={{ width: size, height: size * 0.75 }}>
            {photo.url ? <Image source={{ uri: photo.url }} style={[StyleSheet.absoluteFill, styles.image]} contentFit="cover" transition={250} /> : null}
          </View>
        ))}
      </ScrollView>
      {list.length > 1 ? <ThemedText type="small" themeColor="textSecondary">{list.length} photos · swipe to see more</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { gap: Spacing.two },
  image: { borderRadius: Radius.card },
  photo: { height: 180, borderRadius: Radius.card, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  body: { fontSize: 17, lineHeight: 28 },
  trip: { gap: Spacing.two },
});
