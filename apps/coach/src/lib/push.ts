// Phone notifications when the app is closed, the same file in Voltrix and Voltrix Coach (what
// differs is in push-app.ts). The phone registers its token (Firebase's on Android, Apple's on an
// iPhone) with the database (register_push_device) once notifications are allowed; the database
// sends through the send-push Edge Function; the phone shows them by itself when the app is closed.
// This file also decides what happens when one comes in while the app is open, and where a tap goes.
//
// Never in Expo Go or on the web (push.web.ts), and nothing at all on an Android build without
// Firebase (config/push.js sets extra.pushReady only when google-services.json is there) or an
// iPhone build without extra.pushReadyIos.
//
// In the person's language (design-worldwide 2.6 step 6, 7.2): the Android channels take their names from the
// catalogue and are named again after each change of language, and the phone sends its resolved formats to its own
// push device row (set_push_device_formats), so the server writes each notification as this phone would.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { formatPrefs, onLanguageChange, t } from '@/i18n';
import { fetchCall } from '@/lib/calls';
import { APP, CHANNEL_NAMES, type AskMoment } from '@/lib/push-app';
import {
  mayAsk,
  needsRegister,
  readPushData,
  showsInApp,
  snoozed,
  type AskMemory,
  type PushData,
  type PushStatus,
} from '@/lib/push-rules';
import { callRpc } from '@/lib/rpc';
import { supabase } from '@/lib/supabase';
import { deviceZone } from '@/lib/zones';

const TOKEN_KEY = `voltrix.push.${APP}`;
const ASK_KEY = `voltrix.pushAsk.${APP}`;
// Set when signing out couldn't reach the database: the next start removes the token then.
const FORGET_KEY = `voltrix.pushForget.${APP}`;

// device: this phone's push device row, as register_push_device answered (older saves have none).
type Saved = { token: string; person: string; at: number; device?: string };

// ---------- Where this phone stands ----------

let problem: 'unavailable' | 'later' | null = null;
const statusListeners = new Set<() => void>();
function changed() {
  for (const l of statusListeners) l();
}
// After permission was asked somewhere else (session reminders), so every screen shows it.
export const refreshPushStatus = changed;

function buildCanPush() {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return 'expo-go' as const;
  const extra = Constants.expoConfig?.extra;
  if (Platform.OS === 'ios') return extra?.pushReadyIos ? null : ('later' as const);
  if (Platform.OS !== 'android') return 'later' as const;
  if (!extra?.pushReady) return 'later' as const;
  return null;
}

export async function pushStatus(): Promise<PushStatus> {
  const blocked = buildCanPush();
  if (blocked) return blocked;
  if (problem) return problem;
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) return 'on';
    return p.canAskAgain ? 'ask' : 'blocked';
  } catch {
    return 'unavailable';
  }
}

// The status, kept fresh when the app comes back (the person may have changed it in the phone's
// settings) and after any change here.
export function usePushStatus() {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const check = useEffectEvent(() => {
    pushStatus().then(setStatus);
  });
  useEffect(() => {
    check();
    statusListeners.add(check);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      statusListeners.delete(check);
      sub.remove();
    };
  }, []);
  return status;
}

// ---------- Channels (Android) ----------

let channelsReady = false;

// The phone's own settings list these for the app; their sound and importance can't change once
// made, which is why the ids end in _v1. Made at start, before any notification can arrive, and made again with the
// same ids after a change of language: Android keeps everything but the name.
export async function setUpChannels() {
  if (Platform.OS !== 'android' || channelsReady) return;
  channelsReady = true;
  const N = Notifications;
  try {
    await N.setNotificationChannelAsync('messages_v1', {
      name: t(CHANNEL_NAMES.messages),
      importance: N.AndroidImportance.HIGH,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
      showBadge: true,
    });
    await N.setNotificationChannelAsync('calls_v1', {
      name: t(CHANNEL_NAMES.calls),
      importance: N.AndroidImportance.MAX,
      sound: 'ring_long.wav',
      audioAttributes: {
        usage: N.AndroidAudioUsage.NOTIFICATION_RINGTONE,
        contentType: N.AndroidAudioContentType.SONIFICATION,
      },
      vibrationPattern: [0, 800, 600, 800, 600, 800, 600, 800],
      enableVibrate: true,
      lockscreenVisibility: N.AndroidNotificationVisibility.PUBLIC,
      showBadge: false,
    });
    // Its own channel, so a missed call keeps the normal notification sound (not the ringtone) and
    // the person can turn ringing off in the phone's settings without losing missed calls.
    await N.setNotificationChannelAsync('missed_calls_v1', {
      name: t(CHANNEL_NAMES.missed),
      importance: N.AndroidImportance.HIGH,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
      showBadge: true,
    });
    await N.setNotificationChannelAsync('bookings_v1', {
      name: t(CHANNEL_NAMES.bookings),
      importance: N.AndroidImportance.HIGH,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
    });
    await N.setNotificationChannelAsync('updates_v1', {
      name: t(CHANNEL_NAMES.updates),
      importance: N.AndroidImportance.DEFAULT,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
    });
    await N.setNotificationChannelAsync('quiet_v1', {
      name: t(CHANNEL_NAMES.quiet),
      importance: N.AndroidImportance.LOW,
      sound: null,
      enableVibrate: false,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
    });
  } catch {
    channelsReady = false;
  }
}

