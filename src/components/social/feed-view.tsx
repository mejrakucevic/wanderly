import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PostCard } from '@/components/social/post-card';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { EmptyState } from '@/components/ui/empty-state';
import { Stagger } from '@/components/ui/stagger';
import { Spacing } from '@/constants/theme';
import { errorMessage } from '@/data/travel-store';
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

  useEffect(() => {
    let active = true;
    getFeed({ limit: PAGE, author }).then(
      (rows) => { if (active) { setPosts(rows); setMore(rows.length === PAGE); setError(null); } },
      (cause) => { if (active) setError(errorMessage(cause)); },
    );
    return () => { active = false; };
  }, [author, reloadKey]);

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

  if (!posts) {
    return error ? <ThemedText themeColor="danger">{error}</ThemedText> : <ActivityIndicator color={theme.primary} style={styles.loading} />;
  }
  if (!posts.length) {
    return <EmptyState icon="diary" title="No posts yet" description={emptyText ?? 'Make a diary entry Public and tick “Post to the Wanderly feed” to share it with every Wanderly traveler.'} />;
  }
  return (
    <View style={styles.list}>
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
