import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { FeedView } from '@/components/social/feed-view';
import { PersonAvatar } from '@/components/social/person-avatar';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { getPerson } from '@/services/social';

/** A traveler's public profile: photo, name, @username, how many posts, bio and their posts. */
export default function PersonScreen() {
  const theme = useTheme();
  const id = useLocalSearchParams<{ id: string }>().id ?? '';
  const { data, error, isLoading, retry } = useRequest(id ? `person-${id}` : null, () => getPerson(id));

  if (!data) {
    return (
      <Screen showBack title="Traveler">
        {isLoading ? <ActivityIndicator color={theme.primary} /> : null}
        {error ? (
          <>
            <EmptyState icon="people" title="Not available" description={error} />
            <ActionButton secondary label="Try again" onPress={retry} />
          </>
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen showBack title={data.name}>
      <View style={styles.header}>
        <PersonAvatar name={data.name} url={data.avatar_url} size={96} />
        <View style={styles.flex}>
          {data.username ? <ThemedText themeColor="textSecondary">@{data.username}</ThemedText> : null}
          <ThemedText type="smallBold" themeColor="primary">{data.posts} post{data.posts === 1 ? '' : 's'} in the feed</ThemedText>
        </View>
      </View>
      {data.bio ? <ThemedText style={styles.bio}>{data.bio}</ThemedText> : null}
      <FeedView author={data.id} emptyText="No posts in the feed yet." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  flex: { flex: 1, gap: Spacing.one },
  bio: { fontSize: 16, lineHeight: 24 },
});
