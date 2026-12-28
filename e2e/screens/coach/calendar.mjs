// The calendar states of Voltrix Coach (PLAN C4, coach area 5), beside routes.mjs's `calendar`, `session`,
// `session-new`, `client-sessions`, `settings-booking` and `settings-calendar`: the Calendar tab with sessions to mark
// and times clients asked for, its sheets, other weeks, a failed load, a phone without other zones' clocks, Sunday-first
// weeks and a 12-hour clock; a session in each status, with its repeat, price, edit, scope and delete questions; booking
// a session or a repeat, with clashes, Until and the client picker; a client's sessions; and Settings › Online booking
// with each of its sheets. The rows and steps are e2e/fixtures/coach-calendar.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  calendarIds as c,
  clashes,
  dialogShown,
  expectFailed,
  expectShown,
  noZoneClock,
  press,
  pressDay,
  pressTime,
  refuseSameWeek,
  repeatEnds,
  siphoCancelsWeekTwo,
  trainerInLagos,
  type,
} from '../../fixtures/coach-calendar.mjs';
import { justBeforeRecording, toastShown, answerYes } from '../../fixtures/shared-blocks.mjs';
import { AUTOMATIC } from '../../fixtures/shared-formats.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';
import { waitReady } from '../../lib/browser.mjs';
import { unreachable } from '../../lib/hooks.mjs';

const thandi = people.thandi;
const fixtures = ['coach-calendar'];
const calendar = { route: '(app)/(tabs)/calendar.tsx', path: '/calendar', as: thandi, fixtures };
const sessionAt = (sid, more = {}) => ({ route: '(app)/sessions/[id].tsx', path: `/sessions/${sid}`, as: thandi, fixtures, ...more });
const book = (query = '', more = {}) => ({ route: '(app)/sessions/new.tsx', path: `/sessions/new${query}`, as: thandi, fixtures, ...more });
const clientSessions = (link, query = '', more = {}) => ({
  route: '(app)/clients/[id]/sessions.tsx',
  path: `/clients/${link}/sessions${query}`,
  as: thandi,
  fixtures,
  ...more,
});
const booking = { route: '(app)/settings/booking.tsx', path: '/settings/booking', as: thandi, fixtures };

// Formats chosen on this phone (src/i18n/storage.ts): the region's own (South Africa's weeks start on Sunday), or a
// 12-hour clock. A choice kept on the phone is sent to the account with set_my_language (design-worldwide 2.5), which
// the language fixture answers.
const withFormats = (formats) => ({ storage: languageSaved('en', { formats }), fixtures: [...fixtures, 'shared-language'] });
const regionFormats = withFormats(AUTOMATIC);
const twelveHours = withFormats({ ...AUTOMATIC, hourCycle: 'h12' });

const failedGet = (path) => ({ ...unreachable((method, p) => method === 'GET' && p === path), expectConsole: expectFailed });
const failedCall = (fn) => ({ ...unreachable((method, p) => method === 'POST' && p === `/rest/v1/rpc/${fn}`), expectConsole: expectFailed });

// Booking a repeat for Sipho on Tuesday at 08:00.
const repeatSipho = `?clientId=${ids.linkSipho}&date=2026-11-17&time=08:00&repeat=1`;

