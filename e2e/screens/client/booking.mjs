// Booking, sessions and trainers in Voltrix (PLAN K3), beside routes.mjs's `book`, `sessions`, `settings-trainer`,
// `trainers` and `trainer`: Book in each of its shapes (Ask me first and Instant, each cancel window, a refusal of
// each kind, another clock, no times, no trainer, and every reason a trainer can't be booked), Plan › Sessions with
// the session and waiting sheets, Home's cancelled notice and invite card, finding a trainer (sort, towns, nearest,
// search), a trainer's page in every state of asking to train and with their week, Settings › trainer, and the
// invite code. The rows and answers are e2e/fixtures/client-booking.mjs. The steps find what they press by its test
// id, or, on a build from before K3, by its English words (the English diff opens these states on that build too).
import { ids, people } from '../../fixtures/base.mjs';
import {
  askedJohan,
  askedThandi,
  booked,
  change,
  fails,
  hooks,
  ids as k3,
  instant,
  inviterNameless,
  link,
  missing,
  nameless,
  offline,
  profile,
  refuses,
  requested,
  rules,
} from '../../fixtures/client-booking.mjs';
import { AUTOMATIC } from '../../fixtures/shared-formats.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';

const { sipho, kagiso } = people;
const fixtures = ['client-booking'];

// ---------- Steps ----------

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, timeout = 10000) {
  return locator.waitFor({ state: 'visible', timeout }).then(
    () => true,
    () => false,
  );
}

// What to press: the element with the test id, or else the one with these English words, as its label or its text.
// Only what is on screen counts: a sheet's words can also be on the page under it.
function target(page, testId, english) {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  return loc.filter({ visible: true }).last();
}

async function press(page, testId, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.click();
  else await complain(page, `booking: no ${testId} to press`);
}

async function type(page, testId, text, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.fill(text);
  else await complain(page, `booking: no ${testId} to type in`);
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records its words).
async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `booking: no dialog ${what}`);
}

// A start time on Book: the chip of the trainer's 'HH:MM', by its test id, or by its label on a 24-hour clock.
const pressTime = (page, time) => press(page, `book-time-${time.replace(':', '-')}`, time);

