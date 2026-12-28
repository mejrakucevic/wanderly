import { ActivityIndicator } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FormSheet } from '@/components/ui/form-sheet';
import { useTheme } from '@/hooks/use-theme';

/**
 * Shown instead of an edit form while the thing to edit is still loading (after a refresh on the
 * web), or when it no longer exists. Without it the form would open empty, and saving it would
 * write those empty fields over the real ones, or create a new copy.
 */
export function FormGone({ title, what, loading }: { title: string; what: string; loading: boolean }) {
  const theme = useTheme();
  return (
    <FormSheet title={title} saving={loading} error={loading ? null : `This ${what} no longer exists. It may have been deleted, or you no longer have access.`}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading" color={theme.primary} /> : null}
      {loading ? <ThemedText themeColor="textSecondary">Loading…</ThemedText> : null}
    </FormSheet>
  );
}
