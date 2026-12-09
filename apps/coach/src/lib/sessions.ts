import { t, type Key } from '@/i18n/runtime';
import type { Client } from '@/lib/clients';
import { dayOffset, listText, longDate, time24, unitText } from '@/lib/format';
import type { PayMethod } from '@/lib/paid';

export type SessionStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

export type Session = {
  id: string;
  client_id: string | null;
  title: string | null;
  starts_at: string;
  duration_minutes: number;
  location: string | null;
  notes: string | null;
  status: SessionStatus;
  // A video call in the apps instead of meeting in person.
  online: boolean;
  // What it costs, kept from when it was booked (0 is free; null: no price known), in this currency.
  price_cents: number | null;
  currency: string | null;
  // When it was last marked done, no-show or cancelled (null while booked).
  marked_at: string | null;
  // The repeat booking that made it (null: a one-off).
  series_id: string | null;
  // The pack it uses (its price is then the pack's share).
  pack_id: string | null;
  // The day it was marked paid and how (never for a pack session: its pack is paid instead).
  paid_on: string | null;
  paid_method: PayMethod | null;
  // The person who booked it in Voltrix (null when the trainer booked it), the person who cancelled
  // it in Voltrix, and what the client wrote when booking.
  booked_by: string | null;
  cancelled_by: string | null;
  client_note: string | null;
  // When the row was made (when the client booked it, for "Booked by").
  created_at?: string;
  clients: Pick<Client, 'first_name' | 'last_name' | 'user_id'> | null;
};

export const SESSION_COLUMNS =
  'id, client_id, title, starts_at, duration_minutes, location, notes, status, online, price_cents, currency, marked_at, series_id, pack_id, paid_on, paid_method, booked_by, cancelled_by, client_note, created_at, clients(first_name, last_name, user_id)';

// A session can be marked done or as a no-show from 15 minutes before it starts (the database's
// rule too).
export const MARK_GRACE_MS = 15 * 60_000;

export function canMark(s: Pick<Session, 'starts_at'>, now = Date.now()) {
  return new Date(s.starts_at).getTime() - MARK_GRACE_MS <= now;
}

// Booked, has ended, and nobody has said what happened yet.
export function toMark(s: Pick<Session, 'status' | 'starts_at' | 'duration_minutes'>, now = Date.now()) {
  return s.status === 'scheduled' && endOf(s).getTime() <= now;
}

// A status's words, by key: 'Booked', 'Done', 'Cancelled', 'No-show'.
export const STATUS_KEYS = {
  scheduled: 'coach.calendar.status.scheduled',
  completed: 'coach.calendar.status.completed',
  cancelled: 'coach.calendar.status.cancelled',
  no_show: 'coach.calendar.status.noShow',
} as const satisfies Record<SessionStatus, Key>;

// The same words in the person's language, read when used (each property is a getter), for the screens that still
// index this record.
export const SESSION_STATUS = {} as Record<SessionStatus, string>;
for (const status of Object.keys(STATUS_KEYS) as SessionStatus[]) {
  Object.defineProperty(SESSION_STATUS, status, { enumerable: true, get: () => t(STATUS_KEYS[status]) });
}

// The lengths the booking form offers, in minutes.
export const LENGTHS = [30, 45, 60, 90, 120] as const;

// A session's length in words, as the booking form's choices show it: '30 min', '45 min', '1 hour', '1.5 hours',
// '2 hours' (CLDR's unit patterns: short minutes, hours in full).
export function lengthLabel(minutes: number): string {
  return minutes < 60 ? unitText(minutes, 'minute') : unitText(minutes / 60, 'hour', 'long');
}

// The choices of the booking form's length: minutes to words, read when drawn.
export function durationOptions(): Record<string, string> {
  return Object.fromEntries(LENGTHS.map((m) => [String(m), lengthLabel(m)]));
}

