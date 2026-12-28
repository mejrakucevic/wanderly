import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { EntryCard } from '@/components/diary/entry-card';
import { BalancesCard } from '@/components/trips/balances-card';
import { CapsuleCard } from '@/components/trips/capsule-card';
import { TripMap, type TripPin } from '@/components/trips/trip-map';
import { PackingTab } from '@/components/trips/packing-tab';
import { PeopleTab } from '@/components/trips/people-tab';
import { ThemedText } from '@/components/themed-text';
import { TripCover } from '@/components/trips/trip-cover';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { DataStatus } from '@/components/ui/data-status';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { PLAN_CATEGORIES, planItemIcon, type PlanCategory } from '@/constants/plan';
import { Spacing } from '@/constants/theme';
import { errorMessage, tripActions, useTravelData } from '@/data/travel-store';
import { amountInTrip } from '@/services/expenses';
import { asPlace } from '@/services/places';
import { pickPhotos, removeTripPhoto, uploadTripPhoto } from '@/lib/trip-photos';
import { memberName, useTripMembers } from '@/hooks/use-trip-members';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import type { Expense, Trip, TripActivity } from '@/types/models';
import { daysBetween, formatDate, formatDateRange, formatMoney, tripCountdown, tripPhase } from '@/utils/format';
import { showAlert } from '@/lib/alert';

type Tab = 'plan' | 'expenses' | 'packing' | 'diary' | 'people';
const TABS = [
  { value: 'plan', label: 'Plan' },
  { value: 'expenses', label: 'Spent' },
  { value: 'packing', label: 'Packing' },
  { value: 'diary', label: 'Diary' },
  { value: 'people', label: 'People' },
] as const;
const ROLE_LABEL = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' } as const;

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const travel = useTravelData();
  const [tab, setTab] = useState<Tab>('plan');
  const trip = travel.trips.find((t) => t.id === id);
  const myId = useAuth().session?.user.id ?? '';
  const people = useTripMembers(trip?.id);
  const theme = useTheme();

  if (!trip && (travel.isLoading || travel.error)) {
    return (
      <Screen showBack title="Trip">
        <DataStatus isLoading={travel.isLoading} error={travel.error} onRetry={travel.reload} />
      </Screen>
    );
  }
  if (!trip) {
    return (
      <Screen showBack title="Trip not found">
        <EmptyState icon="trips" title="This trip isn’t here anymore" description="It may have been deleted." />
      </Screen>
    );
  }

  const expenses = travel.expenses.filter((e) => e.trip_id === trip.id);
  // What the trip cost, in its currency; paybacks between people don't count.
  const spent = expenses.filter((e) => !e.is_settlement).reduce((sum, e) => sum + amountInTrip(e), 0);
  const activities = travel.activities.filter((a) => a.trip_id === trip.id);
  const planned = activities.reduce((sum, a) => sum + (a.cost ?? 0), 0);
  const days = daysBetween(trip.start_date, trip.end_date) + 1;
  // Every pinned place of the trip: plan items and the diary entries I can read.
  const pins: TripPin[] = [
    ...activities.flatMap((a) => { const p = asPlace(a.place); return p ? [{ id: `a-${a.id}`, name: p.name, detail: a.title, lat: p.lat, lng: p.lng, kind: 'plan' as const }] : []; }),
    ...travel.entries.filter((e) => e.trip_id === trip.id).flatMap((e) => { const p = asPlace(e.place); return p ? [{ id: `e-${e.id}`, name: p.name, detail: `Diary: ${e.title}`, lat: p.lat, lng: p.lng, kind: 'diary' as const }] : []; }),
  ];
  // Viewers read the trip; the owner and editors change the plan and spending.
  const canEdit = trip.role !== 'viewer';
  const author = (userId: string) => (userId === myId ? undefined : `Shared by ${memberName(people.members.find((m) => m.user_id === userId))}`);

  return (
    <Screen
      showBack
      eyebrow={trip.destination}
      title={trip.title}
      action={trip.role === 'owner'
        ? <IconButton icon="edit" label="Edit trip" onPress={() => router.push({ pathname: '/trip-form', params: { id: trip.id } })} />
        : <RoleBadge label={ROLE_LABEL[trip.role]} />}>
      <TripCover id={trip.id} destination={trip.destination} height={190} label={tripCountdown(trip)} coverPath={trip.cover_image_path}>
        {trip.role === 'owner' ? <CoverButton tripId={trip.id} userId={myId} current={trip.cover_image_path} /> : null}
      </TripCover>

      {tripPhase(trip) !== 'upcoming' ? (
        <Card raised style={styles.soon} accessibilityLabel="Play the trip story" onPress={() => router.push({ pathname: '/story/[id]', params: { id: trip.id } })}>
          <AppIcon name="movie" color={theme.gold} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{tripPhase(trip) === 'past' ? 'Relive this trip' : 'Your story so far'}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">Your route, best moments and a picture to share.</ThemedText>
          </View>
          <AppIcon name="chevron" color={theme.textSecondary} size={16} />
        </Card>
      ) : null}

      <View style={styles.facts}>
        <Fact icon="calendar" label={formatDateRange(trip.start_date, trip.end_date)} detail={`${days} day${days === 1 ? '' : 's'}`} />
        <Fact icon="wallet" label={formatMoney(trip.budget, trip.currency)} detail="Budget" />
      </View>
      {trip.description ? <ThemedText themeColor="textSecondary">{trip.description}</ThemedText> : null}

      <BudgetCard trip={trip} planned={planned} spent={spent} />

      <SegmentedControl segments={TABS} value={tab} onChange={setTab} />
      {/* A short fade when switching tabs. */}
      <Animated.View key={tab} entering={FadeIn.duration(220)} style={styles.list}>
      {tab === 'plan' ? <PlanTab activities={activities} trip={trip} canEdit={canEdit} pins={pins} /> : null}
      {tab === 'expenses' ? <ExpensesTab expenses={expenses} trip={trip} canEdit={canEdit} myId={myId} /> : null}
      {tab === 'diary' ? (
        <View style={styles.list}>
          <ActionButton label="Write a diary entry" onPress={() => router.push({ pathname: '/entry-form', params: { tripId: trip.id } })} />
          <CapsuleCard tripId={trip.id} />
          {travel.entries.filter((e) => e.trip_id === trip.id).sort((a, b) => b.entry_date.localeCompare(a.entry_date))
            .map((entry) => <EntryCard key={entry.id} entry={entry} tripTitle={author(entry.user_id)} />)}
        </View>
      ) : null}
      {tab === 'packing' ? <PackingTab trip={trip} myId={myId} members={people.members} /> : null}
      {tab === 'people' ? <PeopleTab trip={trip} myId={myId} {...people} /> : null}
      </Animated.View>
    </Screen>
  );
}

