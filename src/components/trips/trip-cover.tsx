import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Radius, Spacing } from '@/constants/theme';
import { useDefaultCover } from '@/lib/default-cover';
import { useTripPhotoUrl } from '@/lib/trip-photos';
import { imageSource } from '@/lib/image-source';

// Covers for trips without a photo. Each trip keeps the same color.
const COVERS = [
  { background: '#7C3AED', shape: '#9B6BF2', text: '#FFFFFF' },
  { background: '#4C1D95', shape: '#6D3BBE', text: '#FFF7FF' },
  { background: '#C084FC', shape: '#D7B0FD', text: '#2D193D' },
  { background: '#F4C095', shape: '#F8D7B9', text: '#2D193D' },
  { background: '#8E4A7A', shape: '#A86595', text: '#FFFFFF' },
] as const;

export function coverFor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COVERS[hash % COVERS.length];
}

/** The trip's cover photo (`coverPath`), or a colored cover with circles when it has none. */
export function TripCover({ id, destination, height = 120, label, coverPath, children }: {
  id: string;
  destination: string;
  height?: number;
  label?: string;
  coverPath?: string | null;
  /** Drawn on top, e.g. a "change photo" button. */
  children?: ReactNode;
}) {
  const cover = coverFor(id);
  const own = useTripPhotoUrl(coverPath);
  // Until the owner uploads a cover, a Wikipedia photo of the destination stands in.
  const fallback = useDefaultCover(destination, !coverPath);
  const url = own ?? fallback?.image ?? null;
  const text = url ? '#FFFFFF' : cover.text;
  return (
    <View accessible={false} style={[styles.cover, { height, backgroundColor: cover.background }]}>
      {url ? (
        <>
          <Image source={imageSource(url)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
          <View style={styles.shade} />
        </>
      ) : (
        <>
          <View style={[styles.circle, styles.big, { backgroundColor: cover.shape }]} />
          <View style={[styles.circle, styles.small, { backgroundColor: cover.shape }]} />
        </>
      )}
      <View style={styles.content}>
        <AppIcon name="pin" color={text} size={18} />
        <ThemedText type="smallBold" style={{ color: text, flexShrink: 1 }} numberOfLines={1}>{destination}</ThemedText>
      </View>
      {children}
      {label ? (
        <View style={styles.label}>
          <ThemedText type="small" style={{ color: '#2D193D', fontWeight: '700' }}>{label}</ThemedText>
        </View>
      ) : null}
    </View>
  );
}

/** A small square of the trip's cover, for list rows. */
export function TripThumb({ id, destination, coverPath, size = 64 }: { id: string; destination: string; coverPath?: string | null; size?: number }) {
  const cover = coverFor(id);
  const own = useTripPhotoUrl(coverPath);
  const fallback = useDefaultCover(destination, !coverPath);
  const url = own ?? fallback?.image ?? null;
  return (
    <View accessible={false} style={[styles.thumb, { width: size, height: size, backgroundColor: cover.background }]}>
      {url
        ? <Image source={imageSource(url)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
        : <View style={[styles.circle, styles.thumbCircle, { backgroundColor: cover.shape }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: Radius.small, overflow: 'hidden' },
  thumbCircle: { width: 48, height: 48, right: -14, top: -14 },
  cover: { borderRadius: Radius.small + 4, overflow: 'hidden', justifyContent: 'flex-end', padding: Spacing.three },
  circle: { position: 'absolute', borderRadius: Radius.pill, opacity: 0.6 },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 11, 31, 0.3)' },
  big: { width: 180, height: 180, right: -40, top: -70 },
  small: { width: 70, height: 70, right: 110, top: 30 },
  content: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  label: { position: 'absolute', top: Spacing.three, left: Spacing.three, backgroundColor: '#FFFBF5', borderRadius: Radius.pill, paddingHorizontal: Spacing.two + 2, paddingVertical: Spacing.half },
});
