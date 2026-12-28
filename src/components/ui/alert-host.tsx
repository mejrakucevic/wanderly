import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { closeAlert, useAlertRequest } from '@/lib/alert';

/** The web's stand-in for the phone's alert dialog (see showAlert). Renders nothing on phones. */
export function AlertHost() {
  const theme = useTheme();
  const request = useAlertRequest();
  if (!request) return null;
  const cancel = request.buttons.find((button) => button.style === 'cancel');
  // The cancel button goes last, like on iOS.
  const buttons = [...request.buttons.filter((button) => button !== cancel), ...(cancel ? [cancel] : [])];
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => closeAlert(cancel)}>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={() => closeAlert(cancel)}>
        <Pressable accessibilityRole="alert" style={[styles.box, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <ThemedText accessibilityRole="header" style={styles.title}>{request.title}</ThemedText>
          {request.message ? <ThemedText themeColor="textSecondary" style={styles.center}>{request.message}</ThemedText> : null}
          <View style={styles.buttons}>
            {buttons.map((button, index) => (
              <Pressable
                key={`${button.text}-${index}`}
                accessibilityRole="button"
                onPress={() => closeAlert(button)}
                style={({ pressed }) => [styles.button, { borderTopColor: theme.border }, pressed && { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText
                  themeColor={button.style === 'destructive' ? 'danger' : button.style === 'cancel' ? 'textSecondary' : 'primary'}
                  style={button.style === 'cancel' ? undefined : styles.strong}>
                  {button.text ?? 'OK'}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  box: { width: '100%', maxWidth: 360, borderRadius: Radius.card, borderWidth: 1, paddingTop: Spacing.four, gap: Spacing.two, overflow: 'hidden' },
  title: { fontWeight: '700', fontSize: 18, textAlign: 'center', paddingHorizontal: Spacing.four },
  center: { textAlign: 'center', paddingHorizontal: Spacing.four },
  buttons: { marginTop: Spacing.two },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.three },
  strong: { fontWeight: '700' },
});
