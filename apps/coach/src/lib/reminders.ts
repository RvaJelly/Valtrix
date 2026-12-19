import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { t } from '@/i18n';
import { unitText } from '@/lib/format';
import { permissionState, replaceReminders } from '@/lib/notify';
import { ownName, SESSION_COLUMNS, sessionWho, type Session } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';

export type Reminder = {
  sessionId: string;
  at: Date;
  title: string;
  body: string;
};

// How long before a session the trainer is reminded, in minutes. 0 means no reminders.
const REMINDER_MINUTES = [0, 10, 15, 30, 60, 120, 1440];

// The choices, minutes to words ('Off', '10 min', '1 hour', '24 hours'), read in the person's language when used:
// each property is a getter.
export const REMINDER_OPTIONS = {} as Record<string, string>;
// The choice for no reminders.
const OFF = '0';
for (const minutes of REMINDER_MINUTES) {
  const key = String(minutes);
  Object.defineProperty(REMINDER_OPTIONS, key, {
    enumerable: true,
    get: () => (key === OFF ? t('coach.calendar.reminder.off') : leadLabel(minutes)),
  });
}

export const DEFAULT_REMINDER = 30;

// Reminders are set for booked sessions up to this many days ahead,
// and refreshed each time the app is opened.
const DAYS_AHEAD = 14;

let lead = DEFAULT_REMINDER;

// How long before: '10 min', '1 hour', '2 hours', '1 day' (CLDR's unit patterns: short minutes, hours and whole days
// in full). Other files' sentences take it as their {lead} text.
export function leadLabel(minutes: number) {
  if (minutes >= 1440 && minutes % 1440 === 0) return unitText(minutes / 1440, 'day', 'long');
  if (minutes >= 60) return unitText(minutes / 60, 'hour', 'long');
  return unitText(minutes, 'minute');
}

export function buildReminders(sessions: Session[], minutes: number, now = new Date()): Reminder[] {
  return sessions
    .filter((s) => s.status === 'scheduled')
    .map((s) => {
      const start = new Date(s.starts_at);
      return {
        sessionId: s.id,
        at: new Date(start.getTime() - minutes * 60_000),
        // Shown by the phone, outside the app: plain text, without isolation marks.
        title: t.plain('coach.calendar.reminder.title', { person: sessionWho(s), name: ownName(s), lead: leadLabel(minutes) }),
        body: t.plain('coach.calendar.reminder.body', {
          start,
          where: s.online ? 'online' : s.location ? 'place' : 'none',
          place: s.location ?? '',
        }),
      };
    })
    .filter((r) => r.at > now);
}

// Set the reminder time and reschedule. Never asks for permission: signing in isn't the moment.
export async function setReminderLead(minutes: number) {
  lead = minutes;
  // A new sign-in starts without the last person's card; the refresh works out this person's.
  setOffer(false);
  await refreshReminders();
}

// The reminder card on Home: shown once a session is booked, reminders are on and this phone can still ask.
// Its Turn on is what shows the phone's question. Once answered or put away, it isn't offered again on
// this phone; Settings > Notifications still turns them on.
const OFFERED_KEY = 'voltrix.reminderOffered';
let offer = false;
// Put away during this run (the stored flag can take a moment to be written).
let closed = false;
const offerListeners = new Set<() => void>();

function setOffer(next: boolean) {
  if (offer === next) return;
  offer = next;
  offerListeners.forEach((listener) => listener());
}

function subscribeOffer(listener: () => void) {
  offerListeners.add(listener);
  return () => {
    offerListeners.delete(listener);
  };
}

// The reminder time to offer, or null when there's nothing to offer.
export function useReminderOffer(): number | null {
  return useSyncExternalStore(
    subscribeOffer,
    () => (offer ? lead : null),
    () => null,
  );
}

export async function closeReminderOffer() {
  closed = true;
  setOffer(false);
  await AsyncStorage.setItem(OFFERED_KEY, '1').catch(() => {});
}

async function shouldOffer(sessions: Session[], now: Date) {
  if (closed) return false;
  if (!sessions.some((s) => s.status === 'scheduled' && new Date(s.starts_at) > now)) return false;
  if ((await permissionState()) !== 'ask') return false;
  return !(await AsyncStorage.getItem(OFFERED_KEY).catch(() => null));
}

// One refresh at a time: two at once (like a booking saved as the app comes back to the
// front) could set the same reminder twice. A call during a refresh runs it once more
// afterwards, with the newest bookings and reminder time.
let running: Promise<void> | null = null;
let again = false;

// Call after any booking changes so reminders match the calendar.
export function refreshReminders(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await refreshOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function refreshOnce() {
  try {
    if (lead === 0) {
      setOffer(false);
      return await replaceReminders([]);
    }
    const now = new Date();
    const { data, error } = await supabase
      .from('sessions')
      .select(SESSION_COLUMNS)
      .eq('status', 'scheduled')
      .gte('starts_at', now.toISOString())
      .lt('starts_at', new Date(now.getTime() + DAYS_AHEAD * 86_400_000).toISOString())
      .order('starts_at');
    if (error) return;
    const sessions = data as unknown as Session[];
    await replaceReminders(buildReminders(sessions, lead, now));
    setOffer(await shouldOffer(sessions, now));
  } catch {
    // Reminders are a convenience; never break the app over them.
  }
}
