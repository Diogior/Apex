import * as Notifications from 'expo-notifications';
import { AndroidImportance, SchedulableTriggerInputTypes } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import type { PlannedReminder } from '@/domain';

// The phone side of reminders: asking permission and handing the planned list to the system.
// What to schedule is decided by `buildReminders` in the shared domain; nothing here knows the rules.
// Notifications can't be checked in the browser, so on web every call here does nothing.

export const remindersSupported = Platform.OS !== 'web';
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

const CHANNEL = 'reminders';

if (remindersSupported) {
  // A reminder that arrives while the app is open still shows as a banner.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function permissionStatus(): Promise<Permission> {
  if (!remindersSupported) return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.status === 'undetermined' ? 'undetermined' : 'denied';
}

/** Shows the system permission prompt (once; after a refusal only Settings can change it). */
export async function askPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

export const openSystemSettings = () => Linking.openSettings();

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: AndroidImportance.DEFAULT });
}

/** Replaces everything scheduled with this list. Ids are stable, so a reschedule never doubles up. */
export async function applyReminders(list: PlannedReminder[]) {
  if (!remindersSupported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!list.length) return;
  await ensureChannel();
  for (const r of list) {
    await Notifications.scheduleNotificationAsync({
      identifier: String(r.id),
      content: { title: r.title, body: r.body },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
}

/** A reminder five seconds from now, to see how they look. */
export async function sendTestReminder() {
  if (!remindersSupported) return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Reminders are on', body: 'This is what an APEX reminder looks like.' },
    trigger: { type: SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
}
