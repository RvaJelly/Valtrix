// What the notify states of both apps share (PLAN X5; TRAINS Train 1 decisions: one shared fixture for an area whose
// screens are the same in both apps): Messages from Voltrix of every kind (private.owner_notices, as
// supabase/migrations/20261015090000_owner_centre.sql writes them, ref included), announcements, notification
// choices with quiet hours, calendar links used at different times, and food: a day under its target, one over it,
// one with no target, recent foods and the person's own foods. Ids start with `f5a1` (fixtures/ids.mjs).
//
// No RPC handlers: my_notices, notices_seen, current_announcements, my_notification_settings, calendar_link and the
// rest are the base fixture's. The hooks below make one of them fail or be missing for a state.
//
// The steps never throw: an element that does not show is reported on the page's console, so the sweep's console
// check fails that state with the reason, and the same states open on a build from before the change (english --base).
import { RestError } from '../fake/postgrest.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids, people } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'shared-notify';
const id = (n) => fixtureId('f5a1', n);

// The fixtures' clock is 2026-11-16T07:00:00Z (09:00 in Johannesburg). The times below are counted back from it.
const CLOCK = Date.parse('2026-11-16T07:00:00.000Z');
const before = (ms) => new Date(CLOCK - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const WHEN = {
  justNow: before(5000), // "just now" for the first minute (lib/format.ts ago)
  minutes: before(25 * MIN),
  hours: before(3 * HOUR),
  yesterday: '2026-11-15T09:00:00.000Z',
  days: before(3 * DAY),
  onDay: '2026-11-02T08:00:00.000Z', // a week or more ago: "on 2 Nov"
  tooOld: '2026-05-01T08:00:00.000Z', // more than 180 days ago: never shown
};

// ---------- Messages from Voltrix ----------

// The database's own words (owner_centre.sql), so the apps' matching of stored English meets what the server stores.
const REPORTED = {
  removed: (what) => `We removed the ${what} you reported. Thanks for helping keep Voltrix safe.`,
  banned: (what) => `We took action on the ${what} you reported. Thanks for helping keep Voltrix safe.`,
  no_action: (what) =>
    `We looked at the ${what} you reported. It doesn't break the Community rules, so it stays up. You can block the person if you'd rather not see them.`,
};

// The notices anyone can get (both apps), for one person; `base` keeps each person's ids apart.
function accountNotices(person, base) {
  const row = (n, kind, title, body, ref, created_at, seen = false) => ({
    id: id(base + n),
    person_id: person,
    kind,
    title,
    body,
    ref,
    created_at,
    seen_at: seen ? created_at : null,
  });
  return [
    row(
      1,
      'warning',
      'A warning from Voltrix',
      'Please keep your messages to other people polite. If this continues, your account will be suspended from 25 November 2026.',
      { notice_until: '2026-11-25' },
      WHEN.justNow,
    ),
    row(2, 'content_removed', 'We removed your reel', 'It showed another person without their consent.', { kind: 'reel', post_id: id(base + 0x41), reason_code: 'privacy' }, WHEN.minutes),
    row(3, 'report_answered', 'About your report', REPORTED.removed('comment'), { report_id: id(base + 0x51), decision: 'removed' }, WHEN.hours),
    row(4, 'content_removed', 'We removed your comment', 'Insults are not allowed in comments.', { kind: 'comment', comment_id: id(base + 0x42), post_id: id(base + 0x41), reason_code: 'bullying' }, WHEN.yesterday),
    row(5, 'report_answered', 'About your report', REPORTED.banned('account'), { report_id: id(base + 0x52), decision: 'banned' }, WHEN.yesterday, true),
    row(6, 'content_removed', 'We removed your profile photo', 'Profile photos must show you, not a logo.', { kind: 'photo', reason_code: 'impersonation' }, WHEN.days, true),
    row(7, 'profile_changed', 'We changed your profile', 'Your bio had a phone number in it.', { fields: ['bio'], reason_code: 'spam' }, WHEN.days, true),
    row(8, 'report_answered', 'About your report', REPORTED.no_action('story'), { report_id: id(base + 0x53), decision: 'no_action' }, WHEN.days, true),
    // The owner's own title and words (owner_send_notice): no ref.
    row(9, 'warning', 'About your sessions', 'Please cancel sessions at least a day before, so the other person can plan.', {}, WHEN.onDay, true),
    row(10, 'ban_lifted', 'Your account is active again', 'You can use Voltrix Coach and Voltrix again. Thank you for your patience.', { ban_id: id(base + 0x61) }, WHEN.onDay, true),
    // Removals whose owner sent the reason's suggested words as they are (components/owner/remove-sheet.tsx, curly
    // apostrophes), and a reason that isn't one of the usual ones.
    row(12, 'content_removed', 'We removed your story', 'It was spam.', { kind: 'story', post_id: id(base + 0x43), reason_code: 'spam' }, WHEN.onDay, true),
    row(13, 'profile_changed', 'We changed your profile', 'It shared someone’s personal information without their permission.', { fields: ['bio'], reason_code: 'privacy' }, WHEN.onDay, true),
    row(14, 'content_removed', 'We removed your comment', 'Links to other apps are not allowed in comments.', { kind: 'comment', comment_id: id(base + 0x44), post_id: id(base + 0x43), reason_code: 'other' }, WHEN.onDay, true),
    // Older than 180 days: my_notices still returns it here, the apps leave it out.
    row(11, 'ban_lifted', 'Your account is active again', 'You can use Voltrix Coach and Voltrix again. Thank you for your patience.', { ban_id: id(base + 0x62) }, WHEN.tooOld, true),
  ];
}

// The notices only a trainer gets (Voltrix Coach): the Trainers list, the Verified badge, the trial and free access.
function trainerNotices(person, base) {
  const row = (n, kind, title, body, ref, created_at, seen = false) => ({
    id: id(base + n),
    person_id: person,
    kind,
    title,
    body,
    ref,
    created_at,
    seen_at: seen ? created_at : null,
  });
  return [
    row(1, 'trial_ended', 'Your free trial has ended', 'This business already had a free trial. Subscribe to keep adding clients, workouts and sessions.', {}, WHEN.justNow),
    row(
      2,
      'free_access',
      'Your free access ends on 20 December 2026',
      'The founding trainers offer ends this year. After that, subscribe to keep using Voltrix Coach. Your clients, sessions and records stay.',
      { ends_on: '2026-12-20' },
      WHEN.minutes,
    ),
    row(3, 'free_access', 'Your free access ends on 15 January 2027', 'After that, subscribe to keep using Voltrix Coach. Your clients, sessions and records stay.', { ends_on: '2027-01-15' }, WHEN.hours),
    row(4, 'free_access', 'Your free access has ended', 'Subscribe to keep using Voltrix Coach. Your clients, sessions and records stay.', {}, WHEN.yesterday, true),
    row(5, 'free_access', 'Your free access carries on', 'Voltrix Coach stays free for you, with everything in it, until Voltrix tells you otherwise.', {}, WHEN.yesterday, true),
    row(6, 'listing_hidden', "You're not in the Trainers list for now", 'We are checking your qualification after a client asked about it.', {}, WHEN.days, true),
    row(
      7,
      'listing_hidden',
      "You're not in the Trainers list for now",
      "Clients can't find you in the Voltrix Trainers list for now. Your clients, sessions and chats carry on as normal.",
      {},
      WHEN.days,
      true,
    ),
    row(8, 'listing_restored', "You're back in the Trainers list", 'Clients can find you in the Voltrix Trainers list again.', {}, WHEN.onDay, true),
    row(9, 'unverified', 'Your Verified badge was removed', "Your profile no longer shows the Verified badge. Reply to Voltrix if you'd like it checked again.", {}, WHEN.onDay, true),
    row(10, 'verified', 'Your profile is verified', 'Voltrix checked your ID and qualification. Clients now see a Verified badge on your profile.', {}, WHEN.onDay, true),
  ];
}

// ---------- Calendar links ----------

const token = (n) => n.toString(16).padStart(64, 'a');
const feed = (user_id, n, last_used_at) => ({ user_id, token: token(n), created_at: '2026-11-01T08:00:00.000Z', last_used_at });

// ---------- Food ----------

const TODAY = '2026-11-16';
const at = (time) => new Date(`${TODAY}T${time}:00+02:00`).toISOString();
const food = (n, user_id, meal, fields, time) => ({ id: id(0x500 + n), user_id, day: TODAY, meal, created_at: at(time), ...fields });

export const tables = {
  'private.owner_notices': [
    ...accountNotices(ids.johan, 0x100), // Voltrix Coach: a trainer's own messages about their account
    ...accountNotices(ids.sipho, 0x200), // Voltrix
    ...trainerNotices(ids.thandi, 0x300), // Voltrix Coach: the trainer-only kinds; the first two are unseen
  ],
  // One banner for each app; Voltrix Coach also has a long one (280 characters, the most the database takes).
  'private.announcements': [
    {
      id: id(0x401),
      audience: 'coach',
      title: 'Payments are moving on 1 December',
      body: 'From 1 December, subscriptions are paid through the app stores. Nothing changes for your clients.',
      starts_at: '2026-11-10T08:00:00.000Z',
      ends_at: '2026-12-01T08:00:00.000Z',
      created_at: '2026-11-10T08:00:00.000Z',
    },
    {
      id: id(0x402),
      audience: 'coach',
      title: 'Planned maintenance on Sunday night',
      body: 'Voltrix Coach will be unavailable for about an hour from 23:00 on Sunday while we move to a faster database. Sessions, chats and payments made before then are kept, and anything you change while it is down is saved on your phone and sent when it comes back.',
      starts_at: '2026-11-12T08:00:00.000Z',
      ends_at: '2026-11-23T08:00:00.000Z',
      created_at: '2026-11-12T08:00:00.000Z',
    },
    {
      id: id(0x403),
      audience: 'client',
      title: 'New: log food by barcode',
      body: 'Scan the barcode on a pack to add it to your food diary in one go.',
      starts_at: '2026-11-10T08:00:00.000Z',
      ends_at: '2026-12-01T08:00:00.000Z',
      created_at: '2026-11-10T08:00:00.000Z',
    },
  ],
  // Quiet hours on from 22:30 to 05:30, calls silent too, message text hidden, updates off.
  notification_settings: [
    ...[
      [ids.johan, 'coach'],
      [ids.lerato, 'client'],
    ].map(([person_id, app]) => ({
      person_id,
      app,
      messages: true,
      calls: true,
      bookings: true,
      updates: false,
      message_text: false,
      quiet: true,
      quiet_from: '22:30:00',
      quiet_to: '05:30:00',
      ring_in_quiet: false,
      updated_at: '2026-11-10T08:00:00.000Z',
    })),
  ],
  'private.calendar_feeds': [
    feed(ids.thandi, 1, '2026-11-15T18:00:00.000Z'), // last used yesterday
    feed(ids.johan, 2, null), // never used yet
    feed(ids.sipho, 3, '2026-11-06T18:00:00.000Z'), // last used 10 days ago: "on 6 Nov"
    feed(ids.layla, 4, WHEN.justNow), // last used just now
    feed(ids.kagiso, 5, before(2 * HOUR)), // last used 2 hours ago
  ],
  // Layla's plan from Thandi, which her day goes over. Its gram targets are ones the plan card on Thandi's page shows
  // whole at 360 px: that card (not this package's) cuts off "260 g", the base plan's carbs, at that width.
  nutrition_plans: [
    { id: id(0x601), trainer_id: ids.thandi, client_id: ids.linkLayla, kcal: 1800, protein_g: 130, carbs_g: 150, fat_g: 70, meals: {}, notes: null },
  ],
  food_diary: [
    // Sipho, under his 2 400 kcal: grams with a brand and a barcode, millilitres, two servings, small decimals.
    food(1, ids.sipho, 'breakfast', { name: 'Milk', brand: 'Clover', barcode: '6001299012345', amount: 250, unit: 'ml', kcal: 160, protein: 8.3, carbs: 12, fat: 8.8 }, '07:40'),
    food(2, ids.sipho, 'lunch', { name: 'Chicken breast', brand: 'Farm Fresh', barcode: '6001234567890', amount: 150, unit: 'g', kcal: 247.5, protein: 46.5, carbs: 0, fat: 5.4 }, '08:30'),
    food(3, ids.sipho, 'lunch', { name: 'Brown rice', amount: 180, unit: 'g', kcal: 202, protein: 4.7, carbs: 42.3, fat: 1.6 }, '08:31'),
    food(4, ids.sipho, 'snacks', { name: 'Buttermilk rusks', amount: 2, unit: 'serving', kcal: 260, protein: 5, carbs: 40, fat: 9.5 }, '08:45'),
    // Layla, over her 1 800 kcal, with a food named in Arabic script.
    food(5, ids.layla, 'breakfast', { name: 'شكشوكة', amount: 2, unit: 'serving', kcal: 640, protein: 34, carbs: 22, fat: 44 }, '07:30'),
    food(6, ids.layla, 'lunch', { name: 'Lamb tagine', amount: 1, unit: 'serving', kcal: 900, protein: 52, carbs: 60, fat: 48 }, '08:00'),
    food(7, ids.layla, 'snacks', { name: 'Medjool dates', amount: 100, unit: 'g', kcal: 282, protein: 2.5, carbs: 75, fat: 0.4 }, '08:20'),
    // Lerato, with no plan: no target.
    food(8, ids.lerato, 'breakfast', { name: 'Greek yoghurt', amount: 175, unit: 'g', kcal: 166, protein: 15.8, carbs: 6.8, fat: 8.6 }, '07:15'),
  ],
  custom_foods: [
    { id: id(0x701), user_id: ids.sipho, barcode: null, name: 'Granola', brand: 'Home made', per: '100g', kcal: 450, protein: 10, carbs: 64, fat: 16, serving_size: 45, liquid: false },
    { id: id(0x702), user_id: ids.sipho, barcode: null, name: 'Morning shake', brand: null, per: 'serving', kcal: 210, protein: 30, carbs: 12, fat: 4, serving_size: 300, liquid: true },
    { id: id(0x703), user_id: ids.sipho, barcode: '6009876543210', name: 'Iced tea', brand: 'Corner Shop', per: '100g', kcal: 32, protein: 0, carbs: 8, fat: 0, serving_size: null, liquid: true },
  ],
};

// ---------- Hooks ----------

// A function the database doesn't have yet (an older database): PostgREST answers 404 with PGRST202.
export function missing(fn) {
  return {
    rpc(name) {
      if (name !== fn) return;
      throw new RestError(404, {
        code: 'PGRST202',
        message: `Could not find the function public.${fn} in the schema cache`,
        details: null,
        hint: null,
      });
    },
    expectConsole: [/status of 404/],
  };
}

// A change to a table that the database refuses with an error the app has no words of its own for (a 500).
export function refused(table, method) {
  return {
    table(req) {
      if (req.table !== table || req.method !== method) return;
      throw new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });
    },
    expectConsole: [/status of 500/],
  };
}

