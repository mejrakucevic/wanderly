import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PLAN_CATEGORIES } from '@/constants/plan';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { apiBaseUrl } from '@/lib/api';
import { getPublicTrip, type PublicTrip } from '@/services/share-links';
import { formatDate, formatDateRange } from '@/utils/format';
import { imageSource } from '@/lib/image-source';

/** "Follow my trip": what someone with a public link sees, without an account. */
export default function PublicTripScreen() {
  const theme = useTheme();
  const safe = useSafeAreaInsets();
  const token = useLocalSearchParams<{ token: string }>().token ?? '';
  const { data, error, isLoading, retry } = useRequest(token ? `share-${token}` : null, () => getPublicTrip(token));

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background, paddingTop: safe.top }]}>
        {isLoading ? <ActivityIndicator color={theme.primary} size="large" /> : null}
        {error ? (
          <View style={styles.message}>
            <EmptyState icon="link" title="This link doesn’t work" description={error} />
            <ActionButton secondary label="Try again" onPress={retry} />
          </View>
        ) : null}
      </View>
    );
  }

  const { trip, plan, diary } = data;
  const cover = trip.cover_url && apiBaseUrl ? `${apiBaseUrl}${trip.cover_url}` : null;
  const days = groupByDay(plan ?? []);

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <View style={[styles.hero, { backgroundColor: theme.passport, paddingTop: safe.top + Spacing.five }]}>
        {cover ? <Image source={imageSource(cover)} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} /> : null}
        <View style={styles.shade} />
        <View style={styles.heroText}>
          <ThemedText style={styles.kicker}>FOLLOW THE TRIP</ThemedText>
          <ThemedText accessibilityRole="header" style={styles.title}>{trip.title}</ThemedText>
          <ThemedText style={styles.meta}>{trip.destination} · {formatDateRange(trip.start_date, trip.end_date)}</ThemedText>
        </View>
      </View>
      <View style={styles.content}>
        {trip.description ? <ThemedText style={styles.body}>{trip.description}</ThemedText> : null}

        {plan ? (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>The plan</ThemedText>
            {plan.length === 0 ? <ThemedText themeColor="textSecondary">Nothing planned yet.</ThemedText> : null}
            {days.map(([day, items], index) => (
              <Animated.View key={day} entering={FadeInDown.delay(index * 60).duration(300)}>
                <Card>
                  <ThemedText type="smallBold" themeColor="primary">{formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</ThemedText>
                  {items.map((item, i) => {
                    const category = PLAN_CATEGORIES.find((c) => c.id === item.category);
                    return (
                      <View key={`${day}-${i}`} style={styles.item}>
                        <AppIcon name={category?.icon ?? 'other'} color={theme.textSecondary} size={18} />
                        <View style={styles.flex}>
                          <ThemedText>{item.start_time ? `${item.start_time.slice(0, 5)} · ` : ''}{item.title}</ThemedText>
                          {item.place ? <ThemedText type="small" themeColor="textSecondary">📍 {item.place.name}{item.place.address ? `, ${item.place.address}` : ''}</ThemedText> : null}
                          {item.description ? <ThemedText type="small" themeColor="textSecondary">{item.description}</ThemedText> : null}
                        </View>
                      </View>
                    );
                  })}
                </Card>
              </Animated.View>
            ))}
          </View>
        ) : null}

        {diary ? (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Diary</ThemedText>
            {diary.length === 0 ? <ThemedText themeColor="textSecondary">No public diary entries yet.</ThemedText> : null}
            {diary.map((entry, index) => (
              <Card key={`${entry.entry_date}-${index}`}>
                <ThemedText type="small" themeColor="primary">{formatDate(entry.entry_date, { day: 'numeric', month: 'long', year: 'numeric' })}</ThemedText>
                <ThemedText style={styles.entryTitle}>{entry.title}</ThemedText>
                {entry.place ? <ThemedText type="small" themeColor="textSecondary">📍 {entry.place.name}</ThemedText> : null}
                {entry.content ? <ThemedText style={styles.body}>{entry.content}</ThemedText> : null}
              </Card>
            ))}
          </View>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>Shared with Wanderly · read only</ThemedText>
      </View>
    </ScrollView>
  );
}

function groupByDay(plan: NonNullable<PublicTrip['plan']>) {
  const days = new Map<string, typeof plan>();
  for (const item of plan) days.set(item.activity_date, [...(days.get(item.activity_date) ?? []), item]);
  return [...days];
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  message: { gap: Spacing.three, width: '100%', maxWidth: 420 },
  scroll: { paddingBottom: Spacing.six, alignItems: 'center' },
  hero: { width: '100%', minHeight: 300, justifyContent: 'flex-end' },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 11, 31, 0.45)' },
  heroText: { padding: Spacing.four, gap: Spacing.one },
  kicker: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#FFFFFF', fontSize: 36, lineHeight: 42, fontWeight: '800' },
  meta: { color: '#FFFFFF', fontSize: 16 },
  content: { width: '100%', maxWidth: MaxContentWidth, padding: Spacing.three, gap: Spacing.four },
  section: { gap: Spacing.three },
  sectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  item: { flexDirection: 'row', gap: Spacing.three, paddingVertical: Spacing.one },
  flex: { flex: 1 },
  entryTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  footer: { textAlign: 'center' },
});
