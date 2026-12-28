import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { SectionHeader } from '@/components/ui/section-header';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import * as api from '@/services/share-links';
import type { Trip } from '@/types/models';
import { formatDate } from '@/utils/format';
import { showAlert } from '@/lib/alert';

const EXPIRY = [
  { value: 'never', label: 'No end date' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '365', label: '1 year' },
] as const;
type Expiry = (typeof EXPIRY)[number]['value'];

/**
 * "Follow my trip": read-only links for people without an account (owner only). A visitor sees the
 * trip, and the plan and public diary entries when the link allows it; never costs, spending,
 * members or private entries. The secret link is shown once, right after creating it.
 */
export function ShareLinks({ trip }: { trip: Trip }) {
  const theme = useTheme();
  const [links, setLinks] = useState<api.ShareLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [showPlan, setShowPlan] = useState(true);
  const [showDiary, setShowDiary] = useState(false);
  const [expiry, setExpiry] = useState<Expiry>('never');
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<{ id: string; url: string } | null>(null);

  useEffect(() => {
    let active = true;
    api.listShareLinks(trip.id).then(
      (rows) => { if (active) setLinks(rows); },
      (cause) => { if (active) setError(errorMessage(cause)); },
    );
    return () => { active = false; };
  }, [trip.id]);

  async function create() {
    setCreating(true);
    setError(null);
    try {
      const { token, ...link } = await api.createShareLink(trip.id, {
        label: label.trim() || null, show_plan: showPlan, show_diary: showDiary,
        ...(expiry === 'never' ? {} : { expires_in_days: Number(expiry) }),
      });
      setLinks((all) => [link, ...(all ?? [])]);
      setFresh({ id: link.id, url: api.shareLinkUrl(token) });
      setLabel('');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setCreating(false);
    }
  }

  async function toggle(link: api.ShareLink, change: { show_plan?: boolean; show_diary?: boolean }) {
    setLinks((all) => (all ?? []).map((l) => (l.id === link.id ? { ...l, ...change } : l))); // feels instant
    try {
      const updated = await api.updateShareLink(trip.id, link.id, change);
      setLinks((all) => (all ?? []).map((l) => (l.id === link.id ? updated : l)));
    } catch (cause) {
      setLinks((all) => (all ?? []).map((l) => (l.id === link.id ? link : l)));
      setError(errorMessage(cause));
    }
  }

  function revoke(link: api.ShareLink) {
    showAlert('Turn off this link?', 'It stops working immediately for everyone who has it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Turn off', style: 'destructive', onPress: async () => {
          try {
            await api.revokeShareLink(trip.id, link.id);
            setLinks((all) => (all ?? []).filter((l) => l.id !== link.id));
            if (fresh?.id === link.id) setFresh(null);
          } catch (cause) {
            setError(errorMessage(cause));
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.section}>
      <SectionHeader title="Public links" detail="Let family and friends follow your trip without an account. They never see costs, spending, people or private entries." />
      {error ? <ThemedText accessibilityRole="alert" themeColor="danger">{error}</ThemedText> : null}

      <Card style={styles.card}>
        <TextField label="Name for this link" value={label} onChangeText={setLabel} placeholder="e.g. Family" maxLength={100} hint="Optional, only you see it" />
        <ToggleRow label="Show the plan" value={showPlan} onChange={setShowPlan} />
        <ToggleRow label="Show public diary entries" value={showDiary} onChange={setShowDiary} />
        <ThemedText type="smallBold">Works for</ThemedText>
        <ChipGroup label="Link expiry" options={EXPIRY} value={expiry} onChange={setExpiry} />
        <ActionButton label="Create public link" loading={creating} onPress={() => void create()} />
      </Card>

      {fresh ? (
        <Animated.View entering={FadeInDown.duration(250)}>
          <Card raised style={[styles.card, { borderColor: theme.primary }]}>
            <ThemedText type="smallBold">Your public link</ThemedText>
            <ThemedText selectable type="small" style={[styles.url, { backgroundColor: theme.accent }]}>{fresh.url}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">Copy or share it now: for your safety it can’t be shown again.</ThemedText>
            <ActionButton label="Share link" onPress={() => void Share.share({ message: `Follow my trip “${trip.title}”: ${fresh.url}` }).catch(() => {})} />
          </Card>
        </Animated.View>
      ) : null}

      {(links ?? []).map((link) => (
        <Card key={link.id} style={styles.card}>
          <View style={styles.row}>
            <AppIcon name="link" color={theme.primary} size={18} />
            <View style={styles.flex}>
              <ThemedText type="smallBold">{link.label || 'Public link'}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {link.view_count} view{link.view_count === 1 ? '' : 's'}
                {link.last_viewed_at ? ` · last ${formatDate(link.last_viewed_at.slice(0, 10), { day: 'numeric', month: 'short' })}` : ''}
                {link.expires_at ? ` · until ${formatDate(link.expires_at.slice(0, 10), { day: 'numeric', month: 'short' })}` : ''}
              </ThemedText>
            </View>
            <IconButton icon="close" label="Turn off this link" size={36} onPress={() => revoke(link)} />
          </View>
          <ToggleRow label="Plan" value={link.show_plan} onChange={(value) => void toggle(link, { show_plan: value })} />
          <ToggleRow label="Public diary entries" value={link.show_diary} onChange={(value) => void toggle(link, { show_diary: value })} />
        </Card>
      ))}
    </View>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={styles.toggle}>
      <ThemedText style={styles.flex}>{label}</ThemedText>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.primary, false: theme.border }} thumbColor="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
  card: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  url: { borderRadius: Radius.small, padding: Spacing.two },
});
