/// <reference types="node" />
// "This year" on the calendar dates are shown in (PLAN M3b; K1's review minor 4). A message leaves the year out of a
// date only when that date is in this year, and the format core decides that for the date itself (fmt(now).date) in
// the format zone (formatPrefs().timeZone), else on the phone's clock. lib/format.ts sameYear() asks the same calendar
// for the year selects (book-times.ts yearOf(), the answer notice, Home's waiting rows, Plan's waiting row) and for
// shortDate, so near New Year a date shows its year exactly when it is another year there. Also the Home and Plan
// sentences that now take the date and the times as arguments, and the answer notice's one copy (option B).
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { yearOf } from '@/lib/book-times';
import { dateText, longDate, sameYear, shortDate, timeRange } from '@/lib/format';

process.env.TZ = 'Africa/Johannesburg';

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
// Isolation marks, which change no word (DESIGN 1.7).
const MARKS = /[\u2066-\u2069]/g;
const words = (s: string) => s.replace(MARKS, '');

function english(hourCycle: 'h12' | null = null) {
  activate('en', en, { formats: { ...KEPT, region: 'ZA', hourCycle }, device: NO_DEVICE });
}

// An instant given as a wall clock in a zone, from its offset (minutes east of UTC) at that moment.
const at = (iso: string, offsetMinutes: number) => new Date(Date.parse(`${iso}Z`) - offsetMinutes * 60_000);
const TOKYO = 9 * 60; // UTC+9, no daylight saving: east of Johannesburg (UTC+2)
const NEW_YORK = -5 * 60; // UTC-5 in winter: west of Johannesburg

test('a date on 31 December at 23:30 in a zone east of the phone is another year than 00:30 there, the same year on the phone', () => {
  english();
  const date = at('2026-12-31T23:30:00', TOKYO); // 16:30 on 31 December in Johannesburg
  const now = at('2027-01-01T00:30:00', TOKYO); // 17:30 on 31 December in Johannesburg
  assert.equal(sameYear(date, now, 'Asia/Tokyo'), false);
  assert.equal(sameYear(date, now, null), true, 'on the phone’s clock both are 31 December 2026');
  // Twenty minutes earlier, both are in 2026 in Tokyo too.
  assert.equal(sameYear(date, at('2026-12-31T23:50:00', TOKYO), 'Asia/Tokyo'), true);
});

test('the reverse: a date on 31 December at 23:30 in a zone west of the phone is already next year on the phone', () => {
  english();
  const date = at('2026-12-31T23:30:00', NEW_YORK); // 06:30 on 1 January 2027 in Johannesburg
  const now = at('2027-01-01T00:30:00', NEW_YORK); // 07:30 on 1 January 2027 in Johannesburg
  assert.equal(sameYear(date, now, 'America/New_York'), false);
  assert.equal(sameYear(date, now, null), true, 'on the phone’s clock both are 1 January 2027');
  const before = at('2026-12-31T22:00:00', NEW_YORK); // 05:00 on 1 January 2027 in Johannesburg
  assert.equal(sameYear(date, before, 'America/New_York'), true);
});

test('with no format zone (the phones today), the phone’s clock decides, as the date formatter does', () => {
  english();
  const lastDay = new Date(2026, 11, 31, 23, 30);
  const firstDay = new Date(2027, 0, 1, 0, 10);
  assert.equal(sameYear(lastDay, firstDay), false);
  assert.equal(yearOf(lastDay, firstDay), 'another');
  assert.equal(yearOf(firstDay, new Date(2027, 0, 1, 9, 0)), 'this');
  assert.equal(shortDate(lastDay, firstDay), 'Thu 31\u00a0Dec\u00a02026');
  assert.equal(shortDate(firstDay, firstDay), 'Fri 1\u00a0Jan');
});

test('the year select and the date formatter agree around New Year on phones in other zones', () => {
  english();
  const saved = process.env.TZ;
  try {
    for (const zone of ['Pacific/Kiritimati', 'Asia/Tokyo', 'Africa/Johannesburg', 'Europe/London', 'America/New_York', 'Pacific/Pago_Pago']) {
      process.env.TZ = zone;
      // A new phone zone while the app runs is not this test's question: the formatters start fresh in each.
      english();
      // Every half hour from 30 December to 2 January (UTC), against a few moments of the same days.
      for (let h = 0; h < 96; h += 1.5) {
        const date = new Date(Date.UTC(2026, 11, 30) + h * 3_600_000);
        for (const n of [0, 23, 47, 71]) {
          const now = new Date(Date.UTC(2026, 11, 30, 12) + n * 3_600_000);
          const shown = shortDate(date, now);
          const withYear = /20\d\d/.test(shown);
          assert.equal(withYear, !sameYear(date, now), `${zone}: ${date.toISOString()} at ${now.toISOString()} shows “${shown}”`);
          assert.equal(yearOf(date, now), withYear ? 'another' : 'this');
        }
      }
    }
  } finally {
    process.env.TZ = saved;
  }
});