// A function whose request never reaches the server (no signal).
export function offline(fn) {
  return {
    ...unreachable((method, path) => path === `/rest/v1/rpc/${fn}`),
    expectConsole: [/Failed to load resource: net::ERR_FAILED/],
  };
}

// ---------- Steps ----------

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, state = 'visible') {
  return locator.waitFor({ state, timeout: 8000 }).then(
    () => true,
    () => false,
  );
}

async function press(page, locator, what) {
  if (await shows(locator)) await locator.click();
  else await complain(page, `notify: no ${what} to press`);
}

const byId = (page, testId) => page.locator(`[data-testid="${testId}"]`).first();
export const click = (page, testId) => press(page, byId(page, testId), testId);
// A row found by a fixture's own words (a food's name), which stay the same in every locale.
export const clickText = (page, text) => press(page, page.getByText(text, { exact: true }).first(), `"${text}"`);

// The open food sheet's amount field, and its button that adds or saves: the second button after the field (the +
// step comes first). Found by their shape, which the build from before Release C has too (english --base), in every
// locale.
const amountField = (page) => page.locator('input[inputmode="decimal"]').first();
export async function typeAmount(page, text) {
  const field = amountField(page);
  if (await shows(field)) await field.fill(text);
  else await complain(page, 'notify: no amount field');
}
export const submitSheet = (page) =>
  press(page, amountField(page).locator('xpath=following::*[@role="button"][2]'), 'the food sheet’s Add button');

