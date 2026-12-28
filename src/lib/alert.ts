import { useSyncExternalStore } from 'react';
import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * `Alert.alert` for every platform. Phones show their own dialog. On the web React Native's Alert
 * does nothing at all, so confirmations ("Delete this trip?") and errors would silently vanish:
 * there the request goes to <AlertHost />, which shows the same title, message and buttons.
 */
export type AlertRequest = { title: string; message?: string; buttons: AlertButton[] };

let current: AlertRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  current = { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] };
  emit();
}

/** Closes the web dialog, then runs the chosen button (which may open the next dialog). */
export function closeAlert(button?: AlertButton) {
  current = null;
  emit();
  button?.onPress?.();
}

export function useAlertRequest() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => current,
    () => null,
  );
}