/** Owner only: choose a new cover photo; the old file is removed afterwards. */
function CoverButton({ tripId, userId, current }: { tripId: string; userId: string; current: string | null }) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  async function change() {
    if (busy) return;
    let path: string | null = null;
    try {
      const [photo] = await pickPhotos();
      if (!photo) return;
      setBusy(true);
      path = await uploadTripPhoto(tripId, userId, photo);
      await tripActions.update(tripId, { cover_image_path: path });
      path = null; // saved: it is the cover now
      if (current) await removeTripPhoto(current).catch(() => {});
    } catch (cause) {
      if (path) void removeTripPhoto(path).catch(() => {}); // uploaded but not saved as the cover

      showAlert('Cover photo', errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={current ? 'Change cover photo' : 'Add a cover photo'}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={() => void change()}
      style={({ pressed }) => [styles.coverButton, { backgroundColor: theme.bar }, pressed && { opacity: 0.8 }]}>
      {busy ? <ActivityIndicator color={theme.text} /> : <AppIcon name="photo" color={theme.text} size={18} />}
      <ThemedText type="smallBold">{current ? 'Change photo' : 'Cover photo'}</ThemedText>
    </Pressable>
  );
}

function RoleBadge({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View accessibilityLabel={`Your role: ${label}`} style={[styles.role, { backgroundColor: theme.accent }]}>
      <ThemedText type="smallBold" themeColor="primary">{label}</ThemedText>
    </View>
  );
}

function Fact({ icon, label, detail }: { icon: 'calendar' | 'wallet'; label: string; detail: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.fact, { backgroundColor: theme.accent }]}>
      <AppIcon name={icon} color={theme.primary} size={20} />
      <ThemedText type="smallBold">{label}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{detail}</ThemedText>
    </View>
  );
}

function BudgetCard({ trip, planned, spent }: { trip: Trip; planned: number; spent: number }) {
  const total = planned + spent;
  const ratio = trip.budget > 0 ? total / trip.budget : 0;
  const remaining = trip.budget - total;
  return (
    <Card>
      <View style={styles.between}>
        <ThemedText type="smallBold">
          Planned {formatMoney(planned, trip.currency)}{spent > 0 ? ` · Spent ${formatMoney(spent, trip.currency)}` : ''}
        </ThemedText>
        <ThemedText type="small" themeColor={remaining < 0 ? 'danger' : 'textSecondary'}>
          {remaining < 0 ? `${formatMoney(-remaining, trip.currency)} over budget` : `${formatMoney(remaining, trip.currency)} left`}
        </ThemedText>
      </View>
      <ProgressBar value={ratio} label={`${Math.round(ratio * 100)} percent of budget used`} />
    </Card>
  );
}