// Waits for an element the state is about, and says so when it never shows.
export async function expect(page, testId, state = 'visible') {
  if (!(await shows(byId(page, testId), state))) await complain(page, `notify: ${testId} is not ${state}`);
}

// Starts the app again with what a phone would have: `push` the state of phone notifications push.web.ts reads
// (window.__voltrixPush: 'ask', 'on', 'blocked', 'unavailable' or 'later'), `reminders` the browser's notification
// permission as 'default', so reminders can still be asked for (Chromium without a display answers 'denied').
export async function restart(page, { push = null, reminders = false } = {}) {
  await page.addInitScript(
    ({ push, reminders }) => {
      if (push) window.__voltrixPush = push;
      if (reminders && 'Notification' in window) {
        Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
        Notification.requestPermission = () => Promise.resolve('default');
      }
    },
    { push, reminders },
  );
  await page.reload();
}

// Types a message in the open chat and sends it with Enter (on a computer Enter sends).
export async function sendMessage(page, text) {
  const box = page.locator('textarea').first();
  if (!(await shows(box))) return complain(page, 'notify: no message box');
  await box.fill(text);
  await box.press('Enter');
}

// Types in the barcode field of the type-a-barcode page and looks it up with Enter.
export async function typeBarcode(page, digits) {
  const field = page.locator('input').first();
  if (!(await shows(field))) return complain(page, 'notify: no barcode field');
  await field.fill(digits);
  await field.press('Enter');
}