export default [
  // ---------- Calendar ----------
  // Today: two sessions to mark, blocked time, sessions with clients and two times clients asked for.
  { name: 'calendar-day', ...calendar },
  // Tomorrow (the week strip's second day): Layla's session and blocked time; "Today" to go back.
  { name: 'calendar-tomorrow', ...calendar, act: (page) => pressDay(page, 1) },
  // Wednesday: Sipho's repeat and the session Lerato booked in Voltrix on her pack.
  { name: 'calendar-wednesday', ...calendar, act: (page) => pressDay(page, 2) },
  // Next week: nothing booked on its Monday.
  { name: 'calendar-next-week', ...calendar, act: (page) => press(page, 'calendar-next-week', 'Next week') },
  // A week across two months.
  {
    name: 'calendar-two-months',
    ...calendar,
    act: async (page) => {
      await press(page, 'calendar-next-week', 'Next week');
      await press(page, 'calendar-next-week', 'Next week');
    },
  },
  // A week that ends in another year.
  {
    name: 'calendar-new-year',
    ...calendar,
    act: async (page) => {
      for (let i = 0; i < 6; i += 1) await press(page, 'calendar-next-week', 'Next week');
    },
  },
  // A time a client asked for, opened (the request sheet names what it clashes with).
  { name: 'calendar-asked', ...calendar, act: (page) => press(page, `calendar-asked-${c.askLerato}`) },
  // The week couldn't be loaded.
  { name: 'calendar-failed', ...calendar, hooks: failedGet('/rest/v1/sessions') },
  // A phone that can't give another zone's clock says the times are on its own clock (design-worldwide 4.7).
  { name: 'calendar-phone-clock', ...calendar, act: noZoneClock },
  // Weeks from the region's first day (Sunday in South Africa) and a 12-hour clock (design-worldwide 4.8, 6.4).
  { name: 'calendar-region-week', ...calendar, ...regionFormats },
  // Tomorrow on a 12-hour clock: its sessions' times and the time column beside them.
  { name: 'calendar-12-hour', ...calendar, ...twelveHours, act: (page) => pressDay(page, 1) },
  // Sessions that ended and aren't marked yet, in their sheet; then one marked as done (its toast).
  { name: 'calendar-to-mark', ...calendar, act: (page) => press(page, 'calendar-to-mark') },
  {
    name: 'calendar-to-mark-done',
    ...calendar,
    act: async (page) => {
      await press(page, 'calendar-to-mark');
      await justBeforeRecording(page);
      await press(page, `mark-done-${c.laylaEarly}`);
      await toastShown(page);
    },
  },

  // ---------- A session ----------
  { name: 'calendar-session-done', ...sessionAt(ids.sessionLastWeek) },
  { name: 'calendar-session-no-show', ...sessionAt(ids.sessionNoShow) },
  { name: 'calendar-session-cancelled', ...sessionAt(c.siphoCancelled) },
  { name: 'calendar-session-booked-by-client', ...sessionAt(c.leratoBooked) },
  { name: 'calendar-session-to-mark', ...sessionAt(c.laylaEarly) },
  { name: 'calendar-session-blocked', ...sessionAt(c.admin) },
  { name: 'calendar-session-12-hour', ...sessionAt(ids.sessionToday, twelveHours) },
  { name: 'calendar-session-missing', ...sessionAt(c.gone) },
  // Marked a no-show: Layla's second in 30 days, said in the toast.
  {
    name: 'calendar-session-marked-no-show',
    ...sessionAt(c.laylaEarly),
    act: async (page) => {
      await justBeforeRecording(page);
      await press(page, 'session-status-no_show');
      await toastShown(page);
    },
  },
  // Sipho's repeat: the session, the repeat sheet, its Until and stopping it.
  { name: 'calendar-session-repeat', ...sessionAt(c.siphoRepeat1) },
  { name: 'calendar-session-repeat-sheet', ...sessionAt(c.siphoRepeat1), act: (page) => press(page, 'session-repeat-row') },
  {
    name: 'calendar-session-repeat-until',
    ...sessionAt(c.siphoRepeat1),
    act: async (page) => {
      await press(page, 'session-repeat-row');
      await press(page, 'repeat-until');
    },
  },
  {
    name: 'calendar-session-repeat-stop',
    ...sessionAt(c.siphoRepeat1),
    act: async (page, s) => {
      await press(page, 'session-repeat-row');
      await press(page, 'repeat-stop');
      await dialogShown(page, s, 'asking to stop the repeat');
    },
  },
  // Stopped from a session Sipho cancelled: the booked one after it is removed, and the page shows the repeat's end.
  {
    name: 'calendar-session-repeat-stopped',
    ...sessionAt(c.siphoRepeat2, { hooks: repeatEnds }),
    act: async (page, s) => {
      await siphoCancelsWeekTwo(page, s);
      await press(page, 'session-repeat-row');
      await answerYes(page);
      await justBeforeRecording(page);
      await press(page, 'repeat-stop');
      await toastShown(page);
    },
  },
  // Edit: a one-off session, then a session of the repeat (client, price and notes change it only).
  { name: 'calendar-session-edit', ...sessionAt(ids.sessionToday), act: (page) => press(page, 'session-edit', 'Edit session') },
  { name: 'calendar-session-edit-repeat', ...sessionAt(c.siphoRepeat1), act: (page) => press(page, 'session-edit', 'Edit session') },
  // A session of the repeat moved a day: "Change which sessions?" with how many there are.
  {
    name: 'calendar-session-scope',
    ...sessionAt(c.siphoRepeat1),
    act: async (page) => {
      await press(page, 'session-edit', 'Edit session');
      await press(page, 'session-form-next-day', 'Next day');
      await press(page, 'session-form-submit');
      await expectShown(page, 'scope-later');
    },
  },
  // This and later refused for a day outside the week; asked again, the sheet says why.
  {
    name: 'calendar-session-scope-refused',
    ...sessionAt(c.siphoRepeat1, { hooks: refuseSameWeek }),
    act: async (page) => {
      await press(page, 'session-edit', 'Edit session');
      await press(page, 'session-form-next-day', 'Next day');
      await press(page, 'session-form-submit');
      await press(page, 'scope-later');
      await press(page, 'session-edit', 'Edit session');
      await press(page, 'session-form-next-day', 'Next day');
      await press(page, 'session-form-submit');
      await expectShown(page, 'scope-later');
    },
  },
  // Delete: a session of the repeat asks which ones; a one-off asks to confirm.
  { name: 'calendar-session-remove-scope', ...sessionAt(c.siphoRepeat1), act: (page) => press(page, 'session-delete', 'Delete session') },
  {
    name: 'calendar-session-delete',
    ...sessionAt(ids.sessionToday),
    act: async (page, s) => {
      await press(page, 'session-delete', 'Delete session');
      await dialogShown(page, s, 'asking to delete the session');
    },
  },
  // The price sheet: a priced session, and one on a pack.
  { name: 'calendar-session-price', ...sessionAt(ids.sessionToday), act: (page) => press(page, 'session-price') },
  { name: 'calendar-session-price-pack', ...sessionAt(c.leratoBooked), act: (page) => press(page, 'session-price') },

  // ---------- Booking ----------
  { name: 'calendar-book-client', ...book(`?clientId=${ids.linkSipho}&date=2026-11-17`) },
  { name: 'calendar-book-own-price', ...book(`?clientId=${c.amahle}&date=2026-11-17`) },
  { name: 'calendar-book-pack', ...book(`?clientId=${ids.linkLerato}&date=2026-11-17`) },
  // A time that overlaps Sipho's session.
  { name: 'calendar-book-clash', ...book(`?clientId=${ids.linkLayla}&date=2026-11-16&time=10:00`) },
  // The start times on a 12-hour clock, 08:00 chosen (still stored as 08:00). The time is pressed, not given in the
  // link: a time in the link crashed the form on a 12-hour clock before C4 (timeKey() read the formatted time; tests/
  // session-keys.test.ts), and a screen that is blank on the base can't be compared with it in English.
  {
    name: 'calendar-book-12-hour',
    ...book(`?clientId=${ids.linkSipho}&date=2026-11-17`, twelveHours),
    act: (page) => pressTime(page, '08:00'),
  },
  // Nothing chosen: what Book asks for first.
  { name: 'calendar-book-errors', ...book(), act: (page) => press(page, 'session-form-submit') },
  // The client picker, searched (an accent folds away) and searched for no one; blocked time chosen.
  { name: 'calendar-book-picker', ...book(), act: (page) => press(page, 'session-form-client', 'Choose a client') },
  {
    name: 'calendar-book-picker-search',
    ...book(),
    act: async (page) => {
      await press(page, 'session-form-client', 'Choose a client');
      await type(page, 'client-search', 'chloe', 'Search clients');
    },
  },
  {
    name: 'calendar-book-picker-none',
    ...book(),
    act: async (page) => {
      await press(page, 'session-form-client', 'Choose a client');
      await type(page, 'client-search', 'zzz', 'Search clients');
    },
  },
  {
    name: 'calendar-book-blocked',
    ...book(),
    // The picker has closed and the start times have scrolled to their first place before 12:00 is pressed: pressed
    // sooner, the row came to rest in one of three places from run to run.
    act: async (page, s) => {
      await press(page, 'session-form-client', 'Choose a client');
      await press(page, 'client-pick-none', 'No client (block time)');
      await waitReady(page, s.fake);
      await pressTime(page, '12:00');
    },
  },
  // The form asks about a repeat's clashes 400 ms after it is filled in, about as long as a screen must be quiet to be
  // ready. So a state with a repeat waits for the answer on the form: otherwise the question can go out just as the screen
  // is taken as ready, and the recording's jump to its moment (harness.mjs pauseClock) runs out the app's 15 seconds for
  // it: the form then says it couldn't check.
  // Every week: no clashes, then two weeks that clash (one with a session that has no name), shown, and booked anyway.
  { name: 'calendar-book-repeat', ...book(repeatSipho), act: (page) => expectShown(page, 'session-form-no-clashes') },
  {
    name: 'calendar-book-repeat-clashes',
    ...book(repeatSipho, { hooks: clashes }),
    act: async (page) => {
      await press(page, 'session-form-clash-show');
      await expectShown(page, 'session-form-clash-anyway');
    },
  },
  {
    name: 'calendar-book-repeat-anyway',
    ...book(repeatSipho, { hooks: clashes }),
    act: (page) => press(page, 'session-form-clash-anyway'),
  },
  {
    name: 'calendar-book-repeat-unchecked',
    ...book(repeatSipho, { hooks: failedCall('series_clashes') }),
    act: (page) => expectShown(page, 'session-form-clash-retry'),
  },
  // Until: its sheet, four weeks chosen, and the last day picked on a month's grid.
  {
    name: 'calendar-book-until',
    ...book(repeatSipho),
    act: async (page) => {
      await expectShown(page, 'session-form-no-clashes');
      await press(page, 'session-form-until');
    },
  },
  {
    name: 'calendar-book-until-weeks',
    ...book(repeatSipho),
    act: async (page) => {
      await press(page, 'session-form-until');
      await press(page, 'until-w4');
      await expectShown(page, 'session-form-no-clashes');
    },
  },
  {
    name: 'calendar-book-until-day',
    ...book(repeatSipho),
    act: async (page) => {
      await expectShown(page, 'session-form-no-clashes');
      await press(page, 'session-form-until');
      await press(page, 'until-pick');
    },
  },
  // The trainer's clock is in another zone than this phone's: the repeat says whose clock it keeps.
  {
    name: 'calendar-book-repeat-zone',
    ...book(repeatSipho),
    act: async (page, s) => {
      await trainerInLagos(page, s);
      await expectShown(page, 'session-form-no-clashes');
    },
  },
  // Repeat every week from a session (the week after it), and from one that is gone.
  { name: 'calendar-book-repeat-from', ...book(`?repeatFrom=${ids.sessionTomorrow}`), act: (page) => expectShown(page, 'session-form-no-clashes') },
  { name: 'calendar-book-repeat-from-gone', ...book(`?repeatFrom=${c.gone}`) },
  // Booked every week: back on the Calendar, with what was booked.
  {
    name: 'calendar-book-repeat-booked',
    ...calendar,
    act: async (page) => {
      // From the Calendar's Book, so that booking goes back to the Calendar it came from.
      await press(page, 'calendar-book', 'Book a session');
      await press(page, 'session-form-client', 'Choose a client');
      await press(page, `client-pick-${c.amahle}`, 'Amahle Zungu');
      await pressTime(page, '14:00');
      await press(page, 'session-form-repeat');
      await expectShown(page, 'session-form-no-clashes');
      await justBeforeRecording(page);
      await press(page, 'session-form-submit');
      await toastShown(page);
    },
  },

  // ---------- A client's sessions ----------
  { name: 'calendar-client-done', ...clientSessions(ids.linkSipho, '?show=completed') },
  { name: 'calendar-client-upcoming', ...clientSessions(ids.linkSipho, '?show=upcoming') },
  { name: 'calendar-client-none', ...clientSessions(ids.linkSipho, '?show=no_show') },
  { name: 'calendar-client-layla', ...clientSessions(ids.linkLayla) },
  { name: 'calendar-client-failed', ...clientSessions(ids.linkSipho, '', { hooks: failedGet('/rest/v1/sessions') }) },

  // ---------- Settings › Online booking ----------
  { name: 'calendar-booking-off', ...booking, act: (page) => press(page, 'booking-mode-off') },
  { name: 'calendar-booking-hours', ...booking, act: (page) => press(page, 'booking-day-1') },
  { name: 'calendar-booking-closed', ...booking, act: (page) => press(page, 'booking-day-6') },
  {
    name: 'calendar-booking-hours-add',
    ...booking,
    act: async (page) => {
      await press(page, 'booking-day-6');
      await press(page, 'hours-add');
    },
  },
  { name: 'calendar-booking-lengths', ...booking, act: (page) => press(page, 'booking-lengths') },
  { name: 'calendar-booking-notice', ...booking, act: (page) => press(page, 'booking-notice') },
  { name: 'calendar-booking-horizon', ...booking, act: (page) => press(page, 'booking-horizon') },
  { name: 'calendar-booking-gap', ...booking, act: (page) => press(page, 'booking-gap') },
  { name: 'calendar-booking-cancel', ...booking, act: (page) => press(page, 'booking-cancel') },
  { name: 'calendar-booking-place', ...booking, act: (page) => press(page, 'booking-place') },
  { name: 'calendar-booking-preview', ...booking, act: (page) => press(page, 'booking-preview') },
  {
    name: 'calendar-booking-preview-unsaved',
    ...booking,
    act: async (page) => {
      await press(page, 'booking-mode-auto');
      await press(page, 'booking-preview');
    },
  },
  { name: 'calendar-booking-12-hour', ...booking, ...twelveHours },
  { name: 'calendar-booking-failed', ...booking, hooks: failedGet('/rest/v1/booking_rules') },
  {
    name: 'calendar-booking-saved',
    ...booking,
    act: async (page) => {
      await press(page, 'booking-mode-auto');
      await justBeforeRecording(page);
      await press(page, 'booking-save');
      await toastShown(page);
    },
  },
];