// After a change of language or formats: the channels that were made take the new language's names, and the
// phone's formats go to its device row.
onLanguageChange(() => {
  if (channelsReady) {
    channelsReady = false;
    setUpChannels();
  }
  sendFormats();
});

// ---------- Registering this phone ----------

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

let registering: Promise<void> | null = null;

// Tells the database this phone may get the signed-in person's notifications for this app.
// Quietly does nothing when it can't (the next start or return to the app tries again).
export function registerPush(force = false, replaces?: string): Promise<void> {
  if (registering) return registering;
  registering = (async () => {
    try {
      if (buildCanPush()) return;
      if (!(await Notifications.getPermissionsAsync()).granted) return;
      const person = (await supabase.auth.getSession()).data.session?.user.id;
      if (!person) return;
      await setUpChannels();
      let token: string;
      try {
        const t = await Notifications.getDevicePushTokenAsync();
        token = String(t.data);
      } catch {
        // Android: no Google Play services, or Firebase isn't in this build after all. iPhone:
        // Apple didn't give a token this time (the next start or return to the app tries again).
        problem = 'unavailable';
        changed();
        return;
      }
      const saved = await readJson<Saved>(TOKEN_KEY);
      // A save from before the device id was kept registers again, so the formats can be sent.
      if (!force && saved?.device && !needsRegister(saved, token, person)) return;
      const answer = await callRpc<string>('register_push_device', {
        p_app: APP,
        p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
        p_token: token,
        p_time_zone: deviceZone(),
        p_replaces: replaces ?? (saved && saved.token !== token ? saved.token : null),
      });
      if (answer.missing) {
        // The database doesn't have round 4 yet.
        problem = 'later';
        changed();
        return;
      }
      problem = null;
      const device = typeof answer.data === 'string' ? answer.data : undefined;
      await AsyncStorage.setItem(TOKEN_KEY, JSON.stringify({ token, person, at: Date.now(), device } satisfies Saved));
      await sendFormats(device);
      // Signed in again after an offline sign-out: the phone now belongs to whoever registered last.
      await AsyncStorage.removeItem(FORGET_KEY);
      changed();
    } catch {
      // Offline or the database said no: try again next time.
    } finally {
      registering = null;
    }
  })();
  return registering;
}

// This phone's formats as it resolved them (region, hour cycle, first day of the week, digits) on its own push device
// row. Quietly does nothing without a device id, on a database without the function (PGRST202) or offline: the next
// registration or change sends them again.
async function sendFormats(device?: string): Promise<void> {
  if (buildCanPush()) return;
  try {
    const id = device ?? (await readJson<Saved>(TOKEN_KEY))?.device;
    if (!id) return;
    const { region, hourCycle, firstDay, digits } = formatPrefs();
    await callRpc<null>('set_push_device_formats', { p_device: id, p_formats: { region, hourCycle, firstDay, digits } });
  } catch {
    // Offline or refused: the next registration sends them.
  }
}

// Asks the phone for permission (Android 13 and later, and every iPhone), then registers. Only
// from a button the person pressed.
export async function turnOnPush(): Promise<PushStatus> {
  await setUpChannels();
  try {
    const p = await Notifications.requestPermissionsAsync();
    if (p.granted) await registerPush(true);
  } catch {}
  changed();
  return pushStatus();
}

// Opens this app's page in the phone's notification settings (or its app page on older phones and
// on an iPhone, where Notifications is one of the rows).
export async function openPhoneSettings() {
  if (Platform.OS === 'ios') return Linking.openSettings().catch(() => {});
  try {
    await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: Constants.expoConfig?.android?.package ?? '' },
    ]);
  } catch {
    await Linking.openSettings().catch(() => {});
  }
}

// Signing out: this phone stops getting this person's notifications. The token is removed from
// the database and from Firebase or Apple (so even a copy left behind can't reach the phone).
// When the database can't be reached, the next start finishes the job.
export async function stopPush() {
  // Expo Go and a build that can't get notifications never registered, so there is nothing to undo
  // (and Firebase isn't there to ask).
  if (buildCanPush()) return;
  const saved = await readJson<Saved>(TOKEN_KEY);
  let forgotten = !saved;
  if (saved) {
    try {
      // A database without round 4 (missing) has nothing to forget either.
      await callRpc<boolean>('forget_push_device', { p_token: saved.token });
      forgotten = true;
    } catch {}
  }
  await Notifications.unregisterForNotificationsAsync().catch(() => {});
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  if (!forgotten) await AsyncStorage.setItem(FORGET_KEY, '1').catch(() => {});
}

