import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/data/travel-store';
import { memberName } from '@/hooks/use-trip-members';
import { useTheme } from '@/hooks/use-theme';
import * as api from '@/services/checklists';
import type { Trip, TripMember } from '@/types/models';

/** Templates to combine with Essentials when starting a list (ids from GET /api/checklist-templates). */
const EXTRAS = [
  { id: 'beach', label: '🏖️ Beach' },
  { id: 'city', label: '🏙️ City break' },
  { id: 'winter', label: '⛷️ Winter' },
  { id: 'hiking', label: '🥾 Hiking' },
  { id: 'business', label: '💼 Business' },
  { id: 'before-you-go', label: '✅ Before you go' },
] as const;
const CATEGORY_ORDER = ['Documents', 'Clothes', 'Toiletries', 'Health', 'Electronics', 'Gear', 'Other', 'To do'];

type Props = { trip: Trip; myId: string; members: TripMember[] };

/**
 * Packing and to-do lists of a trip. Shared lists are for the whole trip (the owner and editors
 * change them); a personal list is only yours. Start from "Essentials", the basics every trip needs.
 */
export function PackingTab({ trip, myId, members }: Props) {
  const [lists, setLists] = useState<api.Checklist[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    api.listChecklists(trip.id).then(
      (rows) => { if (active) { setLists(rows); setError(null); } },
      (cause) => { if (active) setError(errorMessage(cause)); },
    );
    return () => { active = false; };
  }, [trip.id, reloads]);

  const replace = (list: api.Checklist) => setLists((all) => (all ?? []).map((l) => (l.id === list.id ? list : l)));
  const remove = (id: string) => setLists((all) => (all ?? []).filter((l) => l.id !== id));

  if (error && !lists) {
    return (
      <View style={styles.gap}>
        <ThemedText themeColor="danger">{error}</ThemedText>
        <ActionButton secondary label="Try again" onPress={() => setReloads((n) => n + 1)} />
      </View>
    );
  }
  if (!lists) return <ActivityIndicator style={styles.loading} />;

  return (
    <View style={styles.gap}>
      {lists.map((list, index) => (
        <Animated.View key={list.id} entering={FadeInDown.delay(index * 70).duration(300)}>
          <ListCard list={list} myId={myId} members={members} onChange={replace} onDelete={() => remove(list.id)} />
        </Animated.View>
      ))}
      {lists.length === 0 || creating ? (
        <NewList
          trip={trip}
          first={lists.length === 0}
          onCreated={(list) => { setLists((all) => [...(all ?? []), list]); setCreating(false); }}
          onCancel={lists.length > 0 ? () => setCreating(false) : undefined}
        />
      ) : (
        <ActionButton secondary label="New list" onPress={() => setCreating(true)} />
      )}
    </View>
  );
}

/** Start a list: Essentials plus any extra templates, for the whole trip or only for you. */
function NewList({ trip, first, onCreated, onCancel }: { trip: Trip; first: boolean; onCreated: (list: api.Checklist) => void; onCancel?: () => void }) {
  const theme = useTheme();
  const canShare = trip.role !== 'viewer';
  const [extras, setExtras] = useState<string[]>([]);
  const [essentials, setEssentials] = useState(true);
  const [personal, setPersonal] = useState(!canShare);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (id: string) => setExtras((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const templates = [...(essentials ? ['essentials'] : []), ...extras];
      onCreated(await api.createChecklist(trip.id, { personal, templates, ...(templates.length ? {} : { title: 'Packing list' }) }));
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: theme.accent }]}><AppIcon name="trips" color={theme.primary} size={22} /></View>
        <View style={styles.flex}>
          <ThemedText style={styles.title}>{first ? 'Pack without forgetting anything' : 'New list'}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">Start from a ready-made list and change it as you like.</ThemedText>
        </View>
        {onCancel ? <IconButton icon="close" label="Cancel" size={36} onPress={onCancel} /> : null}
      </View>
      <Toggle label="🧳 Essentials: documents, clothes, toiletries, chargers…" on={essentials} onPress={() => setEssentials(!essentials)} />
      <ThemedText type="smallBold" themeColor="textSecondary">ADD FOR THIS TRIP</ThemedText>
      <View style={styles.chips}>
        {EXTRAS.map((extra) => <Toggle key={extra.id} compact label={extra.label} on={extras.includes(extra.id)} onPress={() => toggle(extra.id)} />)}
      </View>
      {canShare ? (
        <View style={styles.chips}>
          <Toggle compact label="👥 Whole trip" on={!personal} onPress={() => setPersonal(false)} />
          <Toggle compact label="🔒 Only me" on={personal} onPress={() => setPersonal(true)} />
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">As a viewer you can keep your own list; only you will see it.</ThemedText>
      )}
      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      <ActionButton label={essentials || extras.length ? 'Create list' : 'Create an empty list'} loading={busy} onPress={create} />
    </Card>
  );
}

function Toggle({ label, on, onPress, compact = false }: { label: string; on: boolean; onPress: () => void; compact?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => [compact ? styles.chip : styles.option, {
        backgroundColor: on ? theme.backgroundSelected : theme.background,
        borderColor: on ? theme.primary : theme.border,
        opacity: pressed ? 0.8 : 1,
      }]}>
      {!compact ? <AppIcon name={on ? 'check' : 'add'} color={on ? theme.primary : theme.textSecondary} size={20} /> : null}
      <ThemedText type="smallBold" style={!compact && styles.flex}>{label}</ThemedText>
    </Pressable>
  );
}