// Bookable start times, every 15 minutes from 04:00 to 23:00, as clients booking online can pick quarter
// hours too (06:45 after a 45-minute session). Stored and compared as 'HH:MM'; shown with hoursTime() (lib/hours.ts) in
// the person's hour cycle.
export const START_TIMES = Array.from({ length: 77 }, (_, i) => {
  const minutes = 4 * 60 + i * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

// Whether a session has a name of its own: a client or a title. One without (time the trainer blocked with no
// title) is 'untitled', and its sentences are their own branch of the message (design-worldwide 7.8).
export function sessionWho(s: Pick<Session, 'title' | 'clients'>): 'named' | 'untitled' {
  if (s.clients) return 'named';
  return s.title ? 'named' : 'untitled';
}

// The session's own name, for a sentence's {name}: the client's name, else its title, else '' (its sentences take
// their untitled branch, so a translated word never goes into another message, design-worldwide 1.9).
export function ownName(s: Pick<Session, 'title' | 'clients'>) {
  if (s.clients) return [s.clients.first_name, s.clients.last_name].filter(Boolean).join(' ');
  return s.title ?? '';
}

// The session's name on its own, as a title: the client's name, else its title, else 'Session'.
export function sessionName(s: Pick<Session, 'title' | 'clients'>) {
  return sessionWho(s) === 'named' ? ownName(s) : t('coach.calendar.session.untitled');
}

// "Sam Jones and Pieter Botha", "Sam Jones, Pieter Botha and 2 more": the names as a label under a row. Sessions with
// no name are counted among the more, never named ("Sam Jones and 1 more"), and only those: "2 sessions".
export function namesOf(sessions: Pick<Session, 'title' | 'clients'>[]) {
  const names = sessions.filter((s) => sessionWho(s) === 'named').map(ownName);
  const unnamed = sessions.length - names.length;
  if (!unnamed && names.length <= 2) return listText(names);
  if (names.length >= 2) {
    return t('coach.calendar.names.andMore', { first: names[0], second: names[1], more: sessions.length - 2 });
  }
  if (names.length === 1) return t('coach.calendar.names.oneAndMore', { first: names[0], more: unnamed });
  return t('coach.calendar.names.untitled', { count: unnamed });
}

export function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// The first day of the week of `date`: Monday unless `firstDay` (ISO, 1 Monday … 7 Sunday) says otherwise. Week strips
// pass fmt().firstDay(), the person's first day of the week (design-worldwide 4.8); earnings and the rest stay on
// Monday weeks.
export function startOfWeek(date: Date, firstDay = 1) {
  const d = startOfDay(date);
  return addDays(d, -((d.getDay() - (firstDay % 7) + 7) % 7));
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// YYYY-MM-DD in local time, for passing a day between screens.
export function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function fromDayKey(key: string | undefined) {
  const match = key?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : startOfDay(new Date());
}

// 'HH:MM' on the phone's clock, as START_TIMES and the database hold times, whatever the person's hour cycle.
export function timeKey(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function combine(day: Date, time: string) {
  const [h, m] = time.split(':').map(Number);
  const d = startOfDay(day);
  d.setHours(h, m);
  return d;
}

// '18:00' (or '6:00 PM'), in the person's hour cycle.
export function formatTime(date: Date) {
  return time24(date);
}

// 'Today', 'Tomorrow' or 'Monday 12 October'.
export function formatDay(date: Date, today = new Date()) {
  const offset = dayOffset(date, today);
  if (offset === 0) return t('format.app.day.today');
  if (offset === 1) return t('format.app.day.tomorrow');
  return longDate(date, today);
}

export function endOf(s: Pick<Session, 'starts_at' | 'duration_minutes'>) {
  return new Date(new Date(s.starts_at).getTime() + s.duration_minutes * 60_000);
}

export function overlaps(
  a: Pick<Session, 'starts_at' | 'duration_minutes'>,
  b: Pick<Session, 'starts_at' | 'duration_minutes'>,
) {
  return new Date(a.starts_at) < endOf(b) && new Date(b.starts_at) < endOf(a);
}
