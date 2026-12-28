import { usePreventRemove } from 'expo-router';
import { useRef, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/alert';
import { goBack } from '@/utils/navigation';

type Props = PropsWithChildren<{
  title: string;
  saveLabel?: string;
  /** May return a promise: Save then ignores further taps until it settles. */
  onSave?: () => void | Promise<void>;
  error?: string | null;
  /** Disables Save and shows a spinner while the request is running. */
  saving?: boolean;
  /** Something was typed or changed: Cancel asks before throwing it away. */
  dirty?: boolean;
}>;

/** Layout for modal forms: Cancel · Title · Save header, keyboard-aware scrolling body. */
export function FormSheet({ title, saveLabel = 'Save', onSave, error, saving = false, dirty = false, children }: Props) {
  const theme = useTheme();
  // A ref, not state: two quick taps arrive before React re-renders the disabled button, and each
  // would otherwise save its own copy (two identical trips or expenses).
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const busy = saving || pending;

  async function save() {
    if (!onSave || running.current || saving) return;
    running.current = true;
    setPending(true);
    try {
      await onSave();
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  // Any way of leaving with unsaved changes asks first: Cancel, Android's back button or gesture,
  // iOS swipe, and on the web closing or reloading the page. While saving (or deleting) the form
  // closes itself, so nothing is asked then.
  const [discarding, setDiscarding] = useState(false);
  usePreventRemove(dirty && !busy && !discarding, ({ repeat }) => {
    showAlert('Discard your changes?', 'What you typed here will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { setDiscarding(true); repeat(); } },
    ]);
  });

  function cancel() {
    goBack();
  }
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={[styles.page, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Pressable accessibilityRole="button" onPress={cancel} hitSlop={8} style={styles.headerButton}>
          <ThemedText themeColor="textSecondary">Cancel</ThemedText>
        </Pressable>
        <ThemedText accessibilityRole="header" style={styles.title} numberOfLines={1}>{title}</ThemedText>
        {onSave ? <Pressable
          accessibilityRole="button"
          accessibilityLabel={saveLabel}
          accessibilityState={{ disabled: busy, busy }}
          disabled={busy}
          onPress={() => void save()}
          hitSlop={8}
          style={[styles.headerButton, styles.right]}>
          {busy
            ? <ActivityIndicator color={theme.primary} />
            : <ThemedText themeColor="primary" style={styles.save}>{saveLabel}</ThemedText>}
        </Pressable> : <View style={styles.headerButton} />}
      </View>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          {error ? <ThemedText accessibilityRole="alert" accessibilityLiveRegion="polite" themeColor="danger">{error}</ThemedText> : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.three, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth },
  headerButton: { minWidth: 72, minHeight: 44, justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center', fontWeight: '700' },
  save: { fontWeight: '700' },
  body: { padding: Spacing.four, gap: Spacing.four, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
