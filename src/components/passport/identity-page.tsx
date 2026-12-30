import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useProfile } from '@/data/profile-store';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { formatDate } from '@/utils/format';

/** The passport's data page: your photo (or initial), name, email and travel totals. */
export function IdentityPage({ countries, continents, cities }: { countries: number; continents: number; cities: number }) {
  const theme = useTheme();
  const { profile } = useProfile();
  const user = useAuth().session?.user;
  const email = user?.email ?? '';
  const name = profile?.full_name || profile?.username || email.split('@')[0] || 'Traveller';
  const since = (profile?.created_at ?? user?.created_at ?? '').slice(0, 10);
  // A playful "machine-readable zone" like the bottom of a real passport (two lines of 30).
  const mrzName = name.toUpperCase().replace(/[^A-Z]/g, '<');
  const mrz = [
    `P<WND${mrzName}`.padEnd(30, '<').slice(0, 30),
    `${(user?.id ?? '').replace(/-/g, '').slice(0, 9).toUpperCase()}<${String(countries).padStart(3, '0')}<WANDERLY`.padEnd(30, '<').slice(0, 30),
  ];

  return (
    <View style={[styles.page, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={[styles.band, { backgroundColor: theme.passport }]}>
        <ThemedText style={[styles.kicker, { color: theme.gold }]}>WANDERLY · PASSPORT</ThemedText>
        <ThemedText style={[styles.kicker, { color: theme.gold }]}>{(user?.id ?? '').slice(0, 8).toUpperCase()}</ThemedText>
      </View>
      <View style={styles.row}>
        <View style={[styles.photo, { borderColor: theme.gold }]}>
          <UserAvatar size={64} ring={false} />
        </View>
        <View style={styles.fields}>
          <Field label="Name" value={name} />
          <Field label="Email" value={email} />
          {since ? <Field label="Traveller since" value={formatDate(since, { month: 'short', year: 'numeric' })} /> : null}
        </View>
      </View>
      <View style={[styles.totals, { borderTopColor: theme.border }]}>
        <Field label="Countries" value={String(countries)} accent={theme.visited} />
        <Field label="Cities" value={String(cities)} accent={theme.text} />
        <Field label="Continents" value={String(continents)} accent={theme.primary} />
      </View>
      <View style={[styles.mrzBox, { backgroundColor: theme.background }]}>
        {mrz.map((line) => (
          <ThemedText key={line} style={[styles.mrz, { color: theme.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit>{line}</ThemedText>
        ))}
      </View>
    </View>
  );
}

function Field({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <View style={accent ? styles.total : undefined}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.label} numberOfLines={1}>{label.toUpperCase()}</ThemedText>
      <ThemedText numberOfLines={1} style={[styles.value, accent ? { color: accent, fontSize: 22, lineHeight: 28 } : null]}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { borderRadius: Radius.card, borderWidth: 1, overflow: 'hidden', gap: Spacing.three, paddingBottom: Spacing.three },
  band: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.two + 2 },
  kicker: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 2 },
  row: { flexDirection: 'row', gap: Spacing.three, paddingHorizontal: Spacing.four },
  photo: { borderWidth: 2, borderRadius: 36, padding: 2, alignSelf: 'flex-start' },
  fields: { flex: 1, gap: Spacing.two },
  totals: { flexDirection: 'row', marginHorizontal: Spacing.four, paddingTop: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth },
  total: { flex: 1 },
  label: { fontSize: 10, lineHeight: 14, letterSpacing: 1.5 },
  value: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  mrzBox: { marginHorizontal: Spacing.three, borderRadius: Radius.small, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  mrz: { fontFamily: Fonts.mono, fontSize: 12, lineHeight: 18, letterSpacing: 1 },
});