// ---------- The states ----------

// The notify states of one app (e2e/screens/<app>/notify.mjs). Both apps draw the same identical files; each app's
// people and routes differ.
export function notifyStates(app) {
  const coach = app === 'coach';
  const fixtures = ['shared-notify'];
  const messages = { route: '(app)/settings/messages.tsx', path: '/settings/messages', fixtures };
  const settings = { route: '(app)/settings/notifications.tsx', path: '/settings/notifications', fixtures };
  const calendar = { route: '(app)/settings/calendar.tsx', path: '/settings/calendar', fixtures };
  const home = { route: '(app)/(tabs)/index.tsx', path: '/', fixtures };
  // The person with every account notice, the main person of the app, one with quiet hours on, one with nothing.
  const account = coach ? people.johan : people.sipho;
  const main = coach ? people.thandi : people.sipho;
  const quiet = coach ? people.johan : people.lerato;
  const nobody = coach ? people.lindiwe : people.lerato;

  const states = [
    // Messages from Voltrix: every kind anyone gets, newest first, from just now to a week ago; the empty list; a
    // list that couldn't load.
    { name: 'notify-notices', ...messages, as: account },
    { name: 'notify-notices-empty', ...messages, as: nobody },
    { name: 'notify-notices-failed', ...messages, as: account, hooks: offline('my_notices') },

    // Home: "You have a message from Voltrix" (an unseen warning or removal), the announcements and the offer of
    // session reminders, which shows while the browser can still ask.
    { name: 'notify-home', ...home, as: main, act: (page) => restart(page, { reminders: true }) },

    // Settings › Notifications on the web, then as each state of a phone (push.web.ts), then with quiet hours on, its
    // time sheet, and choices that couldn't load.
    { name: 'notify-settings', ...settings, as: main },
    { name: 'notify-settings-on', ...settings, as: main, act: (page) => restart(page, { push: 'on' }) },
    { name: 'notify-settings-ask', ...settings, as: main, act: (page) => restart(page, { push: 'ask' }) },
    { name: 'notify-settings-blocked', ...settings, as: main, act: (page) => restart(page, { push: 'blocked' }) },
    { name: 'notify-settings-unavailable', ...settings, as: main, act: (page) => restart(page, { push: 'unavailable' }) },
    { name: 'notify-settings-later', ...settings, as: main, act: (page) => restart(page, { push: 'later' }) },
    { name: 'notify-settings-quiet', ...settings, as: quiet, act: (page) => expect(page, 'push-quiet-from') },
    { name: 'notify-settings-quiet-from', ...settings, as: quiet, act: (page) => click(page, 'push-quiet-from') },
    { name: 'notify-settings-quiet-to', ...settings, as: quiet, act: (page) => click(page, 'push-quiet-to') },
    { name: 'notify-settings-failed', ...settings, as: main, hooks: offline('my_notification_settings') },

    // The "Turn on notifications" sheet, right after sending a message on a phone that can still ask.
    {
      name: 'notify-push-ask',
      route: '(app)/chat/[id].tsx',
      path: `/chat/${ids.linkSipho}`, // Thandi and Sipho's chat, from either side
      as: main,
      fixtures,
      act: async (page) => {
        await restart(page, { push: 'ask' });
        await sendMessage(page, 'See you at 10.');
        await expect(page, 'push-ask-sheet');
      },
    },

    // Settings › Calendar link: off, on and never used, used yesterday; the function missing (an older database) or
    // not answering; and the two questions it asks before it acts.
    { name: 'notify-calendar-off', ...calendar, as: nobody },
    { name: 'notify-calendar-on', ...calendar, as: coach ? people.johan : people.kagiso },
    { name: 'notify-calendar-used', ...calendar, as: main },
    { name: 'notify-calendar-missing', ...calendar, as: main, hooks: missing('calendar_link') },
    { name: 'notify-calendar-failed', ...calendar, as: main, hooks: offline('calendar_link') },
    { name: 'notify-calendar-new-asked', ...calendar, as: main, act: (page) => click(page, 'calendar-new') },
    { name: 'notify-calendar-off-asked', ...calendar, as: main, act: (page) => click(page, 'calendar-off') },
    // Turned on from the off card: a new link, never used.
    { name: 'notify-calendar-made', ...calendar, as: nobody, act: (page) => click(page, 'calendar-get') },

    // The barcode page on a computer (no camera): a number too short to be a barcode.
    {
      name: 'notify-scan-short',
      route: '(app)/nutrition/scan.tsx',
      path: '/nutrition/scan',
      as: main,
      fixtures,
      act: (page) => typeBarcode(page, '12345'),
    },
  ];

  if (coach) {
    states.push(
      // The kinds only a trainer gets: the trial, free access, the Trainers list and the Verified badge.
      { name: 'notify-notices-trainer', ...messages, as: people.thandi },
      // A client's day of food on their page (Plan), with no plan (Lerato) and over the plan (Layla), and their weight
      // chart (Progress).
      { name: 'notify-client-food', route: '(app)/clients/[id]/index.tsx', path: `/clients/${ids.linkLerato}?tab=plan`, as: people.thandi, fixtures },
      { name: 'notify-client-food-over', route: '(app)/clients/[id]/index.tsx', path: `/clients/${ids.linkLayla}?tab=plan`, as: people.thandi, fixtures },
      { name: 'notify-client-chart', route: '(app)/clients/[id]/index.tsx', path: `/clients/${ids.linkSipho}?tab=progress`, as: people.thandi, fixtures },
    );
  } else {
    const nutrition = { route: '(app)/(tabs)/nutrition.tsx', path: '/nutrition', fixtures };
    const search = { route: '(app)/nutrition/search.tsx', fixtures };
    states.push(
      // A day of food under the target, over it, and with no target; an entry opened to change it.
      { name: 'notify-food-day', ...nutrition, as: people.sipho },
      { name: 'notify-food-over', ...nutrition, as: people.layla },
      { name: 'notify-food-no-target', ...nutrition, as: people.lerato },
      { name: 'notify-food-edit', ...nutrition, as: people.sipho, act: (page) => clickText(page, 'Chicken breast') },
      // Recent foods and the person's own foods, and one of them opened to add it (per 100 g with a serving size).
      { name: 'notify-food-recent', ...search, path: '/nutrition/search?mode=recent&meal=lunch', as: people.sipho },
      { name: 'notify-food-add', ...search, path: '/nutrition/search?mode=recent&meal=lunch', as: people.sipho, act: (page) => clickText(page, 'Granola') },
      { name: 'notify-food-add-serving', ...search, path: '/nutrition/search?mode=recent&meal=lunch', as: people.sipho, act: (page) => clickText(page, 'Morning shake') },
      // The food sheet's own check of the amount (0 is too little), and an add the server refused.
      {
        name: 'notify-food-add-too-little',
        ...search,
        path: '/nutrition/search?mode=recent&meal=lunch',
        as: people.sipho,
        act: async (page) => {
          await clickText(page, 'Granola');
          await typeAmount(page, '0');
          await submitSheet(page);
        },
      },
      {
        name: 'notify-food-add-failed',
        ...search,
        path: '/nutrition/search?mode=recent&meal=lunch',
        as: people.sipho,
        hooks: refused('food_diary', 'POST'),
        act: async (page) => {
          await clickText(page, 'Granola');
          await submitSheet(page);
        },
      },
      // The day while the trainer's targets can't be loaded (no signal): Eaten stays, the target shows a dash. A
      // target still loading never makes a finished screen (the harness waits for every request), and draws the same
      // words without the dash.
      { name: 'notify-food-target-failed', ...nutrition, as: people.sipho, hooks: offline('my_nutrition_plans') },
      // The weight chart, and the chart with nothing logged yet.
      { name: 'notify-chart', route: '(app)/progress/index.tsx', path: '/progress', as: people.sipho, fixtures },
      { name: 'notify-chart-empty', route: '(app)/progress/index.tsx', path: '/progress', as: people.lerato, fixtures },
    );
  }
  return states;
}
