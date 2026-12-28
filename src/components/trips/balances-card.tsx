import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { errorMessage, useTravelData } from '@/data/travel-store';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { getBalances, recordSettlement } from '@/services/expenses';
import type { Trip } from '@/types/models';
import { formatMoney } from '@/utils/format';
import { showAlert } from '@/lib/alert';

const nameOf = (email: string | null, id: string, myId: string) => (id === myId ? 'You' : email ? email.split('@')[0] : 'Someone');

/**
 * Who owes whom in a shared trip, in the trip currency, with suggested paybacks ("Settle up").
 * Recording a payback changes balances but not what the trip cost.
 */
export function BalancesCard({ trip, myId, version }: { trip: Trip; myId: string; version: string }) {
  const theme = useTheme();
  const travel = useTravelData();
  const balances = useRequest(`balances-${trip.id}-${version}`, () => getBalances(trip.id));
  const [busy, setBusy] = useState<string | null>(null);
  const data = balances.data;
  if (!data || data.members.length < 2) return null; // only for trips shared with others

  function confirm(from: string, to: string, amount: number, fromName: string, toName: string) {
    showAlert('Record this payment?', `${fromName} paid ${toName} ${formatMoney(amount, data!.currency)}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Record', onPress: async () => {
          setBusy(`${from}-${to}`);
          try {
            await recordSettlement(trip.id, { from_user_id: from, to_user_id: to, amount, currency: data!.currency });
            await travel.reload(); // the payback shows in the list and the balances reload
          } catch (cause) {
            showAlert('Payment', errorMessage(cause));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  return (
    <Card style={styles.card}>
      <ThemedText style={styles.title}>Balances</ThemedText>
      {data.members.map((m) => {
        const name = nameOf(m.email, m.user_id, myId);
        const owed = m.balance > 0.004;
        const owes = m.balance < -0.004;
        return (
          <View key={m.user_id} style={styles.row} accessible accessibilityLabel={`${name}: paid ${formatMoney(m.paid, data.currency)}, ${owed ? `is owed ${formatMoney(m.balance, data.currency)}` : owes ? `owes ${formatMoney(-m.balance, data.currency)}` : 'settled'}`}>
            <View style={styles.flex}>
              <ThemedText type="smallBold">{name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Paid {formatMoney(m.paid, data.currency)} · share {formatMoney(m.share, data.currency)}</ThemedText>
            </View>
            <ThemedText type="smallBold" style={{ color: owed ? theme.primary : owes ? theme.visited : theme.textSecondary }}>
              {owed ? `+${formatMoney(m.balance, data.currency)}` : owes ? `−${formatMoney(-m.balance, data.currency)}` : 'Settled'}
            </ThemedText>
          </View>
        );
      })}
      {data.settle_up.length ? (
        <View style={styles.settle}>
          <ThemedText type="smallBold" themeColor="textSecondary">SETTLE UP</ThemedText>
          {data.settle_up.map((p) => {
            const from = nameOf(p.from_email, p.from_user_id, myId);
            const to = nameOf(p.to_email, p.to_user_id, myId);
            // Viewers may record only payments they make or receive.
            const allowed = trip.role !== 'viewer' || p.from_user_id === myId || p.to_user_id === myId;
            return (
              <View key={`${p.from_user_id}-${p.to_user_id}`} style={styles.payment}>
                <ThemedText style={styles.flex}>{from} → {to}: <ThemedText type="smallBold">{formatMoney(p.amount, data.currency)}</ThemedText></ThemedText>
                {allowed ? (
                  <ActionButton secondary label="Paid" loading={busy === `${p.from_user_id}-${p.to_user_id}`}
                    onPress={() => confirm(p.from_user_id, p.to_user_id, p.amount, from, to)} />
                ) : null}
              </View>
            );
          })}
        </View>
      ) : <ThemedText type="small" themeColor="textSecondary">Everyone is settled up. 🎉</ThemedText>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  flex: { flex: 1 },
  settle: { gap: Spacing.two, marginTop: Spacing.two },
  payment: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