function ListCard({ list, myId, members, onChange, onDelete }: {
  list: api.Checklist;
  myId: string;
  members: TripMember[];
  onChange: (list: api.Checklist) => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const done = list.items.filter((item) => item.checked).length;
  const total = list.items.length;

  const groups = new Map<string, api.ChecklistItem[]>();
  for (const item of list.items) {
    const key = item.category ?? 'Other';
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const ordered = [...groups].sort(([a], [b]) => {
    const ia = CATEGORY_ORDER.indexOf(a);
    const ib = CATEGORY_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });

  async function run(action: () => Promise<api.Checklist | void>) {
    setError(null);
    try {
      const updated = await action();
      if (updated) onChange(updated);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  function tick(item: api.ChecklistItem) {
    onChange({ ...list, items: list.items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)) }); // feels instant
    void run(() => api.updateItem(list.id, item.id, { checked: !item.checked }));
  }

  function add() {
    const value = text.trim();
    if (!value) return;
    setText('');
    void run(() => api.addItems(list.id, [{ text: value }]));
  }

  function options() {
    Alert.alert(list.title, undefined, [
      { text: 'Add a ready-made list…', onPress: chooseTemplate },
      { text: 'Untick everything', onPress: () => void run(() => api.resetChecklist(list.id)) },
      {
        text: 'Delete list', style: 'destructive', onPress: () => Alert.alert('Delete this list?', 'Its items will be deleted too.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => void run(async () => { await api.deleteChecklist(list.id); onDelete(); }) },
        ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function chooseTemplate() {
    Alert.alert('Add a ready-made list', 'Only items that aren’t on your list yet are added.', [
      { text: '🧳 Essentials', onPress: () => void run(() => api.addTemplate(list.id, 'essentials')) },
      ...EXTRAS.map((extra) => ({ text: extra.label, onPress: () => void run(() => api.addTemplate(list.id, extra.id)) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  function confirmDelete(item: api.ChecklistItem) {
    if (!list.can_edit) return;
    Alert.alert(`Remove “${item.text}”?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void run(() => api.deleteItem(list.id, item.id)) },
    ]);
  }

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <ThemedText style={styles.title}>{list.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {list.personal ? '🔒 Only you · ' : ''}{done} of {total} {list.kind === 'todo' ? 'done' : 'packed'}
          </ThemedText>
        </View>
        {list.can_edit ? <IconButton icon="more" label={`Options for ${list.title}`} size={36} onPress={options} /> : null}
      </View>
      <ProgressBar value={total ? done / total : 0} label={`${done} of ${total} ${list.kind === 'todo' ? 'done' : 'packed'}`} />
      {done === total && total > 0 ? (
        <Animated.View entering={FadeIn}><ThemedText type="smallBold" themeColor="primary">All packed. Have a great trip! ✈️</ThemedText></Animated.View>
      ) : null}
      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}

      {ordered.map(([category, items]) => (
        <View key={category} style={styles.group}>
          <ThemedText type="smallBold" themeColor="textSecondary">{category.toUpperCase()}</ThemedText>
          {items.map((item) => {
            const mayTick = list.can_edit || item.assigned_to === myId;
            const who = item.assigned_to ? memberName(members.find((m) => m.user_id === item.assigned_to), myId) : null;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.checked, disabled: !mayTick }}
                accessibilityHint={list.can_edit ? 'Long press to remove' : undefined}
                disabled={!mayTick}
                onPress={() => tick(item)}
                onLongPress={() => confirmDelete(item)}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
                <View style={[styles.box, { borderColor: item.checked ? theme.primary : theme.border, backgroundColor: item.checked ? theme.primary : 'transparent' }]}>
                  {item.checked ? <AppIcon name="check" color={theme.onPrimary} size={14} /> : null}
                </View>
                <ThemedText style={[styles.flex, item.checked && { textDecorationLine: 'line-through', color: theme.textSecondary }]}>
                  {item.text}{item.quantity > 1 ? <ThemedText themeColor="textSecondary"> ×{item.quantity}</ThemedText> : null}
                </ThemedText>
                {who ? <ThemedText type="small" themeColor="primary">{who}</ThemedText> : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      {list.can_edit ? (
        <View style={[styles.addRow, { borderColor: theme.border, backgroundColor: theme.background }]}>
          <TextInput
            accessibilityLabel={`Add an item to ${list.title}`}
            placeholder="Add an item"
            placeholderTextColor={theme.textSecondary}
            value={text}
            onChangeText={setText}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={200}
            style={[styles.input, { color: theme.text }]}
          />
          <IconButton icon="add" label="Add item" size={36} variant="primary" onPress={add} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: Spacing.three },
  loading: { marginTop: Spacing.four },
  card: { gap: Spacing.three, padding: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, minHeight: 40, justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: Radius.small, padding: Spacing.three },
  group: { gap: Spacing.one },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: Radius.pill, paddingLeft: Spacing.three, paddingRight: Spacing.one, minHeight: 48 },
  input: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
});