function PlanTab({ trip, activities, canEdit, pins }: { trip: Trip; activities: TripActivity[]; canEdit: boolean; pins: TripPin[] }) {
  const theme = useTheme();
  const planned = activities.reduce((sum, a) => sum + (a.cost ?? 0), 0);
  const sorted = [...activities].sort((a, b) =>
    a.activity_date.localeCompare(b.activity_date) || (a.start_time ?? '').localeCompare(b.start_time ?? '') || a.sort_order - b.sort_order);

  return (
    <View style={styles.list}>
      {pins.length ? <TripMap pins={pins} /> : null}
      {planned > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Planned total: <ThemedText type="smallBold">{formatMoney(planned, trip.currency)}</ThemedText>
        </ThemedText>
      ) : null}
      {PLAN_CATEGORIES.map((category) => (
        <PlanSection key={category.id} trip={trip} category={category} canEdit={canEdit} items={sorted.filter((a) => a.category === category.id)} />
      ))}
      <Card
        raised
        style={styles.soon}
        accessibilityLabel={canEdit ? 'Plan with AI' : 'Ask the AI about this trip'}
        onPress={() => router.push({ pathname: '/trip-ai', params: { tripId: trip.id, mode: canEdit ? 'plan' : 'ask' } })}>
        <AppIcon name="sparkles" color={theme.primary} />
        <View style={styles.flex}>
          <ThemedText type="smallBold">{canEdit ? 'Plan with AI' : 'Ask the AI'}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {canEdit
              ? 'Get ideas for every day of the trip and add the ones you like, or ask anything about your trip.'
              : 'Ask what is planned, what to pack or what to see.'}
          </ThemedText>
        </View>
        <AppIcon name="chevron" color={theme.textSecondary} />
      </Card>
    </View>
  );
}

/** "3 Jun → 6 Jun" for stays, "3 Jun · 14:30" when there's a time, otherwise "3 Jun". */
function itemWhen(item: TripActivity) {
  const day = (iso: string) => formatDate(iso, { day: 'numeric', month: 'short' });
  if (item.end_date && item.end_date !== item.activity_date) return `${day(item.activity_date)} → ${day(item.end_date)}`;
  return item.start_time ? `${day(item.activity_date)} · ${item.start_time.slice(0, 5)}` : day(item.activity_date);
}

function PlanSection({ trip, category, items, canEdit }: { trip: Trip; category: PlanCategory; items: TripActivity[]; canEdit: boolean }) {
  const theme = useTheme();
  const total = items.reduce((sum, a) => sum + (a.cost ?? 0), 0);
  const add = () => router.push({ pathname: '/activity-form', params: { tripId: trip.id, category: category.id } });

  return (
    <View style={styles.day}>
      <View style={styles.sectionHeader}>
        <View style={[styles.sectionIcon, { backgroundColor: theme.accent }]}>
          <AppIcon name={category.icon} color={theme.primary} size={18} />
        </View>
        <View style={styles.flex}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{category.title}</ThemedText>
          {total > 0 ? <ThemedText type="small" themeColor="textSecondary">{formatMoney(total, trip.currency)}</ThemedText> : null}
        </View>
        {canEdit ? <IconButton icon="add" label={`Add ${category.noun}`} size={36} onPress={add} /> : null}
      </View>
      {items.length > 0 ? (
        <Card>
          {items.map((item, index) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityHint={canEdit ? 'Opens this item to edit or delete it' : undefined}
              disabled={!canEdit}
              onPress={() => router.push({ pathname: '/activity-form', params: { id: item.id } })}
              style={({ pressed }) => [styles.activity, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }, pressed && { opacity: 0.7 }]}>
              <View style={[styles.itemIcon, { backgroundColor: theme.accent }]}>
                <AppIcon name={planItemIcon(item)} color={theme.primary} size={20} />
              </View>
              <View style={styles.flex}>
                <ThemedText>{item.title}</ThemedText>
                <ThemedText type="small" themeColor="primary">{itemWhen(item)}</ThemedText>
                {asPlace(item.place) ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>📍 {asPlace(item.place)?.name}</ThemedText> : null}
                {item.description ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>{item.description}</ThemedText> : null}
              </View>
              {item.cost != null ? <ThemedText type="smallBold">{formatMoney(item.cost, trip.currency)}</ThemedText> : null}
            </Pressable>
          ))}
        </Card>
      ) : canEdit ? (
        <Pressable accessibilityRole="button" onPress={add} style={[styles.emptySection, { borderColor: theme.border }]}>
          <ThemedText type="small" themeColor="textSecondary">No {category.title.toLowerCase()} yet · tap to add</ThemedText>
        </Pressable>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">No {category.title.toLowerCase()} yet.</ThemedText>
      )}
    </View>
  );
}

