import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useTravelData } from '@/data/travel-store';
import { refreshUpdates } from '@/data/updates-store';
import { askForNotifications, onNotificationOpened, syncTripReminders } from '@/lib/notifications';
import { removeDeletedPhotos } from '@/services/storage';

const CHECK_EVERY_MS = 2 * 60 * 1000;
/** Lets the home screen appear before the notification question. */
const ASK_AFTER_MS = 1500;

/**
 * Runs while you are signed in: asks once for notifications, keeps trip reminders in step with your
 * trips, checks for friends' updates when the app opens, comes back to the front and every two
 * minutes, and opens the trip of a notification you tap.
 */
export function UpdatesWatcher() {
  const { trips } = useTravelData();

  // Once per app start; the phone shows its question only while the answer is still open.
  useEffect(() => {
    const timer = setTimeout(() => void askForNotifications(), ASK_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    void syncTripReminders(trips).catch(() => {});
  }, [trips]);

  // Once per app start: photos of things deleted meanwhile (also by others) are removed from storage.
  useEffect(() => {
    void removeDeletedPhotos();
  }, []);

  useEffect(() => {
    void refreshUpdates();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refreshUpdates();
    }, CHECK_EVERY_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshUpdates();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  useEffect(() => onNotificationOpened((id) => router.push({ pathname: '/trip/[id]', params: { id } })), []);

  return null;
}
