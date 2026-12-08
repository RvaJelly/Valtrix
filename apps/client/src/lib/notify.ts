import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { onLanguageChange, t } from '@/i18n';
import { refreshPushStatus, registerPush } from '@/lib/push';
import { refreshReminders, type Reminder } from '@/lib/reminders';

// push.ts sets the one notification handler: reminders still show as a banner when the app is open.

const CHANNEL = 'sessions';
let channelReady = false;

// Android needs the reminders' channel before a reminder can be set. Making it asks the person nothing.
async function ensureChannel() {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('shared.notify.channel.reminders'),
    importance: Notifications.AndroidImportance.HIGH,
  });
  channelReady = true;
}

// Whether reminders can show: 'granted'; 'ask' when the phone can still ask the person; 'blocked' when
// only the phone's settings can turn them on.
export async function permissionState(): Promise<'granted' | 'ask' | 'blocked'> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  return current.canAskAgain ? 'ask' : 'blocked';
}

// The phone's own question. Only ever from a button the person pressed (Turn on in the reminder card on
// Home, or a reminder time in Settings): asked cold, many say no, and after two refusals Android stops asking.
export async function askPermission() {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const granted = (await Notifications.requestPermissionsAsync()).granted;
  // Allowed for reminders is allowed for the rest: this phone starts getting notifications too.
  if (granted) await registerPush(true);
  refreshPushStatus();
  return granted;
}

// One change at a time, so two can't mix their reminders together.
let queue: Promise<void> = Promise.resolve();

// Reminders are scheduled on this phone, so they arrive even when the app is closed.
export function replaceReminders(reminders: Reminder[]) {
  const next = queue.then(() => setReminders(reminders));
  queue = next.catch(() => {});
  return next;
}

async function setReminders(reminders: Reminder[]) {
  await ensureChannel();
  // Only session reminders are replaced: a rest-over alert scheduled during a workout stays.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.content.data?.sessionId) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: r.title,
        body: r.body,
        data: { sessionId: r.sessionId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: CHANNEL,
      },
    });
  }
}

const REST_CHANNEL = 'rest';
let restChannelReady = false;

// "Rest over" on the lock screen when the phone is locked during a rest. Only when the person
// already allowed notifications: it never asks in the middle of a workout. Returns the id to
// cancel it with, or null.
export async function scheduleRestAlert(at: Date): Promise<string | null> {
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return null;
    if (Platform.OS === 'android' && !restChannelReady) {
      await Notifications.setNotificationChannelAsync(REST_CHANNEL, {
        name: t('shared.notify.channel.rest'),
        importance: Notifications.AndroidImportance.HIGH,
      });
      restChannelReady = true;
    }
    return await Notifications.scheduleNotificationAsync({
      content: { title: t('shared.notify.rest.title'), body: t('shared.notify.rest.body'), data: { kind: 'rest' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REST_CHANNEL },
    });
  } catch {
    return null;
  }
}

// After a change of language: a channel that was made takes the new language's name (same id, so the person's own
// settings for it stay), and the reminders already set are set again in the new language.
onLanguageChange(() => {
  if (channelReady) {
    channelReady = false;
    ensureChannel().catch(() => {});
  }
  if (restChannelReady && Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(REST_CHANNEL, {
      name: t('shared.notify.channel.rest'),
      importance: Notifications.AndroidImportance.HIGH,
    }).catch(() => {});
  }
  refreshReminders().catch(() => {});
});

export async function cancelRestAlert(id: string | null): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Already shown or gone.
  }
}

// The reminder tap already acted on. The phone keeps the last tap until it is cleared, and every
// screen is drawn again after a theme change or a new sign-in, so it would open the sessions again.
let handled: string | null = null;

// Tapping a reminder opens the sessions in the Plan tab, once.
export function useOpenFromReminder() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const key = response.notification.request.identifier;
    if (key === handled) return;
    handled = key;
    Notifications.clearLastNotificationResponse();
    if (response.notification.request.content.data?.sessionId) {
      router.navigate({ pathname: '/plan', params: { view: 'sessions' } });
    }
  }, [response]);
}