test('a zone this phone can’t work out falls back to the phone’s clock', () => {
  english();
  const date = at('2026-12-31T23:30:00', TOKYO);
  const now = at('2027-01-01T00:30:00', TOKYO);
  mock.method(Intl, 'DateTimeFormat', function broken() {
    throw new RangeError('Unsupported time zone');
  });
  try {
    assert.equal(sameYear(date, now, 'Asia/Tokyo'), true);
  } finally {
    mock.restoreAll();
  }
});

test('the answer notice’s sentences are K1’s only: K3’s copies are gone', () => {
  const keys = new Set(en.keys as readonly string[]);
  for (const key of ['client.booking.answer.time', 'client.booking.answer.timeWords', 'client.booking.answer.training']) {
    assert.equal(keys.has(key), false, key);
  }
  assert.equal(keys.has('client.home.answer.time'), true);
  english();
  // Messages format their dates at the real clock, so the dates are in this year and the last.
  const year = new Date().getFullYear();
  const asked = new Date(year, 9, 9, 14, 0);
  const lastYear = new Date(year - 1, 9, 9, 14, 0);
  const args = { outcome: 'approved', person: 'named', name: 'Thandi', known: 'yes' } as const;
  assert.equal(
    words(t('client.home.answer.time', { ...args, at: asked, year: yearOf(asked) })),
    `Thandi approved ${shortDate(asked)} at 14:00.`,
  );
  assert.equal(
    words(t('client.home.answer.time', { ...args, at: lastYear, year: yearOf(lastYear) })),
    `Thandi approved ${shortDate(lastYear)} at 14:00.`,
  );
  assert.match(shortDate(lastYear), new RegExp(`\u00a0${year - 1}$`));
});

test('Home’s next session: the day and the times are arguments, and the English reads as the card shows it', () => {
  english();
  // Messages format their dates at the real clock: a day in this year, as longDate and dateText write it.
  const year = new Date().getFullYear();
  const start = new Date(year, 9, 9, 7, 0);
  const end = new Date(year, 9, 9, 8, 0);
  const day = dateText(start, 'weekdayDayMonth');
  const base = { soon: 'no', when: start, start, from: start, to: end, person: 'named', name: 'Thandi Nkosi', where: 'place', place: 'Gym' } as const;
  assert.equal(words(t('client.home.next.spoken', { ...base, day: 'today' })), 'Next session, today, 07:00–08:00 with Thandi Nkosi, Gym');
  assert.equal(words(t('client.home.next.spoken', { ...base, day: 'tomorrow', where: 'online' })), 'Next session, tomorrow, 07:00–08:00 with Thandi Nkosi, Video call');
  assert.equal(
    words(t('client.home.next.spoken', { ...base, day: 'later', person: 'unknown', name: '', where: 'none' })),
    `Next session, ${longDate(start)}, 07:00–08:00 with your trainer`,
  );
  assert.equal(
    words(t('client.home.waiting.when', { year: 'this', start, from: start, to: end })),
    `${day} · 07:00–08:00`,
  );
  // On a 12-hour clock too it reads as the session rows' timeRange() does: CLDR's interval, one "am" for both ends.
  english('h12');
  assert.equal(timeRange(start, end), '7:00\u2009–\u20098:00\u202fam');
  assert.equal(t('client.home.waiting.when', { year: 'this', start, from: start, to: end }), `${day} · ${timeRange(start, end)}`);
  assert.equal(
    words(t('client.home.next.spoken', { ...base, day: 'today' })),
    `Next session, today, ${timeRange(start, end)} with Thandi Nkosi, Gym`,
  );
  assert.equal(
    t('client.workouts.plan.request.title', { year: 'thisYear', day: start, from: start, to: end }),
    `${shortDate(start)} · ${timeRange(start, end)}`,
  );
  english();
});

test('Plan’s waiting row: one message for the day and the times, its separator in the catalogue', () => {
  english();
  // Messages format their dates at the real clock: the day as shortDate writes it, this year and the last.
  const year = new Date().getFullYear();
  const start = new Date(year, 9, 19, 10, 0);
  const end = new Date(year, 9, 19, 11, 0);
  const last = new Date(year - 1, 9, 19, 10, 0);
  assert.equal(t('client.workouts.plan.request.title', { year: 'thisYear', day: start, from: start, to: end }), `${shortDate(start)} · 10:00–11:00`);
  assert.equal(
    t('client.workouts.plan.request.title', { year: 'otherYear', day: last, from: last, to: end }),
    `${shortDate(last)} · 10:00–11:00`,
  );
  assert.match(shortDate(last), new RegExp(`\u00a0${year - 1}$`));
  assert.equal(
    words(
      t('client.workouts.plan.request.spoken', {
        year: 'thisYear',
        day: start,
        from: start,
        to: end,
        trainer: 'none',
        name: '',
        age: 'now',
        when: start,
        status: 'waiting',
      }),
    ),
    `${shortDate(start)} · 10:00–11:00, Asked just now, Waiting`,
  );
});
