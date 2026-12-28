import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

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
import { showAlert } from '@/lib/alert';

/** Extra ready-made items, offered in the list's ⋯ menu (ids from GET /api/checklist-templates). */
const EXTRAS = [
  { id: 'beach', label: '🏖️ Beach' },
  { id: 'city', label: '🏙️ City break' },
  { id: 'winter', label: '⛷️ Winter' },
  { id: 'hiking', label: '🥾 Hiking' },
  { id: 'business', label: '💼 Business' },
  { id: 'before-you-go', label: '✅ Before you go' },
] as const;
const CATEGORY_ORDER = ['Documents', 'Clothes', 'Toiletries', 'Health', 'Electronics', 'Gear', 'Other', 'To do'];
const LAYOUT = LinearTransition.duration(220);

type Props = { trip: Trip; myId: string; members: TripMember[] };
type Row = {
  key: string;
  text: string;
  quantity: number;
  category: string | null;
  checked: boolean;
  mayTick: boolean;
  who?: string | null;
  item?: api.ChecklistItem;
};

/**
 * The trip's packing list: an "add an item" field at the top and the Essentials checklist right
 * below. Until someone ticks or adds something, Essentials is only a preview; the first change
 * saves the list (shared with the trip for the owner and editors, your own for viewers).
 * Everything else (more ready-made items, unticking, a private list) is in the ⋯ menu.
 */
export function PackingTab({ trip, myId, members }: Props) {
  const [lists, setLists] = useState<api.Checklist[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);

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
  if (lists.length === 0) return <StarterList trip={trip} onCreated={(list) => setLists([list])} />;

  // Shared lists first, then personal ones.
  const ordered = [...lists].sort((a, b) => Number(a.personal) - Number(b.personal));
  return (
    <View style={styles.gap}>
      {ordered.map((list, index) => (
        <Animated.View key={list.id} entering={FadeInDown.delay(index * 70).duration(300)} layout={LAYOUT}>
          <ListCard
            trip={trip}
            list={list}
            myId={myId}
            members={members}
            hasPrivate={lists.some((l) => l.personal)}
            onChange={replace}
            onDelete={() => remove(list.id)}
            onAdded={(added) => setLists((all) => [...(all ?? []), added])}
          />
        </Animated.View>
      ))}
    </View>
  );
}

/** No list yet: the add field and the Essentials preview. The first tick or new item saves the list. */
function StarterList({ trip, onCreated }: { trip: Trip; onCreated: (list: api.Checklist) => void }) {
  const [essentials, setEssentials] = useState<api.ChecklistTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const personal = trip.role === 'viewer';

  useEffect(() => {
    let active = true;
    api.listTemplates().then(
      (templates) => { if (active) setEssentials(templates.find((t) => t.id === 'essentials') ?? null); },
      (cause) => { if (active) setError(errorMessage(cause)); },
    );
    return () => { active = false; };
  }, []);

  /** Saves the list with Essentials, then applies the first change to it. */
  async function start(change: (list: api.Checklist) => Promise<api.Checklist>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const list = await api.createChecklist(trip.id, { personal, templates: ['essentials'] });
      onCreated(await change(list).catch(() => list));
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  const rows: Row[] = (essentials?.items ?? []).map((item, index) => ({
    key: `essential-${index}`, text: item.text, quantity: item.quantity ?? 1, category: item.category, checked: false, mayTick: !busy,
  }));
  return (
    <Card style={styles.card}>
      <Header title="Packing list" subtitle={personal ? '🔒 Only you can see your list' : 'Shared with everyone in the trip'} />
      <AddItem label="Packing list" busy={busy} onAdd={(text) => void start((list) => api.addItems(list.id, [{ text }]))} />
      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      {essentials ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">Our essentials. Tick what you’ve packed; long press an item later to remove it.</ThemedText>
          <Groups
            rows={rows}
            onTick={(row) => void start(async (list) => {
              const item = list.items.find((i) => i.text === row.text && !i.checked);
              return item ? api.updateItem(list.id, item.id, { checked: true }) : list;
            })}
          />
        </>
      ) : !error ? <ActivityIndicator /> : null}
    </Card>
  );
}