// At start, signed out after an offline sign-out: drop the phone's token once more.
export async function finishStoppingPush() {
  if (buildCanPush()) return;
  if (!(await AsyncStorage.getItem(FORGET_KEY).catch(() => null))) return;
  try {
    await Notifications.unregisterForNotificationsAsync();
    await AsyncStorage.removeItem(FORGET_KEY);
  } catch {}
}

// ---------- While the app is open ----------

type InApp = { data: PushData; title: string; body: string };
const inAppListeners = new Set<(n: InApp) => void>();
// The chat on screen now, so its own messages don't make a sound or a note.
let openChat: string | null = null;
export function setOpenChat(chatId: string | null) {
  openChat = chatId;
}

// Pushes never show as a phone notification while the app is open: messages and calls already show
// live in the app, and the rest shows as a short note at the bottom (see usePushNotes). Session
// reminders and the rest timer show as they always have.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = readPushData(notification.request.content.data, APP);
    if (data) {
      if (showsInApp(data.kind) && data.chatId !== openChat) {
        const n = {
          data,
          title: notification.request.content.title ?? '',
          body: notification.request.content.body ?? '',
        };
        for (const l of inAppListeners) l(n);
      }
      return { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
    }
    return { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false };
  },
});

export function onInAppPush(listener: (n: InApp) => void) {
  inAppListeners.add(listener);
  return () => {
    inAppListeners.delete(listener);
  };
}

// Removes notifications already in the tray: a chat's when it is opened, a call's when it rings in
// the app or ends. Android only for now: an iPhone keeps them until the person clears them.
export function dismissPush(tag: string) {
  if (Platform.OS !== 'android') return;
  Notifications.dismissNotificationAsync(tag).catch(() => {});
}

// ---------- Taps ----------

const handled = new Set<string>();

// A tap on a notification opens exactly what it is about. A tap on a ringing call lets the app's
// own ringing open the call screen (chat-live does that for calls still ringing); a call that has
// ended opens the chat instead, where the missed call shows.
export function usePushTaps() {
  const response = Notifications.useLastNotificationResponse();
  const open = useEffectEvent(async (data: PushData) => {
    if (data.kind === 'call' && data.callId) {
      const call = await fetchCall(data.callId).catch(() => null);
      if (call?.status === 'ringing') return;
    }
    router.push(data.url as Href);
  });
  useEffect(() => {
    if (!response) return;
    const id = response.notification.request.identifier + ':' + response.notification.date;
    if (handled.has(id)) return;
    handled.add(id);
    // A tap from long ago (the app was opened again later) is not acted on twice.
    if (Date.now() - response.notification.date > 30 * 60_000) return;
    const data = readPushData(response.notification.request.content.data, APP);
    if (data) open(data);
  }, [response]);
}

// ---------- Keeping it registered ----------

// In the signed-in part of the app: channels at start, registration on start and on return
// (at most every 12 hours unless something changed), a new token whenever the phone gives one, and
// at once when another account signs in here (Switch account from a sign-in link).
export function usePushSync() {
  useEffect(() => {
    if (buildCanPush()) return;
    setUpChannels();
    registerPush();
    const tokenSub = Notifications.addPushTokenListener(() => {
      registerPush(true);
    });
    const appSub = AppState.addEventListener('change', (s) => {
      if (s === 'active') registerPush();
    });
    // After Supabase's own callback has returned: that callback mustn't wait on Supabase.
    const authSub = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') setTimeout(() => registerPush(), 0);
    });
    return () => {
      tokenSub.remove();
      appSub.remove();
      authSub.data.subscription.unsubscribe();
    };
  }, []);
}

// ---------- Asking at the right moment ----------

let askedThisRun = false;
const askListeners = new Set<(moment: AskMoment) => void>();

// Called right after the person did something a notification would help with (sent a message,
// booked, shared an invite). Shows the "Turn on notifications" sheet when the rules allow.
export async function askForPush(moment: AskMoment) {
  if (askedThisRun || !askListeners.size) return;
  const memory = (await readJson<AskMemory>(ASK_KEY)) ?? { snoozes: 0, until: 0 };
  if (!mayAsk(await pushStatus(), memory, askedThisRun)) return;
  askedThisRun = true;
  for (const l of askListeners) l(moment);
}

export function onAskForPush(listener: (moment: AskMoment) => void) {
  askListeners.add(listener);
  return () => {
    askListeners.delete(listener);
  };
}

export async function notNow() {
  const memory = (await readJson<AskMemory>(ASK_KEY)) ?? { snoozes: 0, until: 0 };
  await AsyncStorage.setItem(ASK_KEY, JSON.stringify(snoozed(memory))).catch(() => {});
}

// ---------- The person's choices (saved on their account) ----------

export { loadChoices, saveChoices } from '@/lib/push-choices';
