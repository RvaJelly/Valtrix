// Phone notifications: the rules, the same file in Voltrix and Voltrix Coach. No React Native imports, so the unit
// checks load it as it is; its two lines of words come from the catalogue (shared/notify.json).
import { t } from '@/i18n/runtime';
import { time24 } from '@/lib/format';

// What a notification carries for the app (the "body" Firebase hands over on a tap).
export type PushData = {
  push: 1;
  app: 'coach' | 'client';
  kind: string;
  url: string;
  chatId?: string;
  callId?: string;
};

// Where this phone stands, as Settings, Notifications shows it.
//   on: allowed, and this phone is registered.
//   ask: an iPhone, or Android 13 and later, not asked yet (or asked and dismissed): we may ask.
//   blocked: turned off for the app in the phone's settings; only the person can turn it on there.
//   unavailable: allowed, but this phone can't get them (no Google Play services, or it failed;
//     on an iPhone, Apple gave no token this time).
//   later: an Android build without Firebase, an iPhone build without extra.pushReadyIos, or a
//     database without round 4.
//   expo-go / web: never in Expo Go or a browser.
export type PushStatus = 'on' | 'ask' | 'blocked' | 'unavailable' | 'later' | 'expo-go' | 'web';

export type Choices = {
  messages: boolean;
  calls: boolean;
  bookings: boolean;
  updates: boolean;
  message_text: boolean;
  quiet: boolean;
  quiet_from: string;
  quiet_to: string;
  ring_in_quiet: boolean;
};

export const DEFAULT_CHOICES: Choices = {
  messages: true,
  calls: true,
  bookings: true,
  updates: true,
  message_text: true,
  quiet: false,
  quiet_from: '22:00',
  quiet_to: '06:00',
  ring_in_quiet: true,
};

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

// The places a notification may open, per app. Anything else opens nothing.
export const ROUTES: Record<PushData['app'], RegExp[]> = {
  coach: [
    new RegExp(`^/chat/${UUID}$`),
    /^\/requests$/,
    new RegExp(`^/sessions/${UUID}$`),
    new RegExp(`^/clients/${UUID}(/health)?$`),
    new RegExp(`^/clients/${UUID}\\?tab=progress&checkIn=${UUID}$`),
  ],
  client: [
    new RegExp(`^/chat/${UUID}$`),
    /^\/plan(\?view=sessions)?$/,
    new RegExp(`^/book\\?trainer=${UUID}$`),
    /^\/trainers$/,
    /^\/$/,
    /^\/progress\/check-in$/,
    new RegExp(`^/settings/trainer/${UUID}$`),
  ],
};

// The app's part of a notification, or null when it isn't one of ours for this app (a session
// reminder, a rest alert, or something malformed).
export function readPushData(data: unknown, app: PushData['app']): PushData | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.push !== 1 || d.app !== app || typeof d.kind !== 'string' || typeof d.url !== 'string') return null;
  if (!ROUTES[app].some((r) => r.test(d.url as string))) return null;
  const id = (v: unknown) => (typeof v === 'string' && new RegExp(`^${UUID}$`).test(v) ? v : undefined);
  return { push: 1, app, kind: d.kind, url: d.url, chatId: id(d.chatId), callId: id(d.callId) };
}

// Which switch a kind belongs to (the same as push_category() in the database).
export function categoryOf(kind: string): keyof Pick<Choices, 'messages' | 'calls' | 'bookings' | 'updates'> | null {
  if (kind === 'message') return 'messages';
  if (kind === 'call' || kind === 'missed_call' || kind === 'call_elsewhere') return 'calls';
  if (['booked', 'requested', 'cancelled', 'training_request', 'booking_answered', 'session', 'pack'].includes(kind))
    return 'bookings';
  if (
    [
      'health',
      'check_in',
      'joined',
      'declined',
      'left',
      'training_answered',
      'plan',
      'check_in_reply',
      'invite',
    ].includes(kind)
  )
    return 'updates';
  return null;
}

// While the app is open, these show as a short note at the bottom with "View"; messages and calls
// don't (the chat list and the call screen already show them).
export function showsInApp(kind: string) {
  const c = categoryOf(kind);
  return c === 'bookings' || c === 'updates';
}

// Asking for permission: only when the phone can ask, at a moment the person just did something
// that a notification would help with, once per app run, never again for 14 days after "Not now",
// and not by itself at all after two "Not now"s (Settings still offers it).
export type AskMemory = { snoozes: number; until: number };
export const ASK_GAP_DAYS = 14;
export function mayAsk(status: PushStatus, memory: AskMemory, askedThisRun: boolean, now = Date.now()) {
  return status === 'ask' && !askedThisRun && memory.snoozes < 2 && now >= memory.until;
}
export function snoozed(memory: AskMemory, now = Date.now()): AskMemory {
  return { snoozes: memory.snoozes + 1, until: now + ASK_GAP_DAYS * 86_400_000 };
}

// "22:00 to 06:00 · Calls still ring"
export function quietLine(c: Pick<Choices, 'quiet' | 'quiet_from' | 'quiet_to' | 'ring_in_quiet'>) {
  if (!c.quiet) return t('shared.notify.quiet.off');
  return t('shared.notify.quiet.line', {
    from: quietTime(c.quiet_from),
    to: quietTime(c.quiet_to),
    ring: c.ring_in_quiet ? 'on' : 'off',
  });
}

// A saved quiet hours time ("22:30", or "22:30:00" as the database writes it) as the person reads times of day on
// this phone's clock: "22:30", "10:30 pm", "midnight" (lib/format.ts time24, in their hour cycle). The time is put on
// a fixed day with no clock change, so "02:30" stays 02:30 on the day the clocks go forward.
export function quietTime(hhmm: string): string {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return time24(new Date(2000, 0, 15, hours || 0, minutes || 0));
}

// Every half hour of the day, for the time picker ("00:00" ... "23:30").
export const HALF_HOURS = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
);

// The Settings row's subtitle. `lead` is the session reminder time in words ("30 minutes"), or null.
export function settingsLine(status: PushStatus | null, lead: string | null) {
  if (status === 'ask') return t('shared.notify.row.offPhone');
  if (status === 'blocked') return t('shared.notify.row.offSettings');
  if (status === 'on') return lead ? t('shared.notify.row.onLead', { lead }) : t('shared.notify.row.on');
  return lead ? t('shared.notify.row.lead', { lead }) : t('shared.notify.row.remindersOff');
}

// Should the phone register again? When the token or the person changed, or after 12 hours.
export function needsRegister(
  saved: { token: string; person: string; at: number } | null,
  token: string,
  person: string,
  now = Date.now(),
) {
  return !saved || saved.token !== token || saved.person !== person || now - saved.at > 12 * 3_600_000;
}