function ListCard({ trip, list, myId, members, hasPrivate, onChange, onDelete, onAdded }: {
  trip: Trip;
  list: api.Checklist;
  myId: string;
  members: TripMember[];
  hasPrivate: boolean;
  onChange: (list: api.Checklist) => void;
  onDelete: () => void;
  onAdded: (list: api.Checklist) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const done = list.items.filter((item) => item.checked).length;
  const total = list.items.length;
  const noun = list.kind === 'todo' ? 'done' : 'packed';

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

  function menu() {
    showAlert(list.title, undefined, [
      { text: 'Add ready-made items…', onPress: chooseTemplate },
      ...(done > 0 ? [{ text: 'Untick everything', onPress: () => void run(() => api.resetChecklist(list.id)) }] : []),
      ...(!list.personal && !hasPrivate ? [{ text: 'Start a private list', onPress: () => void startPrivate() }] : []),
      {
        text: 'Delete list', style: 'destructive' as const, onPress: () => showAlert('Delete this list?', 'Its items will be deleted too.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => void run(async () => { await api.deleteChecklist(list.id); onDelete(); }) },
        ]),
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  function chooseTemplate() {
    showAlert('Add ready-made items', 'Only items that aren’t on your list yet are added.', [
      ...EXTRAS.map((extra) => ({ text: extra.label, onPress: () => void run(() => api.addTemplate(list.id, extra.id)) })),
      { text: '🧳 Essentials', onPress: () => void run(() => api.addTemplate(list.id, 'essentials')) },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  async function startPrivate() {
    try {
      onAdded(await api.createChecklist(trip.id, { personal: true, title: 'My own list' }));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  function confirmDelete(item: api.ChecklistItem) {
    showAlert(`Remove “${item.text}”?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void run(() => api.deleteItem(list.id, item.id)) },
    ]);
  }

  const rows: Row[] = list.items.map((item) => ({
    key: item.id, text: item.text, quantity: item.quantity, category: item.category, checked: item.checked, item,
    mayTick: list.can_edit || item.assigned_to === myId,
    who: item.assigned_to ? memberName(members.find((m) => m.user_id === item.assigned_to), myId) : null,
  }));

  return (
    <Card style={styles.card}>
      <Header
        title={list.title}
        subtitle={`${list.personal ? '🔒 Only you · ' : ''}${done} of ${total} ${noun}`}
        action={list.can_edit ? <IconButton icon="more" label={`More options for ${list.title}`} size={36} onPress={menu} /> : null}
      />
      {list.can_edit ? <AddItem label={list.title} onAdd={(text) => void run(() => api.addItems(list.id, [{ text }]))} /> : null}
      {total > 0 ? <ProgressBar value={done / total} label={`${done} of ${total} ${noun}`} /> : null}
      {done === total && total > 0 ? (
        <Animated.View entering={FadeIn}><ThemedText type="smallBold" themeColor="primary">All packed. Have a great trip! ✈️</ThemedText></Animated.View>
      ) : null}
      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      {total === 0 ? <ThemedText type="small" themeColor="textSecondary">Nothing here yet. Add your first item above.</ThemedText> : null}
      <Groups
        rows={rows}
        onTick={(row) => { if (row.item) tick(row.item); }}
        onLongPress={list.can_edit ? (row) => { if (row.item) confirmDelete(row.item); } : undefined}
      />
    </Card>
  );
}

function Header({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{subtitle}</ThemedText>
      </View>
      {action}
    </View>
  );
}

/** The "add an item" field, always first. */
function AddItem({ label, onAdd, busy = false }: { label: string; onAdd: (text: string) => void; busy?: boolean }) {
  const theme = useTheme();
  const [text, setText] = useState('');
  function add() {
    const value = text.trim();
    if (!value || busy) return;
    setText('');
    onAdd(value);
  }
  return (
    <View style={[styles.addRow, { borderColor: theme.primary, backgroundColor: theme.background }]}>
      <TextInput
        accessibilityLabel={`Add an item to ${label}`}
        placeholder="Add an item, e.g. Sunglasses"
        placeholderTextColor={theme.textSecondary}
        value={text}
        onChangeText={setText}
        onSubmitEditing={add}
        submitBehavior="submit"
        returnKeyType="done"
        maxLength={200}
        editable={!busy}
        style={[styles.input, { color: theme.text }]}
      />
      {busy ? <ActivityIndicator color={theme.primary} /> : <IconButton icon="add" label="Add item" size={36} variant="primary" onPress={add} />}
    </View>
  );
}

/** Items grouped by category in a sensible order; they fade in and out and slide into place. */
function Groups({ rows, onTick, onLongPress }: { rows: Row[]; onTick: (row: Row) => void; onLongPress?: (row: Row) => void }) {
  const theme = useTheme();
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = row.category ?? 'Other';
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const ordered = [...groups].sort(([a], [b]) => {
    const ia = CATEGORY_ORDER.indexOf(a);
    const ib = CATEGORY_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
  return (
    <>
      {ordered.map(([category, items]) => (
        <Animated.View key={category} style={styles.group} layout={LAYOUT}>
          <ThemedText type="smallBold" themeColor="textSecondary">{category.toUpperCase()}</ThemedText>
          {items.map((row) => (
            <Animated.View key={row.key} entering={FadeIn.duration(250)} exiting={FadeOut.duration(180)} layout={LAYOUT}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: row.checked, disabled: !row.mayTick }}
                accessibilityHint={onLongPress ? 'Long press to remove' : undefined}
                disabled={!row.mayTick}
                onPress={() => onTick(row)}
                onLongPress={onLongPress ? () => onLongPress(row) : undefined}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
                <View style={[styles.box, { borderColor: row.checked ? theme.primary : theme.border, backgroundColor: row.checked ? theme.primary : 'transparent' }]}>
                  {row.checked ? <Animated.View entering={FadeIn.duration(150)}><AppIcon name="check" color={theme.onPrimary} size={14} /></Animated.View> : null}
                </View>
                <ThemedText style={[styles.flex, row.checked && { textDecorationLine: 'line-through', color: theme.textSecondary }]}>
                  {row.text}{row.quantity > 1 ? <ThemedText themeColor="textSecondary"> ×{row.quantity}</ThemedText> : null}
                </ThemedText>
                {row.who ? <ThemedText type="small" themeColor="primary">{row.who}</ThemedText> : null}
              </Pressable>
            </Animated.View>
          ))}
        </Animated.View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  gap: { gap: Spacing.three },
  loading: { marginTop: Spacing.four },
  card: { gap: Spacing.three, padding: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  group: { gap: Spacing.one },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1.5, borderRadius: Radius.pill, paddingLeft: Spacing.three, paddingRight: Spacing.one, minHeight: 52 },
  input: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
});
