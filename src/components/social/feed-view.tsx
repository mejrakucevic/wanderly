import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PostCard } from '@/components/social/post-card';
import { PostComposer } from '@/components/social/post-composer';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { EmptyState } from '@/components/ui/empty-state';
import { Stagger } from '@/components/ui/stagger';
import { Spacing } from '@/constants/theme';
import { errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { getFeed, type Post } from '@/services/social';

const PAGE = 20;

/** Posts from Wanderly travelers, newest first, a page at a time. `author` shows one person's posts. */
export function FeedView({ author, reloadKey = 0, emptyText }: { author?: string; reloadKey?: number; emptyText?: string }) {
  const theme = useTheme();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Reload when one of your own entries is posted, changed or taken off the feed.
  const { entries } = useTravelData();
  const mine = entries.filter((e) => e.posted_at).map((e) => `${e.id}:${e.updated_at}`).sort().join(',');

  useEffect(() => {
    let active = true;
    getFeed({ limit: PAGE, author }).then(
      (rows) => { if (active) { setPosts(rows); setMore(rows.length === PAGE); setError(null); } },
      (cause) => { if (active) setError(errorMessage(cause)); },
    );
    return () => { active = false; };
  }, [author, reloadKey, mine]);

  async function older() {
    const last = posts?.at(-1);
    if (!last) return;
    setLoadingMore(true);
    try {
      const rows = await getFeed({ limit: PAGE, author, before: last.posted_at });
      setPosts((all) => [...(all ?? []), ...rows]);
      setMore(rows.length === PAGE);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoadingMore(false);
    }
  }

  // The main feed starts with a place to post; a person's profile only lists their posts.
  const composer = author ? null : <PostComposer />;
  if (!posts) {
    return (
      <View style={styles.list}>
        {composer}
        {error ? <ThemedText themeColor="danger">{error}</ThemedText> : <ActivityIndicator color={theme.primary} style={styles.loading} />}
      </View>
    );
  }
  if (!posts.length) {
    return (
      <View style={styles.list}>
        {composer}
        <EmptyState icon="diary" title="No posts yet" description={emptyText ?? 'Be the first: tap “Post” above. You can also post any diary entry by choosing “Wanderly feed” under “Who can see it”.'} />
      </View>
    );
  }
  return (
    <View style={styles.list}>
      {composer}
      {posts.map((post, index) => <Stagger key={post.id} index={index}><PostCard post={post} showAuthor={!author} /></Stagger>)}
      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      {more ? <ActionButton secondary label="Show older posts" loading={loadingMore} onPress={() => void older()} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three },
  loading: { marginTop: Spacing.four },
});
