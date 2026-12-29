/**
 * Phone notifications, all scheduled on the phone itself (local notifications, which also work in
 * Expo Go): reminders before a trip starts, and a note when friends added something to one of your
 * trips (found when the app checks for updates). Nothing here runs on the web.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type * as NotificationsModule from 'expo-notifications';
import { Platform } from 'react-native';

import type { Trip } from '@/types/models';

/**
 * Phone notifications run in the installed app and in Expo Go on iPhone. Expo Go on Android no
 * longer has them, so there the native module is not even loaded. The Updates screen and its bell
 * work everywhere.
 */
export const remindersAvailable =
  Platform.OS === 'ios' || (Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient);
const IS_PHONE = remindersAvailable;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications: typeof NotificationsModule = IS_PHONE ? require('expo-notifications') : (null as never);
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

/**
 * One permission check for the whole app run. Several parts of the app want notifications at start
 * (trip reminders, friends' updates); asking Android for the permission several times at once can
 * close the app, so they all share this one request, and it is asked at most once per run.
 */
let permission: Promise<boolean> | null = null;
export function notificationsAllowed(): Promise<boolean> {
  if (!IS_PHONE) return Promise.resolve(false);
  permission ??= (async () => {
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', { name: 'Trips and friends', importance: Notifications.AndroidImportance.DEFAULT });
      }
      const current = await Notifications.getPermissionsAsync();
      if (current.granted) return true;
      if (!current.canAskAgain) return false;
      return (await Notifications.requestPermissionsAsync()).granted;
    } catch {
      return false;
    }
  })();
  return permission;
}

/**
 * Asks a signed-in user once, shortly after the app opens, so a new account gets the question right
 * away and not only once a trip comes close. Shares the single request above.
 */
export function askForNotifications(): Promise<boolean> {
  return notificationsAllowed();
}

/** True only when notifications were already allowed; never asks (for background checks). */
async function alreadyAllowed() {
  if (!IS_PHONE) return false;
  if (permission) return permission;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** The moments to remind you of a trip: `days` before it starts, at 9:00, only those still ahead. */
export function reminderTimes(startDate: string, now = new Date()) {
  const [year, month, day] = startDate.split('-').map(Number);
  return REMINDERS.map((reminder) => ({ ...reminder, at: new Date(year, month - 1, day - reminder.days, REMINDER_HOUR) }))
    .filter((reminder) => reminder.at > now);
}

/**
 * Schedules reminders for your upcoming trips and removes those of trips that changed or are gone.
 * Runs one at a time: when trips change during a run, the newest list is synced right after.
 */
let syncing: Promise<void> | null = null;
let nextTrips: Trip[] | null = null;
export function syncTripReminders(trips: Trip[]): Promise<void> {
  nextTrips = trips;
  syncing ??= (async () => {
    try {
      while (nextTrips) {
        const latest = nextTrips;
        nextTrips = null;
        await syncOnce(latest).catch(() => {});
      }
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

async function syncOnce(trips: Trip[]) {
  if (!IS_PHONE) return;
  const wanted = trips
    .flatMap((trip) => reminderTimes(trip.start_date).map((reminder) => ({ trip, reminder, id: `trip-${trip.id}-${trip.start_date}-${reminder.days}` })))
    .sort((a, b) => a.reminder.at.getTime() - b.reminder.at.getTime())
    .slice(0, MAX_REMINDERS);
  // Ask for permission only once there is something to remind you of (not on every app start).
  if (wanted.length && !(await notificationsAllowed())) return;
  if (!wanted.length && !(await alreadyAllowed())) return;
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
  if (!(await alreadyAllowed())) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data }, trigger: null }).catch(() => {});
}

/** Calls `open` with the trip of a notification you tap (also one that started the app). */
export function onNotificationOpened(open: (tripId: string) => void) {
  if (!IS_PHONE) return () => {};
  const handle = (response: NotificationsModule.NotificationResponse | null) => {
    const tripId = response?.notification.request.content.data?.tripId;
    if (typeof tripId === 'string') open(tripId);
  };
  void Notifications.getLastNotificationResponseAsync().then(handle, () => {});
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
