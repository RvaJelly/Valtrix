// The calendar states of Voltrix Coach (PLAN C4, coach area 5): the Calendar tab, a session, booking a session or a
// repeat, a client's sessions and Settings › Online booking. Rows the base fixtures do not have, on the fixtures'
// clock (Monday 16 November 2026, 09:00 in Johannesburg): two sessions this morning still to mark (one with Layla, whose
// name is in Arabic script, and blocked time with no client), a repeat booking of Sipho's every Wednesday at 07:00, a
// session Lerato booked in Voltrix on her pack with a note, a paid session Sipho cancelled in Voltrix, blocked time
// tomorrow, two times clients asked for today, and three more clients (more than
// six, so the client picker can be searched; one with her own price, one whose name has an accent).
//
// Ids start with `ca1e` (fixtures/ids.mjs). The base fixtures already answer every function these screens call
// (series_clashes, change_series, set_series_end, book_series, booking_preview, booking_requests_for_me): a state that
// needs another answer gives it in a hook (`clashes`, `refuseSameWeek`). The steps find what they press by the test id
// the app gives it, or, on a build from before this package gave it one, by its English words (the English diff opens
// these states on that build too).
import { Refusal } from '../fake/server.mjs';
import { ids } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-calendar';
const id = (n) => fixtureId('ca1e', n);
const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();
const atDec = (day, time) => new Date(`2026-12-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();

export const calendarIds = {
  laylaEarly: id(0x101), // today 06:00, online, ended: to mark
  groupClass: id(0x102), // today 07:00, blocked time with no client, ended: to mark
  siphoRepeat1: id(0x103), // Wednesday 18 November 07:00, Sipho's repeat
  siphoRepeat2: id(0x104),
  siphoRepeat3: id(0x105),
  leratoBooked: id(0x106), // Wednesday 18 November 17:00, booked by Lerato in Voltrix, on her pack, with a note
  siphoCancelled: id(0x107), // Friday 13 November, paid, cancelled by Sipho in Voltrix
  admin: id(0x108), // tomorrow 13:00, blocked time with no client and no place
  siphoSeries: id(0x201),
  askLerato: id(0x301), // today 12:00
  askLayla: id(0x302), // today 16:00
  amahle: id(0x401), // her own price
  ben: id(0x402),
  chloe: id(0x403), // an accented name, found by typing "chloe"
  gone: id(0xfff), // a session that is not there
};

const session = (fields) => ({
  trainer_id: ids.thandi,
  status: 'scheduled',
  currency: 'ZAR',
  online: false,
  created_at: '2026-11-02T08:00:00.000Z',
  ...fields,
});

const client = (key, fields) => ({
  id: calendarIds[key],
  trainer_id: ids.thandi,
  status: 'active',
  created_at: '2026-11-03T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-11-03T08:00:00.000Z',
  invite_status: 'waiting',
  user_id: null,
  ...fields,
});

export const tables = {
  clients: [
    client('amahle', { first_name: 'Amahle', last_name: 'Zungu', email: 'amahle@example.com', session_price_cents: 50000 }),
    client('ben', { first_name: 'Ben', last_name: 'Carter', email: 'ben@example.com' }),
    client('chloe', { first_name: 'Chloé', last_name: 'Martin', email: 'chloe@example.com' }),
  ],
  session_series: [
    {
      id: calendarIds.siphoSeries,
      trainer_id: ids.thandi,
      client_id: ids.linkSipho,
      weekday: 3,
      start_time: '07:00:00',
      duration_minutes: 60,
      time_zone: 'Africa/Johannesburg',
      location: 'Zoo Lake park',
      price_cents: 45000,
      starts_on: '2026-11-18',
      ends_on: null,
      made_until: '2027-02-03',
      created_at: '2026-11-10T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z',
    },
  ],
  sessions: [
    session({
      id: calendarIds.laylaEarly,
      client_id: ids.linkLayla,
      starts_at: at(16, '06:00'),
      duration_minutes: 45,
      online: true,
      price_cents: 45000,
    }),
    session({
      id: calendarIds.groupClass,
      client_id: null,
      title: 'Group class',
      starts_at: at(16, '07:00'),
      duration_minutes: 60,
      location: 'Main gym',
      price_cents: null,
      currency: null,
    }),
    ...[
      [calendarIds.siphoRepeat1, at(18, '07:00')],
      [calendarIds.siphoRepeat2, at(25, '07:00')],
      [calendarIds.siphoRepeat3, atDec(2, '07:00')],
    ].map(([sid, starts]) =>
      session({
        id: sid,
        client_id: ids.linkSipho,
        starts_at: starts,
        duration_minutes: 60,
        location: 'Zoo Lake park',
        price_cents: 45000,
        series_id: calendarIds.siphoSeries,
      }),
    ),
    session({
      id: calendarIds.leratoBooked,
      client_id: ids.linkLerato,
      starts_at: at(18, '17:00'),
      duration_minutes: 45,
      location: 'Zoo Lake park',
      price_cents: 32000,
      pack_id: ids.pack,
      booked_by: ids.lerato,
      client_note: 'Can we work on my knee today?',
      created_at: '2026-11-15T14:20:00.000Z',
    }),
    session({
      id: calendarIds.siphoCancelled,
      client_id: ids.linkSipho,
      starts_at: at(13, '10:00'),
      duration_minutes: 60,
      location: 'Zoo Lake park',
      status: 'cancelled',
      price_cents: 45000,
      paid_on: '2026-11-10',
      paid_method: 'cash',
      marked_at: at(12, '20:15'),
      cancelled_by: ids.sipho,
    }),
    session({
      id: calendarIds.admin,
      client_id: null,
      title: 'Admin',
      starts_at: at(17, '13:00'),
      duration_minutes: 30,
      price_cents: null,
      currency: null,
    }),
  ],
  booking_requests: [
    {
      id: calendarIds.askLerato,
      trainer_id: ids.thandi,
      client_id: ids.linkLerato,
      user_id: ids.lerato,
      starts_at: at(16, '12:00'),
      duration_minutes: 45,
      note: 'Over lunch if you can',
      status: 'pending',
      created_at: at(15, '19:30'),
    },
    {
      id: calendarIds.askLayla,
      trainer_id: ids.thandi,
      client_id: ids.linkLayla,
      user_id: ids.layla,
      starts_at: at(16, '16:00'),
      duration_minutes: 60,
      status: 'pending',
      created_at: at(16, '08:10'),
    },
  ],
};

// ---------- Answers the base fixtures do not give ----------

// series_clashes finds two weeks taken in the next 12: one by a client, one by a session with no client and no title,
// which the database names with its stand-in "Session" (20261011120000_round3.sql:1020).
export const CLASHES = [
  { day: '2026-11-24', starts_at: at(24, '08:00'), duration_minutes: 60, name: 'ليلى حسن' },
  { day: '2026-12-01', starts_at: atDec(1, '08:30'), duration_minutes: 30, name: 'Session' },
];

// A hook (fake/postgrest.mjs runs `hooks.rpc` before the handler; a Refusal with status 200 answers with its body).
export const clashes = {
  rpc(fn) {
    if (fn === 'series_clashes') throw new Refusal(200, CLASHES);
  },
};

// Stopping the repeat from a session Sipho cancelled (25 November): set_series_end answers the booked sessions after the
// new end, here the one on 2 December, which the app then removes (lib/repeats.ts stopRepeat). A booked session goes
// back to the Calendar once stopped; a cancelled one stays on its page, which shows the repeat's new end.
export const repeatEnds = {
  rpc(fn) {
    if (fn === 'set_series_end') throw new Refusal(200, [calendarIds.siphoRepeat3]);
  },
};

// "This and later" refused for a day outside the session's week, as change_series refuses it
// (20261011120000_round3.sql:851).
export const refuseSameWeek = {
  rpc(fn, _args, req) {
    if (fn === 'change_series') req.ctx.refuse('pickDayInSame');
  },
  // The browser logs the refusal's answer.
  expectConsole: [/status of 400/],
};

// ---------- Steps ----------

const FAILED = /Failed to load resource: net::ERR_FAILED/;
export const expectFailed = [FAILED];

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, state = 'visible', timeout = 10000) {
  return locator.waitFor({ state, timeout }).then(
    () => true,
    () => false,
  );
}

// What to press: the element with the test id, or else the one with these English words, as its label or its text
// (a build from before the test id). Only what is on screen counts: a sheet's words can also be on the page under it.
function target(page, testId, english) {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  return loc.filter({ visible: true }).first();
}

export async function press(page, testId, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.click();
  else await complain(page, `calendar: no ${testId} to press`);
}

export async function type(page, testId, text, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.fill(text);
  else await complain(page, `calendar: no ${testId} to type in`);
}

export async function expectShown(page, testId, english = null) {
  if (!(await shows(target(page, testId, english)))) await complain(page, `calendar: ${testId} never showed`);
}

// The n-th day of the Calendar's week strip (0 is the strip's first day). The strip is the tablist of seven tabs: on a
// wide screen the tab bar, a tablist too, comes before it in the page, and the English diff's base build has no test
// id on the strip (calendar-week), so the count tells them apart on both builds.
export async function pressDay(page, n) {
  const lists = page.locator('[role="tablist"]');
  for (let i = 0, count = await lists.count(); i < count; i += 1) {
    const tabs = lists.nth(i).locator('[role="tab"]');
    if ((await tabs.count()) !== 7) continue;
    const tab = tabs.nth(n);
    if (await shows(tab)) await tab.click();
    else await complain(page, `calendar: no day ${n} in the week strip`);
    return;
  }
  await complain(page, 'calendar: no week strip of seven days');
}

// A start time in the booking form, by its label: the time as the person reads it, which is the stored time in the
// harness's English (a 24-hour clock).
export async function pressTime(page, time) {
  const chip = page.locator(`[data-testid="time-${time}"]`).or(page.locator(`[role="button"][aria-label="${time}"]`)).first();
  if (await shows(chip)) await chip.click();
  else await complain(page, `calendar: no start time ${time}`);
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records its words).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `calendar: no dialog ${what}`);
}

// This phone gives no wall clock for another zone (design-worldwide 4.7): Intl.DateTimeFormat refuses a timeZone, as
// on a phone without the zone data. The app starts again with that, so lib/zones.ts zoneWorks() is false.
export async function noZoneClock(page) {
  await page.addInitScript(() => {
    const Native = Intl.DateTimeFormat;
    function Broken(locales, options) {
      if (options && options.timeZone) throw new RangeError('Invalid time zone specified');
      return new Native(locales, options);
    }
    Broken.prototype = Native.prototype;
    Broken.supportedLocalesOf = Native.supportedLocalesOf;
    Intl.DateTimeFormat = Broken;
  });
  await page.reload();
}

// Sipho cancelled the repeat's session of 25 November in Voltrix, and the page opens again.
export async function siphoCancelsWeekTwo(page, s) {
  const row = s.fake.db.rows('sessions').find((x) => x.id === calendarIds.siphoRepeat2);
  row.status = 'cancelled';
  row.cancelled_by = ids.sipho;
  row.marked_at = at(16, '08:30');
  await page.reload();
}

// The trainer moved to another zone than this phone's (Lagos is an hour behind Johannesburg), and the app starts again.
export async function trainerInLagos(page, s) {
  const me = s.fake.db.rows('profiles').find((p) => p.id === ids.thandi);
  me.time_zone = 'Africa/Lagos';
  await page.reload();
}
