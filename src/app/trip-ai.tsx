import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextField } from '@/components/ui/text-field';
import { planCategory } from '@/constants/plan';
import { Radius, Spacing } from '@/constants/theme';
import { activityActions, errorMessage, useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { askAssistant, suggestPlan, type AiSuggestion, type ChatMessage } from '@/services/ai';
import type { Trip } from '@/types/models';
import { formatDate, formatMoney } from '@/utils/format';

type Mode = 'plan' | 'ask';

// Conversations stay while the app is open, so leaving the screen doesn't lose them.
const conversations = new Map<string, ChatMessage[]>();

export default function TripAiScreen() {
  const { tripId, mode: initialMode } = useLocalSearchParams<{ tripId: string; mode?: string }>();
  const { trips } = useTravelData();
  const trip = trips.find((t) => t.id === tripId);
  const canEdit = Boolean(trip && trip.role !== 'viewer');
  // The trip may still be loading, so the role decides the mode at render time.
  const [chosen, setMode] = useState<Mode | null>(initialMode === 'ask' || initialMode === 'plan' ? initialMode : null);
  const mode: Mode = canEdit ? chosen ?? 'plan' : 'ask';

  if (!trip) {
    return (
      <Screen title="AI assistant" showBack>
        <EmptyState icon="sparkles" title="Trip not found" description="Go back and open the trip again." />
      </Screen>
    );
  }
  return (
    <Screen title="AI assistant" eyebrow={trip.title} showBack>
      {canEdit ? (
        <SegmentedControl
          segments={[{ value: 'plan', label: 'Plan my trip' }, { value: 'ask', label: 'Ask' }] as const}
          value={mode}
          onChange={setMode}
        />
      ) : null}
      {mode === 'plan' && canEdit ? <PlanPanel trip={trip} /> : <ChatPanel trip={trip} canEdit={canEdit} />}
      <ThemedText type="small" themeColor="textSecondary" style={styles.notice}>
        Uses Google Gemini. Your trip details (destination, dates, budget, plan) are sent to Google, never your email or friends&apos; names. AI can be wrong: check prices and opening hours.
      </ThemedText>
    </Screen>
  );
}

function PlanPanel({ trip }: { trip: Trip }) {
  const [wishes, setWishes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ summary: string; items: AiSuggestion[] } | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(0);

  async function generate() {
    setLoading(true);
    setError(null);
    setAdded(0);
    try {
      const plan = await suggestPlan(trip.id, wishes.trim() || undefined);
      setResult(plan);
      setPicked(new Set(plan.items.map((_, index) => index)));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function addPicked() {
    if (!result) return;
    setAdding(true);
    setError(null);
    const chosen = result.items.filter((_, index) => picked.has(index));
    let count = 0;
    try {
      for (const item of chosen) {
        await activityActions.create({ trip_id: trip.id, ...item });
        count += 1;
      }
      setResult({ ...result, items: result.items.filter((_, index) => !picked.has(index)) });
      setPicked(new Set());
    } catch (cause) {
      setError(`Added ${count} of ${chosen.length}. ${errorMessage(cause)}`);
    } finally {
      setAdded((n) => n + count);
      setAdding(false);
    }
  }

  const toggle = (index: number) => setPicked((current) => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });

  return (
    <View style={styles.panel}>
      <TextField
        label="What would you like?"
        value={wishes}
        onChangeText={setWishes}
        placeholder="Museums, cheap food, a day trip to the coast…"
        multiline
        maxLength={1000}
        hint="Optional. The AI also sees your dates, budget and current plan."
      />
      <ActionButton label={result ? 'Suggest again' : 'Suggest a plan'} onPress={generate} loading={loading} disabled={adding} />
      {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}
      {added > 0 ? <ThemedText themeColor="primary">Added {added} {added === 1 ? 'item' : 'items'} to your plan.</ThemedText> : null}
      {result ? (
        <>
          {result.summary ? <ThemedText themeColor="textSecondary">{result.summary}</ThemedText> : null}
          {result.items.length ? (
            <>
              {result.items.map((item, index) => (
                <SuggestionRow key={`${item.activity_date}-${item.title}-${index}`} item={item} currency={trip.currency} selected={picked.has(index)} onPress={() => toggle(index)} />
              ))}
              <ActionButton
                label={picked.size ? `Add ${picked.size} to plan` : 'Pick items to add'}
                onPress={addPicked}
                loading={adding}
                disabled={!picked.size || loading}
              />
            </>
          ) : added === 0 ? <ThemedText themeColor="textSecondary">No suggestions this time. Try different wishes.</ThemedText> : null}
        </>
      ) : null}
    </View>
  );
}

function ChatPanel({ trip, canEdit }: { trip: Trip; canEdit: boolean }) {
  const theme = useTheme();
  const [messages, setMessages] = useState<ChatMessage[]>(() => conversations.get(trip.id) ?? []);
  const [proposals, setProposals] = useState<AiSuggestion[]>([]);
  const [addedTitles, setAddedTitles] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function remember(next: ChatMessage[]) {
    conversations.set(trip.id, next);
    setMessages(next);
  }

  async function send(text = draft) {
    const content = text.trim();
    if (!content || sending) return;
    const next = [...messages, { role: 'user' as const, content: content.slice(0, 2000) }];
    remember(next);
    setDraft('');
    setSending(true);
    setError(null);
    try {
      const answer = await askAssistant(trip.id, next);
      remember([...next, { role: 'assistant', content: answer.reply.slice(0, 2000) }]);
      setProposals(answer.proposals);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSending(false);
    }
  }

  async function addProposal(item: AiSuggestion) {
    try {
      await activityActions.create({ trip_id: trip.id, ...item });
      setAddedTitles((current) => new Set(current).add(item.title));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const ideas = canEdit
    ? ['What should we do on a rainy day?', 'Where can we eat cheaply?', 'Plan our first day']
    : ['What is the plan for tomorrow?', 'What should I pack?', 'Any local tips?'];

  return (
    <View style={styles.panel}>
      {messages.length === 0 ? (
        <View style={styles.ideas}>
          <ThemedText themeColor="textSecondary">Ask anything about {trip.destination || 'this trip'}: what to see, how to get around, what is in your plan.</ThemedText>
          {ideas.map((idea) => (
            <Pressable key={idea} accessibilityRole="button" onPress={() => send(idea)} style={[styles.idea, { borderColor: theme.border }]}>
              <ThemedText type="small" themeColor="primary">{idea}</ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}
      {messages.map((message, index) => {
        const mine = message.role === 'user';
        return (
          <View
            key={index}
            accessibilityLabel={`${mine ? 'You' : 'Assistant'}: ${message.content}`}
            style={[styles.bubble, mine
              ? [styles.mine, { backgroundColor: theme.primary }]
              : [styles.theirs, { backgroundColor: theme.backgroundElement }]]}>
            <ThemedText style={mine ? { color: theme.onPrimary } : undefined} selectable>{message.content}</ThemedText>
          </View>
        );
      })}
      {sending ? <ActivityIndicator color={theme.primary} accessibilityLabel="The assistant is answering" style={styles.theirs} /> : null}
      {proposals.length && !sending ? (
        <View style={styles.panel}>
          <ThemedText type="smallBold">Suggested for your plan</ThemedText>
          {proposals.map((item, index) => {
            const done = addedTitles.has(item.title);
            return (
              <SuggestionRow
                key={`${item.title}-${index}`}
                item={item}
                currency={trip.currency}
                selected={done}
                actionLabel={done ? 'Added' : 'Add'}
                onPress={done ? undefined : () => addProposal(item)}
              />
            );
          })}
        </View>
      ) : null}
      {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}
      <TextField
        label="Your question"
        value={draft}
        onChangeText={setDraft}
        placeholder="Ask about your trip…"
        multiline
        maxLength={2000}
        returnKeyType="send"
        submitBehavior="submit"
        onSubmitEditing={() => send()}
      />
      <View style={styles.row}>
        <View style={styles.flex}><ActionButton label="Send" onPress={() => send()} loading={sending} disabled={!draft.trim()} /></View>
        {messages.length ? (
          <View style={styles.flex}>
            <ActionButton secondary label="New chat" disabled={sending} onPress={() => { remember([]); setProposals([]); setError(null); }} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function SuggestionRow({ item, currency, selected, onPress, actionLabel }: {
  item: AiSuggestion; currency: string; selected: boolean; onPress?: () => void; actionLabel?: string;
}) {
  const theme = useTheme();
  const category = planCategory(item.category);
  const when = `${formatDate(item.activity_date, { weekday: 'short', day: 'numeric', month: 'short' })}${item.start_time ? ` · ${item.start_time}` : ''}`;
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${item.title}, ${category.title}, ${when}${actionLabel ? `. ${actionLabel}` : selected ? ', selected' : ', not selected'}`}
      style={[styles.suggestion, selected && !actionLabel ? { borderColor: theme.primary, borderWidth: 1 } : null]}>
      <AppIcon name={category.icon} color={theme.primary} />
      <View style={styles.flex}>
        <ThemedText type="smallBold">{item.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {when}{item.cost ? ` · about ${formatMoney(item.cost, currency)}` : ''}
        </ThemedText>
        {item.description ? <ThemedText type="small" themeColor="textSecondary">{item.description}</ThemedText> : null}
      </View>
      {actionLabel
        ? <ThemedText type="smallBold" themeColor={selected ? 'textSecondary' : 'primary'}>{actionLabel}</ThemedText>
        : <AppIcon name={selected ? 'check' : 'add'} color={selected ? theme.primary : theme.textSecondary} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { gap: Spacing.three },
  ideas: { gap: Spacing.two },
  idea: { borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, alignSelf: 'flex-start' },
  bubble: { borderRadius: Radius.small, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, maxWidth: '88%' },
  mine: { alignSelf: 'flex-end' },
  theirs: { alignSelf: 'flex-start' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  notice: { marginTop: Spacing.two },
});