function ExpensesTab({ trip, expenses, canEdit, myId }: { trip: Trip; expenses: Expense[]; canEdit: boolean; myId: string }) {
  const theme = useTheme();
  const totals = new Map<string, number>();
  expenses.filter((e) => !e.is_settlement).forEach((e) => totals.set(e.category, (totals.get(e.category) ?? 0) + amountInTrip(e)));
  // Reloads the balances whenever spending changes.
  const version = expenses.map((e) => `${e.id}:${e.amount_in_base}`).join(',');
  const sorted = [...expenses].sort((a, b) => b.expense_date.localeCompare(a.expense_date));

  return (
    <View style={styles.list}>
      <ThemedText type="small" themeColor="textSecondary">
        Log what you spend on the go: coffee, taxis, souvenirs. Prices in your plan already count as planned, so you don’t need to add them here.
      </ThemedText>
      {canEdit ? <ActionButton label="Log spending" onPress={() => router.push({ pathname: '/expense-form', params: { tripId: trip.id } })} /> : null}
      <BalancesCard trip={trip} myId={myId} version={version} />
      {totals.size > 0 ? (
        <View style={styles.categories}>
          {[...totals].sort((a, b) => b[1] - a[1]).map(([category, total]) => (
            <View key={category} style={[styles.category, { backgroundColor: theme.accent }]}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.capitalize}>{category}</ThemedText>
              <ThemedText type="smallBold">{formatMoney(total, trip.currency)}</ThemedText>
            </View>
          ))}
        </View>
      ) : null}
      {sorted.length > 0 ? (
        <Card>
          {sorted.map((expense, index) => (
            <Pressable
              key={expense.id}
              accessibilityRole="button"
              accessibilityLabel={`${expense.title}, ${formatMoney(Number(expense.amount), expense.currency ?? trip.currency)}`}
              accessibilityHint={canEdit && !expense.is_settlement ? 'Opens this spending to edit or delete it' : undefined}
              disabled={!canEdit || expense.is_settlement}
              onPress={() => router.push({ pathname: '/expense-form', params: { id: expense.id } })}
              style={[styles.expense, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}>
              <View style={styles.flex}>
                <ThemedText>{expense.is_settlement ? '💸 Payback' : expense.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.capitalize}>
                  {expense.is_settlement ? 'between people' : expense.category} · {formatDate(expense.expense_date, { day: 'numeric', month: 'short' })}
                </ThemedText>
              </View>
              <View style={styles.amounts}>
                <ThemedText type="smallBold">{formatMoney(Number(expense.amount), expense.currency ?? trip.currency)}</ThemedText>
                {expense.currency && expense.currency !== trip.currency ? (
                  <ThemedText type="small" themeColor="textSecondary">≈ {formatMoney(amountInTrip(expense), trip.currency)}</ThemedText>
                ) : null}
              </View>
            </Pressable>
          ))}
        </Card>
      ) : (
        <EmptyState icon="wallet" title="Nothing spent yet" description="Everything you log here is added to your planned costs, so you always see what’s left of your budget." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  coverButton: { position: 'absolute', top: Spacing.two, right: Spacing.two, flexDirection: 'row', alignItems: 'center', gap: Spacing.one, borderRadius: 999, paddingHorizontal: Spacing.three, minHeight: 36, opacity: 0.92 },
  facts: { flexDirection: 'row', gap: Spacing.three },
  role: { borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  fact: { flex: 1, borderRadius: 20, padding: Spacing.three, gap: Spacing.one },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  list: { gap: Spacing.three },
  amounts: { alignItems: 'flex-end' },
  day: { gap: Spacing.two },
  activity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two, minHeight: 52 },
  itemIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  sectionIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  emptySection: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, padding: Spacing.three, alignItems: 'center' },
  flex: { flex: 1 },
  soon: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  category: { borderRadius: 16, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, minWidth: 96 },
  capitalize: { textTransform: 'capitalize' },
  expense: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two, minHeight: 52 },
});
