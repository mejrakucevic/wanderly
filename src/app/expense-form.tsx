import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { ChipGroup } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { FormGone } from '@/components/ui/form-gone';
import { FormSheet } from '@/components/ui/form-sheet';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage, expenseActions, useTravelData } from '@/data/travel-store';
import { useRequest } from '@/hooks/use-request';
import { useDirty } from '@/hooks/use-dirty';
import { useTheme } from '@/hooks/use-theme';
import { dateInRange, parseAmount } from '@/utils/validate';
import { memberName, useTripMembers } from '@/hooks/use-trip-members';
import { useAuth } from '@/providers/auth-provider';
import { EXPENSE_CATEGORIES, getRate, type ExpenseCategory, type ExpenseInput, type Share, type Split } from '@/services/expenses';
import { parseISODate, todayISO } from '@/utils/format';
import { goBack } from '@/utils/navigation';
import { showAlert } from '@/lib/alert';

const CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
type SplitKind = 'none' | 'equal' | 'exact' | 'percent';
const SPLIT_OPTIONS = [
  { value: 'none', label: 'Only the payer' },
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Exact amounts' },
  { value: 'percent', label: 'Percent' },
] as const;
const toNumber = (text: string) => Number(text.replace(',', '.'));

function ExpenseForm() {
  const { id, tripId } = useLocalSearchParams<{ id?: string; tripId?: string }>();
  const { trips, expenses } = useTravelData();
  const existing = expenses.find((e) => e.id === id);
  const existingCategory = existing?.category;
  const existingSplit = existing?.split_type;
  // Read optional values outside callbacks: the React Compiler turns `x?.id` inside them into `x.id`.
  const tripOfExpense = existing?.trip_id ?? tripId;
  const trip = trips.find((t) => t.id === tripOfExpense);
  const isEdit = Boolean(existing);
  const version = existing?.updated_at;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState<ExpenseCategory>(
    EXPENSE_CATEGORIES.find((c) => c === existingCategory) ?? 'food',
  );
  const [date, setDate] = useState(() => {
    if (existing) return existing.expense_date;
    const today = todayISO();
    if (!trip) return today;
    return today < trip.start_date ? trip.start_date : today > trip.end_date ? trip.end_date : today;
  });
  const theme = useTheme();
  const myId = useAuth().session?.user.id ?? '';
  const { members } = useTripMembers(trip?.id);
  const existingShares = (Array.isArray(existing?.shares) ? existing.shares : []) as Share[];
  const [payer, setPayer] = useState(existing?.paid_by ?? existing?.user_id ?? myId);
  // An expense whose only share is the payer's is "only the payer".
  const [splitKind, setSplitKind] = useState<SplitKind>(() => {
    if (!existing || existingShares.length === 0) return 'none';
    if (existingShares.length === 1 && existingShares[0].user_id === (existing.paid_by ?? existing.user_id)) return 'none';
    return (existing.split_type as SplitKind) ?? 'equal';
  });
  const [chosen, setChosen] = useState<string[]>(existingShares.map((s) => s.user_id));
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(existingShares.map((s) => [s.user_id, String(existingSplit === 'percent' ? s.percent ?? '' : s.amount)])));
  const [currency, setCurrency] = useState(existing?.currency ?? trip?.currency ?? 'EUR');
  const [manualRate, setManualRate] = useState(existing?.fx_source === 'manual' && existing.fx_rate ? String(existing.fx_rate) : '');
  const tripCurrency = trip?.currency ?? 'EUR';
  const foreign = /^[A-Z]{3}$/.test(currency) && currency !== tripCurrency;
  const rate = useRequest(foreign ? `${currency}-${tripCurrency}-${date}` : null, () => getRate(currency, tripCurrency, date));
  // Everyone in the trip is part of an equal split unless taken out.
  const people = members.map((m) => m.user_id);
  const inSplit = chosen.length ? chosen : people;
  const [errors, setErrors] = useState<{ title?: string; amount?: string; date?: string; split?: string; currency?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const dirty = useDirty({ title, amount, category, date, payer, splitKind, chosen, values, currency, manualRate });

  const backToTrip = () => goBack(trip ? { pathname: '/trip/[id]', params: { id: trip.id } } : '/trips');

  async function save() {
    if (!trip || saving || trip.role === 'viewer') return;
    const next: typeof errors = {};
    const code = /^[A-Z]{3}$/.test(currency) ? currency : undefined;
    const parsed = parseAmount(amount, { currency: code, max: 10_000_000, allowZero: false });
    const value = parsed.value ?? 0;
    if (!title.trim()) next.title = 'What was it for?';
    if (parsed.error) next.amount = parsed.error;
    else if (parsed.value === null) next.amount = 'Enter the amount.';
    if (!parseISODate(date)) next.date = 'Choose a date.';
    else if (!dateInRange(date)) next.date = 'Check the year: use a date between 1900 and 2100.';
    if (!/^[A-Z]{3}$/.test(currency)) next.currency = 'Use a 3-letter code, e.g. EUR, BAM or USD.';
    let split: Split = { type: 'equal', user_ids: [payer] };
    if (splitKind === 'equal') {
      if (!inSplit.length) next.split = 'Choose who shares it.';
      split = { type: 'equal', user_ids: inSplit };
    } else if (splitKind === 'exact' || splitKind === 'percent') {
      const typed = people.map((id) => ({ id, text: (values[id] ?? '').trim() })).filter((e) => e.text !== '');
      // A typo like "-5" or "5e" used to be skipped without a word; now it is pointed out.
      if (typed.some((e) => !/^\d+([.,]\d+)?$/.test(e.text))) next.split = 'Use plain numbers like 12.50 for each person.';
      const entries = typed.map((e) => ({ id: e.id, value: toNumber(e.text) })).filter((e) => Number.isFinite(e.value) && e.value > 0);
      const sum = entries.reduce((a, e) => a + e.value, 0);
      if (splitKind === 'exact' && Math.abs(sum - value) > 0.005) next.split = `The amounts add up to ${sum.toFixed(2)}, not ${value.toFixed(2)}.`;
      if (splitKind === 'percent' && Math.abs(sum - 100) > 0.001) next.split = `The percentages add up to ${sum}, not 100.`;
      split = splitKind === 'exact'
        ? { type: 'exact', shares: entries.map((e) => ({ user_id: e.id, amount: e.value })) }
        : { type: 'percent', shares: entries.map((e) => ({ user_id: e.id, percent: e.value })) };
    }
    const typedRate = toNumber(manualRate);
    if (foreign && manualRate.trim() && !(Number.isFinite(typedRate) && typedRate > 0 && typedRate <= 1_000_000)) {
      next.currency = 'The exchange rate must be a number above 0, like 1.95.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const input: ExpenseInput = {
      title: title.trim(), amount: value, category, expense_date: date,
      currency, paid_by: payer, split,
      ...(foreign && manualRate.trim() && typedRate > 0 ? { exchange_rate: typedRate } : {}),
    };
    setSaving(true);
    setSaveError(null);
    try {
      if (existing) await expenseActions.update(existing.id, input, version);
      else await expenseActions.create({ ...input, trip_id: trip.id });
      backToTrip();
    } catch (cause) {
      setSaveError(errorMessage(cause));
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!existing) return;
    showAlert('Delete this spending?', `“${existing.title}” will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setSaving(true);
          try {
            await expenseActions.remove(existing.id);
            backToTrip();
          } catch (cause) {
            setSaveError(errorMessage(cause));
            setSaving(false);
          }
        },
      },
    ]);
  }

  return (
    <FormSheet
      title={isEdit ? 'Edit spending' : 'Log spending'}
      saveLabel={isEdit ? 'Save' : 'Add'}
      onSave={save}
      saving={saving}
      dirty={dirty}
      error={!trip ? 'This trip no longer exists.' : trip.role === 'viewer' ? 'You can view this trip but not change it.' : saveError}>
      {trip ? <ThemedText themeColor="textSecondary">For {trip.title}</ThemedText> : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField label="Amount" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" error={errors.amount} autoFocus={!isEdit} />
        </View>
        <View style={styles.currency}>
          <TextField label="Currency" value={currency} onChangeText={(text) => setCurrency(text.toUpperCase())} autoCapitalize="characters" maxLength={3} error={errors.currency} />
        </View>
      </View>
      {foreign ? (
        <View style={[styles.box, { backgroundColor: theme.accent }]}>
          <ThemedText type="small">
            {rate.data
              ? `1 ${currency} = ${rate.data.rate.toFixed(4)} ${tripCurrency} (${rate.data.source === 'peg' ? 'fixed peg' : `rate of ${rate.data.rate_date}`})`
              : rate.error ? `${rate.error}` : 'Looking up the exchange rate…'}
          </ThemedText>
          <TextField label={`Your rate (${tripCurrency} for 1 ${currency})`} value={manualRate} onChangeText={setManualRate} placeholder={rate.data ? rate.data.rate.toFixed(4) : 'e.g. your card’s rate'} keyboardType="decimal-pad" hint="Optional: leave empty to use the rate above" />
        </View>
      ) : null}
      <TextField label="Description" value={title} onChangeText={setTitle} placeholder="Dinner by the harbour" error={errors.title} maxLength={150} />
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Category</ThemedText>
        <ChipGroup label="Category" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      </View>
      <DateField label="Date" value={date} onChange={setDate} error={errors.date} />
      {members.length > 0 ? (
        <View style={{ gap: Spacing.two }}>
          <ThemedText type="smallBold">Paid by</ThemedText>
          <ChipGroup label="Paid by" options={members.map((m) => ({ value: m.user_id, label: memberName(m, myId) }))} value={payer} onChange={setPayer} />
        </View>
      ) : null}
      {members.length > 1 ? (
        <View style={{ gap: Spacing.two }}>
          <ThemedText type="smallBold">Split</ThemedText>
          <ChipGroup label="Split" options={SPLIT_OPTIONS} value={splitKind} onChange={setSplitKind} />
          {splitKind === 'equal' ? members.map((m) => {
            const on = inSplit.includes(m.user_id);
            return (
              <ChipToggle
                key={m.user_id}
                label={memberName(m, myId)}
                on={on}
                onPress={() => setChosen(on ? inSplit.filter((id) => id !== m.user_id) : [...inSplit, m.user_id])}
              />
            );
          }) : null}
          {splitKind === 'exact' || splitKind === 'percent' ? members.map((m) => (
            <View key={m.user_id} style={styles.shareRow}>
              <ThemedText style={styles.flex}>{memberName(m, myId)}</ThemedText>
              <TextInput
                accessibilityLabel={`${memberName(m, myId)} ${splitKind === 'exact' ? `amount in ${currency}` : 'percent'}`}
                value={values[m.user_id] ?? ''}
                onChangeText={(text) => setValues((all) => ({ ...all, [m.user_id]: text }))}
                placeholder={splitKind === 'exact' ? '0.00' : '0'}
                placeholderTextColor={theme.textSecondary}
                keyboardType="decimal-pad"
                style={[styles.shareInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
              />
              <ThemedText themeColor="textSecondary">{splitKind === 'exact' ? currency : '%'}</ThemedText>
            </View>
          )) : null}
          {errors.split ? <ThemedText type="small" themeColor="danger">{errors.split}</ThemedText> : null}
          {splitKind === 'equal' ? <ThemedText type="small" themeColor="textSecondary">Split in whole cents, so it always adds up exactly.</ThemedText> : null}
        </View>
      ) : null}
      {isEdit ? <ActionButton secondary label="Delete" onPress={confirmDelete} disabled={saving} /> : null}
    </FormSheet>
  );
}

/** A person in an equal split: tap to take them out or put them back. */
function ChipToggle({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return <ActionButton secondary={!on} label={`${on ? '✓ ' : ''}${label}`} onPress={onPress} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.three },
  flex: { flex: 1 },
  currency: { width: 110 },
  box: { borderRadius: Radius.small, padding: Spacing.three, gap: Spacing.two },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  shareInput: { width: 96, borderWidth: 1, borderRadius: Radius.small, paddingHorizontal: Spacing.two, paddingVertical: Spacing.two, fontSize: 16, textAlign: 'right' },
});

/** Editing waits until the expense is loaded, and says so when it is gone. */
export default function ExpenseFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { expenses, isLoading } = useTravelData();
  if (id && !expenses.some((item) => item.id === id)) return <FormGone title="Edit spending" what="expense" loading={isLoading} />;
  return <ExpenseForm />;
}
