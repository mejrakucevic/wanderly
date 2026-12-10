import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { PersonAvatar } from '@/components/social/person-avatar';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Radius, Spacing } from '@/constants/theme';
import type { Post } from '@/services/social';
import { formatDate } from '@/utils/format';

const LONG = 280;

/** A post in the Wanderly feed: author (opens their profile), photos, title, date, place and text. */
export function PostCard({ post, showAuthor = true }: { post: Post; showAuthor?: boolean }) {
  const { width } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const photoWidth = Math.min(width - Spacing.three * 4, 720);
  const long = post.content.length > LONG;
  return (
    <Card style={styles.card}>
      {showAuthor ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${post.author.name}, open profile`}
          onPress={() => router.push({ pathname: '/person/[id]', params: { id: post.author.id } })}
          style={styles.author}>
          <PersonAvatar name={post.author.name} url={post.author.avatar_url} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{post.author.name}{post.mine ? ' (you)' : ''}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {post.author.username ? `@${post.author.username} · ` : ''}{formatDate(post.posted_at.slice(0, 10), { day: 'numeric', month: 'short' })}
            </ThemedText>
          </View>
        </Pressable>
      ) : null}
      {post.photos.length ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: photoWidth }}>
          {post.photos.map((photo) => (
            <View key={photo.id} style={{ width: photoWidth, height: photoWidth * 0.75 }}>
              {photo.url ? <Image source={{ uri: photo.url }} style={[StyleSheet.absoluteFill, styles.photo]} contentFit="cover" transition={250} /> : null}
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.text}>
        <ThemedText style={styles.title}>{post.title}</ThemedText>
        <ThemedText type="small" themeColor="primary">
          {formatDate(post.entry_date, { day: 'numeric', month: 'long', year: 'numeric' })}{post.place ? ` · 📍 ${post.place.name}` : ''}
        </ThemedText>
        {post.content ? (
          <ThemedText style={styles.body} numberOfLines={expanded || !long ? undefined : 4}>{post.content}</ThemedText>
        ) : null}
        {long ? (
          <ThemedText accessibilityRole="button" type="smallBold" themeColor="primary" onPress={() => setExpanded(!expanded)}>
            {expanded ? 'Show less' : 'Read more'}
          </ThemedText>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1 },
  photo: { borderRadius: Radius.small },
  text: { gap: Spacing.one },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
});
