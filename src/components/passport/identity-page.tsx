import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useProfile } from '@/data/profile-store';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { formatDate } from '@/utils/format';

/** The passport's data page: your photo (or initial), name, email and travel totals. */
export function IdentityPage({ countries, continents }: { countries: number; continents: number }) {
  const theme = useTheme();
  const { profile } = useProfile();
  const user = useAuth().session?.user;
  const email = user?.email ?? '';
  const name = profile?.full_name || profile?.username || email.split('@')[0] || 'Traveller';
  const since = (profile?.created_at ?? user?.created_at ?? '').slice(0, 10);
  // A playful "machine-readable zone" like the bottom of a real passport.
  const mrz = `P<WND<${name.toUpperCase().replace(/[^A-Z]/g, '<')}`.padEnd(36, '<').slice(0, 36);

  return (
    <View style={[styles.page, { backgroundColor: theme.backgroundElement, borderColor: theme.gold }]}>
      <View style={styles.header}>
        <ThemedText style={[styles.kicker, { color: theme.gold }]}>WANDERLY PASSPORT</ThemedText>
        <ThemedText style={[styles.kicker, { color: theme.gold }]}>No. {(user?.id ?? '').slice(0, 8).toUpperCase()}</ThemedText>
      </View>
      <View style={styles.row}>
        <View style={[styles.photo, { borderColor: theme.gold }]}>
          <UserAvatar size={96} ring={false} />
        </View>
        <View style={styles.fields}>
          <Field label="Name" value={name} />
          <Field label="Email" value={email} />
          {since ? <Field label="Traveller since" value={formatDate(since, { month: 'long', year: 'numeric' })} /> : null}
          <View style={styles.pair}>
            <Field label="Countries" value={String(countries)} />
            <Field label="Continents" value={String(continents)} />
          </View>
        </View>
      </View>
      <ThemedText style={[styles.mrz, { color: theme.textSecondary }]} numberOfLines={1}>{mrz}</ThemedText>
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.label}>{label.toUpperCase()}</ThemedText>
      <ThemedText numberOfLines={1} style={styles.value}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { borderRadius: Radius.card, borderWidth: 1, padding: Spacing.four, gap: Spacing.three },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  kicker: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 2 },
  row: { flexDirection: 'row', gap: Spacing.three },
  photo: { borderWidth: 2, borderRadius: 52, padding: 2, alignSelf: 'flex-start' },
  fields: { flex: 1, gap: Spacing.two },
  pair: { flexDirection: 'row', gap: Spacing.four },
  field: { gap: 0 },
  label: { fontSize: 10, lineHeight: 14, letterSpacing: 1.5 },
  value: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  mrz: { fontFamily: Fonts.mono, fontSize: 12, letterSpacing: 1 },
});
