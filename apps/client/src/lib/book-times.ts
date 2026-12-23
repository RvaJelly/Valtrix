// The words and choices of booking a time in Voltrix, worked out on the trainer's days and times as
// the database answers them ('YYYY-MM-DD', 'HH:MM'), never converted on the phone. No React Native: the unit
// checks load it as it is. Days go into messages as their 'YYYY-MM-DD' key (that day wherever the phone is) and
// times as a Date on the phone's clock at that hour, so both show in the person's formats and hour cycle.

import { t, type Key } from '@/i18n/runtime';
import { errorKey } from '@/lib/errors';
import { dayOffset, unitText } from '@/lib/format';

// A trainer's 'HH:MM' as a time on the phone's clock (1 January 2000, a day with no change of clocks), for a
// message's {time, time, short}: '07:00', or '7:00 am' on a 12-hour clock. The time chips' keys and test ids keep
// the 'HH:MM'.
export function clockTime(hhmm: string): Date {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  return new Date(2000, 0, 1, m ? Number(m[1]) : 0, m ? Number(m[2]) : 0);
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

// The heading of each group of times.
export const DAY_PART_KEYS: Record<DayPart, Key> = {
  morning: 'client.booking.book.part.morning',
  afternoon: 'client.booking.book.part.afternoon',
  evening: 'client.booking.book.part.evening',
};

// Times grouped as the day goes: before 12:00 morning, before 17:00 afternoon, then evening, by the trainer's
// 'HH:MM' (the hours stay these in every language). Empty groups are left out.
export function dayParts<T extends { local_time: string }>(times: T[]): { part: DayPart; times: T[] }[] {
  const groups: { part: DayPart; times: T[] }[] = [
    { part: 'morning', times: [] },
    { part: 'afternoon', times: [] },
    { part: 'evening', times: [] },
  ];
  for (const time of times) {
    const hhmm = time.local_time.slice(0, 5);
    groups[hhmm < '12:00' ? 0 : hhmm < '17:00' ? 1 : 2].times.push(time);
  }
  return groups.filter((g) => g.times.length > 0);
}

// The button: "Book Tue 13 Oct · 07:00" when the trainer books instantly, "Ask Thandi for Tue 13 Oct ·
// 07:00" when they approve each time first. `first` is the trainer's first name, '' when they have none.
export function bookLabel(mode: 'auto' | 'approve', day: string, time: string, first: string): string {
  return t('client.booking.book.submit', {
    mode: mode === 'auto' ? 'auto' : 'approve',
    person: personOf(first),
    name: first,
    day,
    time: clockTime(time),
  });
}

// How long before a session the person may still cancel in the app: 120 → "2 hours", 1440 → "1 day",
// 90 → "90 minutes", in CLDR's unit words (plurals of the language). Null when they can't cancel in the app at
// all.
export function cancelLabel(minutes: number | null): string | null {
  if (minutes == null) return null;
  if (minutes > 0 && minutes % 1440 === 0) return unitText(minutes / 1440, 'day', 'long');
  if (minutes > 0 && minutes % 60 === 0) return unitText(minutes / 60, 'hour', 'long');
  return unitText(minutes, 'minute', 'long');
}

// Whether the person may still cancel this session in the app: booked, and before its cut-off.
export function canCancel(s: { status: string; cancel_until?: string | null }, now: number = Date.now()): boolean {
  if (s.status !== 'scheduled' || !s.cancel_until) return false;
  const until = Date.parse(s.cancel_until);
  return Number.isFinite(until) && until > now;
}

// The pack a session with this trainer on `day` would use, as the database picks it: sold on or before
// the day, not ended by it, with room; the one ending first (no end last), then the oldest sale. A hint
// only: the database decides when the time is booked.
export function packForDay<
  P extends { trainer_id: string; sold_on: string; expires_on: string | null; sessions_left: number },
>(packs: P[], trainerId: string, day: string): P | null {
  const fits = packs.filter(
    (p) =>
      p.trainer_id === trainerId &&
      p.sessions_left > 0 &&
      p.sold_on <= day &&
      (p.expires_on == null || p.expires_on >= day),
  );
  fits.sort((a, b) => {
    if (a.expires_on !== b.expires_on) {
      if (a.expires_on == null) return 1;
      if (b.expires_on == null) return -1;
      return a.expires_on < b.expires_on ? -1 : 1;
    }
    return a.sold_on < b.sold_on ? -1 : a.sold_on > b.sold_on ? 1 : 0;
  });
  return fits[0] ?? null;
}

// The words of a trainer's answer, shown once on Home (or Plan › Sessions). `when` is the time asked for: a Date,
// or, from a caller that writes it itself, the words "{shortDate} at {time24}". `first` is the trainer's first name.
export function answerLine(
  kind: 'booking_answered' | 'training_answered',
  payload: Record<string, unknown>,
  first: string,
  when: string | Date,
): string {
  const person = personOf(first);
  if (kind === 'booking_answered') {
    const outcome = payload.approved === true ? 'approved' : 'declined';
    if (typeof when === 'string') return t('client.booking.answer.timeWords', { outcome, person, name: first, when });
    return t('client.booking.answer.time', { outcome, person, name: first, at: when, year: yearOf(when) });
  }
  return t('client.booking.answer.training', {
    outcome: payload.accepted === true ? 'accepted' : 'declined',
    person,
    name: first,
  });
}

// Whether a time is this year: a message then leaves the year out of its date.
export function yearOf(at: Date, now: Date = new Date()): 'this' | 'another' {
  return at.getFullYear() === now.getFullYear() ? 'this' : 'another';
}

// How long ago a request went, for “Request sent …” and “Asked …”: now (under a minute), recent (within the week, a
// relative time) or older (the day), as ago() words it.
export function askedAge(at: Date, now = new Date()): 'now' | 'recent' | 'older' {
  if (!((now.getTime() - at.getTime()) / 60_000 >= 1)) return 'now';
  return dayOffset(at, now) <= -7 ? 'older' : 'recent';
}

// How a sentence names a trainer: by their first name, or as "your trainer" when they have none ('').
export function personOf(first: string): 'named' | 'unknown' {
  return first ? 'named' : 'unknown';
}

// The first name a trainer goes by in a sentence: their own first name, else their business name, else
// `fallback` ("Your trainer" when left out; '' asks for nothing, for a sentence that words the no-name case itself).
export function firstOf(who: { trainer_name?: string | null; business_name?: string | null }, fallback?: string) {
  return who.trainer_name?.trim().split(/\s+/)[0] || who.business_name?.trim() || (fallback ?? yourTrainer());
}

// "Your trainer", for a trainer with no name, standing alone as a title or a name.
export function yourTrainer(): string {
  return t('client.booking.trainer.unnamed');
}

// Where a refused booking leaves the page: the time went or the rules changed (load the times again),
// a limit was reached (wait), or the person can't book now at all (load what the trainer allows again).
// Told apart by the refusal's key in the error map (design-worldwide 7.9), never by its words, which may be
// in another language: book_slot's own refusals, and self_booker's, which book_slot asks first.
export const REFUSAL_KEYS: Record<'times' | 'limit' | 'info', readonly string[]> = {
  times: [
    'errors.server.timeTakenPickAnother',
    'errors.server.timeTooSoonBook',
    'errors.server.dayTooFarAhead',
    'errors.server.timeIsntOpenBooking',
  ],
  limit: ['errors.server.sessionsBookedAlreadyBook', 'errors.server.bookedLotTodayTry'],
  info: [
    'errors.server.trainerPausedSessionsMessage',
    'errors.server.trainerDoesntTakeBookings',
    'errors.server.trainerCantTakeBookings',
    'errors.server.bookOwnTrainerOnly',
  ],
};

// ask_trainer's refusal when the trainer went out of reach (ghost mode, or no longer on Voltrix), by its key: the
// ask sheet closes on it instead of showing an error (tests/booking-keys.test.ts reads it from the migrations).
export const NOT_TAKING_KEY = 'errors.server.trainerIsntTakingRequests';

export function bookingRefusal(error: unknown): 'times' | 'limit' | 'info' | null {
  const key = errorKey(error);
  if (!key) return null;
  for (const kind of ['times', 'limit', 'info'] as const) {
    if (REFUSAL_KEYS[kind].includes(key)) return kind;
  }
  return null;
}