// The browser's answer when the page asks where the phone is: 'denied', 'unavailable', or a place in Johannesburg.
async function geolocation(page, answer) {
  await page.evaluate((how) => {
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (d) =>
      d?.name === 'geolocation' ? Promise.resolve({ state: how === 'denied' ? 'denied' : 'granted', onchange: null }) : query(d);
    const error = { code: how === 'denied' ? 1 : 2, message: how, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
    const here = { coords: { latitude: -26.2, longitude: 28.05, accuracy: 20, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() };
    navigator.geolocation.getCurrentPosition = (ok, fail) => setTimeout(() => (how === 'here' ? ok(here) : fail?.(error)), 0);
    navigator.geolocation.watchPosition = (ok, fail) => {
      setTimeout(() => (how === 'here' ? ok(here) : fail?.(error)), 0);
      return 1;
    };
  }, answer);
}

// This phone gives no wall clock for another zone (design-worldwide 4.7): lib/zones.ts zoneWorks() is false.
async function noZoneClock(page) {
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

// ---------- States ----------

const twelveHours = { storage: languageSaved('en', { formats: { ...AUTOMATIC, hourCycle: 'h12' } }), fixtures: [...fixtures, 'shared-language'] };

const book = (name, more = {}) => ({
  name: `booking-book${name ? `-${name}` : ''}`,
  route: '(app)/book.tsx',
  path: `/book?trainer=${ids.thandi}`,
  as: sipho,
  fixtures,
  ...more,
});
// Wednesday 18 November at 08:00 on Thandi's clock (the strip's third day), picked.
const pickWednesday = async (page) => {
  await press(page, 'book-day-2026-11-18');
  await pressTime(page, '08:00');
};
const plan = (name, more = {}) => ({
  name: `booking-plan${name ? `-${name}` : ''}`,
  route: '(app)/(tabs)/plan.tsx',
  path: '/plan?view=sessions',
  as: sipho,
  fixtures,
  ...more,
});
const home = (name, more = {}) => ({ name: `booking-home-${name}`, route: '(app)/(tabs)/index.tsx', path: '/', fixtures, ...more });
const trainers = (name, more = {}) => ({
  name: `booking-trainers${name ? `-${name}` : ''}`,
  route: '(app)/trainers/index.tsx',
  path: '/trainers',
  as: kagiso,
  fixtures,
  ...more,
});
const trainer = (name, more = {}) => ({
  name: `booking-trainer${name ? `-${name}` : ''}`,
  route: '(app)/trainers/[id].tsx',
  path: `/trainers/${ids.thandi}`,
  as: kagiso,
  fixtures,
  ...more,
});
const mine = (name, more = {}) => trainer(`mine${name ? `-${name}` : ''}`, { as: sipho, ...more });
const settingsTrainer = (name, more = {}) => ({
  name: `booking-settings-trainer${name ? `-${name}` : ''}`,
  route: '(app)/settings/trainer/[id].tsx',
  path: `/settings/trainer/${ids.thandi}`,
  as: sipho,
  fixtures,
  ...more,
});

// Sorting the list by the trainers' distance from the phone.
const nearest = async (page, answer) => {
  await geolocation(page, answer);
  await press(page, 'trainers-sort', 'Sort: A to Z');
  await press(page, 'picker-nearest', 'Nearest to me');
};

export default [
  // ---- Book: Thandi asks first (Ask me first), lengths of 45 and 60 minutes, times Monday to Friday.
  book(''),
  book('picked', { act: pickWednesday }),
  book('length', {
    act: async (page) => {
      await press(page, 'book-length-45', '45 min');
      await pickWednesday(page);
    },
  }),
  book('note', {
    act: async (page) => {
      await pickWednesday(page);
      await type(page, 'book-note', 'Can we work on my knee?');
    },
  }),
  // A day of the pack (Sipho's pack with Thandi runs to 31 January).
  book('pack', { act: (page) => press(page, 'book-day-2026-11-20') }),
  // Asked: the toast, on Plan › Sessions. Book is opened from Plan, as a person does: opened on its own, Book has
  // Home under it, whose skeleton (never shown, so never loaded) the ready check would wait on for ever.
  book('requested', {
    path: '/plan?view=sessions',
    hooks: requested,
    act: async (page) => {
      await press(page, 'plan-book', 'Book a session');
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  // Instant, with each kind of cancel window.
  book('instant', { hooks: instant(120), act: pickWednesday }),
  book('instant-day', { hooks: instant(1440), act: pickWednesday }),
  book('instant-90', { hooks: instant(90), act: pickWednesday }),
  book('instant-two-days', { hooks: instant(2880), act: pickWednesday }),
  book('instant-until-start', { hooks: instant(0), act: pickWednesday }),
  book('instant-message', { hooks: instant(null), act: pickWednesday }),
  book('booked', {
    path: '/plan?view=sessions',
    hooks: hooks(instant(1440), booked),
    act: async (page) => {
      await press(page, 'plan-book', 'Book a session');
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  // Refusals: the time went (the times load again), a limit (Book waits), and one the app has no words for.
  book('refused-taken', {
    hooks: refuses('book_slot', 'timeTakenPickAnother'),
    act: async (page) => {
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  book('refused-limit', {
    // Sipho has 3 sessions booked, the most Thandi allows.
    hooks: refuses('book_slot', 'sessionsBookedAlreadyBook', { count: 3 }),
    act: async (page) => {
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  book('refused-failed', {
    hooks: offline('book_slot'),
    act: async (page) => {
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  // Thandi paused Sipho's sessions meanwhile: the page loads again and says so.
  book('refused-paused', {
    hooks: hooks(
      refuses('book_slot', 'trainerPausedSessionsMessage'),
      {
        rpc(fn, _args, req) {
          if (fn === 'book_slot') link(req.ctx.db, ids.linkSipho).status = 'paused';
        },
      },
    ),
    act: async (page) => {
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  // Thandi trains in London: her times on her clock, and the chosen one on the phone's.
  book('zone', {
    hooks: change((db) => (profile(db, ids.thandi).time_zone = 'Europe/London')),
    act: (page) => press(page, 'book-day-2026-11-18').then(() => pressTime(page, '08:00')),
  }),
  book('zone-12-hour', {
    ...twelveHours,
    hooks: change((db) => (profile(db, ids.thandi).time_zone = 'Europe/London')),
    act: (page) => press(page, 'book-day-2026-11-18').then(() => pressTime(page, '08:00')),
  }),
  // A 12-hour clock: the times and the button.
  book('12-hour', { ...twelveHours, act: (page) => press(page, 'book-day-2026-11-18').then(() => press(page, 'book-time-08-00', '8:00 AM')) }),
  // No open times: none in four weeks (two fortnights searched), and none in a week (a horizon of seven days).
  book('no-times', { hooks: change((db) => (rules(db).hours = [])) }),
  book('no-times-week', { hooks: change((db) => Object.assign(rules(db), { hours: [], horizon_days: 7 })) }),
  book('times-failed', { hooks: offline('open_slots') }),
  book('failed', { hooks: offline('booking_info') }),
  book('missing', { hooks: missing('booking_info') }),
  // Why Thandi (or Johan) can't be booked.
  book('paused', { hooks: change((db) => (link(db, ids.linkSipho).status = 'paused')) }),
  book('off', { path: `/book?trainer=${ids.johan}` }),
  book('lapsed', { hooks: change((db) => Object.assign(profile(db, ids.thandi), { subscription_status: 'expired', subscription_expires_at: '2026-11-10T08:00:00.000Z' })) }),
  // Thandi has no name and no business name (Ask me first): "your trainer" in the sentences, and the toast once asked,
  // over Plan's no-name rows: "Book with your trainer" and the waiting row "With your trainer · asked …".
  book('nameless', { hooks: nameless, act: pickWednesday }),
  book('nameless-requested', {
    path: '/plan?view=sessions',
    hooks: hooks(nameless, requested),
    act: async (page) => {
      await press(page, 'plan-book', 'Book a session');
      await pickWednesday(page);
      await press(page, 'book-submit');
    },
  }),
  book('no-trainer', { as: kagiso, path: '/book' }),
  book('not-mine', { path: `/book?trainer=${ids.lindiwe}` }),
  // Two trainers who take bookings: a chip for each.
  book('two-trainers', {
    hooks: change((db) =>
      db.rows('booking_rules').push({ ...rules(db), trainer_id: ids.johan, mode: 'auto', cancel_minutes: 720, lengths: [60] }),
    ),
    act: (page) => press(page, `book-trainer-${ids.johan}`, 'Johan'),
  }),

  // ---- Plan › Sessions: upcoming and past, the session sheet in each shape, the waiting sheet.
  plan(''),
  plan('past', { act: (page) => press(page, 'plan-when-past', 'Past') }),
  // Thandi has no name and no business name: the session sheet says "your trainer", over the no-name rows (as above).
  plan('nameless', { hooks: nameless, act: (page) => press(page, `session-row-${k3.onPack}`) }),
  plan('12-hour', twelveHours),
  plan('on-pack', { act: (page) => press(page, `session-row-${k3.onPack}`) }),
  plan('cancel-ask', {
    hooks: instant(120),
    act: async (page, s) => {
      await press(page, `session-row-${k3.onPack}`);
      await press(page, 'session-cancel', 'Cancel session');
      await dialogShown(page, s, 'to cancel');
    },
  }),
  plan('too-late', { hooks: instant(4320), act: (page) => press(page, `session-row-${k3.onPack}`) }),
  plan('repeat', { act: (page) => press(page, `session-row-${k3.repeat}`) }),
  plan('cancelled', { act: (page) => press(page, `session-row-${k3.cancelledByThandi}`) }),
  plan('online', { act: (page) => press(page, `session-row-${k3.onlineJohan}`) }),
  plan('missed', {
    act: async (page) => {
      await press(page, 'plan-when-past', 'Past');
      await press(page, `session-row-${k3.missed}`);
    },
  }),
  plan('done', {
    act: async (page) => {
      await press(page, 'plan-when-past', 'Past');
      await press(page, `session-row-${ids.sessionLastWeek}`);
    },
  }),
  plan('waiting', { act: (page) => press(page, `plan-waiting-${k3.waitingTime}`) }),
  plan('withdraw-ask', {
    act: async (page, s) => {
      await press(page, `plan-waiting-${k3.waitingTime}`);
      await press(page, 'waiting-withdraw', 'Withdraw request');
      await dialogShown(page, s, 'to withdraw');
    },
  }),
  // A declined request is listed under Past.
  plan('declined', {
    act: async (page) => {
      await press(page, 'plan-when-past', 'Past');
      await press(page, `plan-waiting-${k3.declinedTime}`);
    },
  }),
  plan('sessions-failed', { hooks: offline('my_sessions_v3', 'my_sessions_v2') }),

  // ---- Home: Thandi cancelled one session, then two; and Lindiwe's invite for Kagiso.
  home('cancelled', { as: sipho }),
  home('cancelled-two', {
    as: sipho,
    hooks: change((db) => Object.assign(db.rows('sessions').find((x) => x.id === k3.repeat), { status: 'cancelled', cancelled_by: ids.thandi })),
  }),
  home('invite', { as: kagiso }),
  home('invite-nameless', { as: kagiso, hooks: inviterNameless }),
  home('invite-decline', {
    as: kagiso,
    act: async (page, s) => {
      await press(page, 'invite-decline', 'Decline');
      await dialogShown(page, s, 'to decline');
    },
  }),
  home('invite-accept-failed', {
    as: kagiso,
    hooks: offline('accept_trainer_invite'),
    act: (page) => press(page, 'invite-accept', 'Accept'),
  }),

  // ---- Finding a trainer.
  trainers(''),
  trainers('sort', { act: (page) => press(page, 'trainers-sort', 'Sort: A to Z') }),
  trainers('towns', { act: (page) => press(page, 'trainers-town', 'City: All cities') }),
  trainers('in-town', {
    act: async (page) => {
      await press(page, 'trainers-town', 'City: All cities');
      await press(page, 'picker-johannesburg', 'Johannesburg');
    },
  }),
  trainers('experience', {
    act: async (page) => {
      await press(page, 'trainers-sort', 'Sort: A to Z');
      await press(page, 'picker-experience', 'Most experience');
    },
  }),
  trainers('nearest', { act: (page) => nearest(page, 'here') }),
  trainers('nearest-denied', { act: (page) => nearest(page, 'denied') }),
  trainers('nearest-failed', { act: (page) => nearest(page, 'unavailable') }),
  trainers('nearest-miles', {
    hooks: change((db) => (profile(db, ids.kagiso).preferences = { weight_unit: 'lb' })),
    act: (page) => nearest(page, 'here'),
  }),
  trainers('specialty', { act: (page) => press(page, 'specialty-Strength', 'Strength') }),
  trainers('search-none', { act: (page) => type(page, 'trainers-search', 'Pilates', 'Search trainers') }),
  trainers('not-taking', { hooks: change((db) => (profile(db, ids.thandi).accepting_clients = false)) }),
  trainers('has-trainer', { as: sipho }),
  trainers('failed', { hooks: offline('list_trainers') }),

  // ---- A trainer's page, as Kagiso (no trainer yet).
  trainer(''),
  trainer('ask', { act: (page) => press(page, 'ask-open') }),
  trainer('ask-phone', {
    act: async (page) => {
      await press(page, 'ask-open');
      await type(page, 'ask-phone', '12');
      await press(page, 'ask-send');
    },
  }),
  trainer('ask-failed', {
    hooks: offline('ask_trainer'),
    act: async (page) => {
      await press(page, 'ask-open');
      await press(page, 'ask-send');
    },
  }),
  trainer('ask-not-taking', {
    hooks: refuses('ask_trainer', 'trainerIsntTakingRequests'),
    act: async (page) => {
      await press(page, 'ask-open');
      await press(page, 'ask-send');
    },
  }),
  trainer('sent', {
    act: async (page) => {
      await press(page, 'ask-open');
      await type(page, 'ask-note', 'I want to get stronger for hiking.');
      await press(page, 'ask-send');
    },
  }),
  trainer('pending', { hooks: askedThandi() }),
  trainer('withdraw-ask', {
    hooks: askedThandi(),
    act: async (page, s) => {
      await press(page, 'ask-withdraw', 'Withdraw request');
      await dialogShown(page, s, 'to withdraw');
    },
  }),
  trainer('waiting', { hooks: askedJohan }),
  trainer('declined', { hooks: askedThandi('declined') }),
  trainer('not-taking', { hooks: change((db) => (profile(db, ids.thandi).accepting_clients = false)) }),
  trainer('unconfirmed', { hooks: change((db) => (db.rows('auth.users').find((u) => u.id === ids.kagiso).email_confirmed_at = null)) }),
  trainer('unavailable', { path: `/trainers/${ids.nomsa}` }),
  trainer('failed', { hooks: offline('trainer_request_state', 'list_trainers') }),
  trainer('more', { act: (page) => press(page, 'trainer-more') }),
  trainer('invite', { path: `/trainers/${ids.lindiwe}` }),
  trainer('johan', { path: `/trainers/${ids.johan}` }),

  // ---- Thandi's page as Sipho, her client: her week.
  mine(''),
  // Sipho's own trainer with no name and no business name. (A trainer anyone can find has a business name: the
  // database lists only trainers with one, as the fake does, so the ask sheet always has a name to say.)
  mine('nameless', { hooks: nameless }),
  mine('week-next', { act: (page) => press(page, 'week-next', 'Next week') }),
  mine('week-day', { act: (page) => press(page, 'week-day-2026-11-17') }),
  mine('week-zone', { hooks: change((db) => (profile(db, ids.thandi).time_zone = 'Europe/London')) }),
  mine('week-phone-clock', {
    hooks: change((db) => (profile(db, ids.thandi).time_zone = 'Europe/London')),
    act: (page) => noZoneClock(page),
  }),
  mine('week-12-hour', twelveHours),
  mine('week-no-hours', { hooks: change((db) => (rules(db).hours = [])) }),
  mine('week-failed', { hooks: offline('trainer_week') }),
  mine('johan', { path: `/trainers/${ids.johan}` }),

  // ---- Settings › your trainer.
  settingsTrainer(''),
  settingsTrainer('leave-ask', {
    act: async (page, s) => {
      await press(page, 'trainer-leave', 'Leave Thandi Mokoena');
      await dialogShown(page, s, 'to leave');
    },
  }),
  settingsTrainer('paused', { hooks: change((db) => (link(db, ids.linkSipho).status = 'paused')) }),
  settingsTrainer('archived', { hooks: change((db) => (link(db, ids.linkSipho).status = 'archived')) }),
  settingsTrainer('johan', { path: `/settings/trainer/${ids.johan}` }),
  settingsTrainer('gone', { path: `/settings/trainer/${ids.lindiwe}` }),

  // ---- An invite code, from Settings: the sheet, a code that matches nothing, one for a trainer already his, and
  // Pieter's code (Thandi's invite) for Kagiso.
  {
    name: 'booking-code',
    route: '(app)/settings/index.tsx',
    path: '/settings',
    as: kagiso,
    fixtures,
    act: (page) => press(page, 'settings-join-code'),
  },
  {
    name: 'booking-code-no-match',
    route: '(app)/settings/index.tsx',
    path: '/settings',
    as: kagiso,
    fixtures,
    act: async (page) => {
      await press(page, 'settings-join-code');
      await type(page, 'code-input', 'ZZZZ9999');
      await press(page, 'code-continue');
    },
  },
  {
    name: 'booking-code-invite',
    route: '(app)/settings/index.tsx',
    path: '/settings',
    as: kagiso,
    fixtures,
    act: async (page) => {
      await press(page, 'settings-join-code');
      await type(page, 'code-input', 'K7QM2XJ9');
      await press(page, 'code-continue');
    },
  },
  {
    name: 'booking-code-accepted',
    route: '(app)/settings/index.tsx',
    path: '/settings',
    as: kagiso,
    fixtures,
    act: async (page) => {
      await press(page, 'settings-join-code');
      await type(page, 'code-input', 'K7QM2XJ9');
      await press(page, 'code-continue');
      await press(page, 'invite-accept', 'Accept');
    },
  },
  {
    name: 'booking-code-already',
    route: '(app)/settings/index.tsx',
    path: '/settings',
    as: sipho,
    fixtures,
    act: async (page) => {
      await press(page, 'settings-join-code');
      await type(page, 'code-input', 'K7QM2XJ9');
      await press(page, 'code-continue');
    },
  },
];
