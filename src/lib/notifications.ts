/**
 * Phone notifications, all scheduled on the phone itself (local notifications, which also work in
 * Expo Go): reminders before a trip starts, and a note when friends added something to one of your
 * trips (found when the app checks for updates). Nothing here runs on the web.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Trip } from '@/types/models';

const IS_PHONE = Platform.OS !== 'web';
/** Days before a trip to remind you, with what to say. */
const REMINDERS = [
  { days: 30, title: (trip: string) => `${trip} is in 30 days ✈️`, body: 'Time to plan: add places to see and things to pack.' },
  { days: 10, title: (trip: string) => `${trip} is in 10 days`, body: 'Check your plan and start your packing list.' },
  { days: 1, title: (trip: string) => `${trip} starts tomorrow!`, body: 'Have a wonderful trip. Your plan and packing list are in Wanderly.' },
] as const;
const REMINDER_HOUR = 9;
/** iOS keeps at most 64 scheduled notifications; stay well below. */
const MAX_REMINDERS = 45;

if (IS_PHONE) {
  // Show notifications while the app is open, too.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

let channelReady = false;
/** Asks for permission once (when it can still be asked); true when notifications may be shown. */
export async function notificationsAllowed() {
  if (!IS_PHONE) return false;
  if (Platform.OS === 'android' && !channelReady) {
    await Notifications.setNotificationChannelAsync('default', { name: 'Trips and friends', importance: AndroidImportance.DEFAULT });
    channelReady = true;
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** The moments to remind you of a trip: `days` before it starts, at 9:00, only those still ahead. */
export function reminderTimes(startDate: string, now = new Date()) {
  const [year, month, day] = startDate.split('-').map(Number);
  return REMINDERS.map((reminder) => ({ ...reminder, at: new Date(year, month - 1, day - reminder.days, REMINDER_HOUR) }))
    .filter((reminder) => reminder.at > now);
}

/** Schedules reminders for your upcoming trips and removes those of trips that changed or are gone. */
export async function syncTripReminders(trips: Trip[]) {
  if (!IS_PHONE || !(await notificationsAllowed())) return;
  const wanted = trips
    .flatMap((trip) => reminderTimes(trip.start_date).map((reminder) => ({ trip, reminder, id: `trip-${trip.id}-${trip.start_date}-${reminder.days}` })))
    .sort((a, b) => a.reminder.at.getTime() - b.reminder.at.getTime())
    .slice(0, MAX_REMINDERS);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const have = new Set(scheduled.map((request) => request.identifier));
  for (const request of scheduled) {
    if (request.identifier.startsWith('trip-') && !wanted.some((item) => item.id === request.identifier)) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
  for (const { trip, reminder, id } of wanted) {
    if (have.has(id)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title: reminder.title(trip.title), body: reminder.body, data: { tripId: trip.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at },
    });
  }
}

/** Shows a notification right away (friends' updates). */
export async function notifyNow(title: string, body: string, data: Record<string, string>) {
  if (!IS_PHONE || !(await notificationsAllowed())) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data }, trigger: null });
}

/** Calls `open` with the trip of a notification you tap (also one that started the app). */
export function onNotificationOpened(open: (tripId: string) => void) {
  if (!IS_PHONE) return () => {};
  const handle = (response: Notifications.NotificationResponse | null) => {
    const tripId = response?.notification.request.content.data?.tripId;
    if (typeof tripId === 'string') open(tripId);
  };
  void Notifications.getLastNotificationResponseAsync().then(handle);
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
