// The money and exercise states of Voltrix Coach (PLAN C5, coach areas 6 and 8), beside routes.mjs's `client-money`,
// `earnings`, `owed`, `settings-prices`, `exercises` and `exercise-new`: a client's money page in each of its shapes,
// with the sheets for one payment, marking everything paid, selling a pack and changing one; Earnings by week and by
// month, before any price, on an older database and with more sessions than one page; Who owes you; Settings › Prices
// with its pickers and questions; and the exercise library, its picker for a workout, the exercise form and the sheet
// that says where an exercise is still used. The rows and steps are e2e/fixtures/coach-money.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  allPaid,
  answer,
  changeRows,
  dialogShown,
  expectShown,
  failedCall,
  failedRead,
  failReadsFromNow,
  failFromNow,
  fillsThree,
  missing,
  moneyIds as m,
  nalediFree,
  noOwnPrices,
  nothingDoneThisWeek,
  nothingPriced,
  noUsualPrice,
  nowhereUsed,
  packsEnded,
  press,
  sellMoves,
  stillUsed,
  type,
} from '../../fixtures/coach-money.mjs';
import { answerYes, justBeforeRecording, toastShown } from '../../fixtures/shared-blocks.mjs';

const thandi = people.thandi;
const fixtures = ['coach-money'];
const moneyOf = (link, more = {}) => ({
  route: '(app)/clients/[id]/money.tsx',
  path: `/clients/${link}/money`,
  as: thandi,
  fixtures,
  ...more,
});
const lerato = moneyOf(ids.linkLerato);
const layla = moneyOf(ids.linkLayla);
const earnings = { route: '(app)/earnings.tsx', path: '/earnings', as: thandi, fixtures };
const owed = { route: '(app)/owed.tsx', path: '/owed', as: thandi, fixtures };
const prices = { route: '(app)/settings/prices.tsx', path: '/settings/prices', as: thandi, fixtures };
const library = (query = '', more = {}) => ({
  route: '(app)/exercises/index.tsx',
  path: `/exercises${query}`,
  as: thandi,
  fixtures,
  ...more,
});
const form = (query = '', more = {}) => ({
  route: '(app)/exercises/new.tsx',
  path: `/exercises/new${query}`,
  as: thandi,
  fixtures,
  ...more,
});
const editHillSprints = form(`?id=${ids.exerciseOwn}`);

const FAILED = /Failed to load resource: net::ERR_FAILED/;
const STATUS_500 = /status of 500/;

// Steps the states share.
async function openPackSheet(page, packId) {
  await press(page, `money-pack-${packId}`);
}
async function openSell(page) {
  await press(page, 'money-sell', 'Sell a pack');
}
// The sheet's two counts (booked sessions, done ones not paid) arrived: Sell pack waits for them. Waited for before
// justBeforeRecording pauses the page's clock, which a late answer could no longer get past (C5's money-sell-sold
// flake, and money-sell-sold-moved in M2a's English diff: Sell pack disabled for 30 s).
async function sellCountsKnown(page) {
  await page.locator('[data-testid="sell-booked-loading"]').waitFor({ state: 'detached', timeout: 20000 });
}
// Earnings' previous and next week or month.
async function back(page, times = 1) {
  for (let i = 0; i < times; i += 1) await press(page, 'earnings-prev');
}
async function month(page) {
  await press(page, 'earnings-range-month', 'Month');
}
// The library's search field (no test id on the base build: its placeholder).
const SEARCH = { css: 'input[placeholder="Search exercises"]' };

export default [
  // ---------- A client's money ----------
  // Lerato owes two sessions and a pack; three packs; two sessions and a pack paid in the last 90 days.
  { name: 'money-client', ...lerato },
  // Layla (her name is in Arabic script) owes a session and a no-show, and has no packs.
  { name: 'money-client-one', ...moneyOf(ids.linkLayla) },
  // Sipho is paid up: one session paid by bank transfer, no packs.
  { name: 'money-client-paid-up', ...moneyOf(ids.linkSipho) },
  // Naledi: her pack is all used or booked, and she owes this morning's no-show and the pack.
  { name: 'money-client-pack-used', ...moneyOf(m.naledi) },
  // Omar owes only in US dollars, from before Thandi changed currency.
  { name: 'money-client-dollars', ...moneyOf(m.omar) },
  // Pieter has nothing to track yet.
  { name: 'money-client-empty', ...moneyOf(ids.linkPieter) },
  // The page couldn't be loaded.
  { name: 'money-client-failed', ...moneyOf(ids.linkLerato, { hooks: failedCall('owed_items') }) },
  // Marked paid, then the page couldn't load again.
  {
    name: 'money-client-refresh-failed',
    ...lerato,
    expectConsole: [STATUS_500],
    act: async (page, s) => {
      await press(page, 'money-mark-all');
      await press(page, 'mark-paid-method-cash');
      failReadsFromNow(s, 'sessions');
      await justBeforeRecording(page);
      await press(page, 'mark-paid-save');
      await toastShown(page);
      await expectShown(page, 'money-retry', 'Try again');
    },
  },

  // One payment: a done session (her pack has room), a no-show, a session already paid, a pack.
  { name: 'money-pay', ...lerato, act: (page) => press(page, `money-item-${m.leratoDone}`) },
  { name: 'money-pay-no-show', ...lerato, act: (page) => press(page, `money-item-${m.leratoNoShow}`) },
  {
    name: 'money-pay-pick-day',
    ...lerato,
    act: async (page) => {
      await press(page, `money-item-${m.leratoNoShow}`);
      await press(page, 'pay-day-pick');
    },
  },
  {
    name: 'money-pay-done',
    ...lerato,
    act: async (page) => {
      await press(page, `money-item-${m.leratoNoShow}`);
      await justBeforeRecording(page);
      await press(page, 'pay-method-card');
      await toastShown(page);
    },
  },
  {
    name: 'money-pay-put-on-pack',
    ...lerato,
    act: async (page) => {
      await press(page, `money-item-${m.leratoDone}`);
      await justBeforeRecording(page);
      await press(page, 'money-put-on-pack');
      await toastShown(page);
    },
  },
  { name: 'money-pay-paid', ...lerato, act: (page) => press(page, `money-paid-${m.leratoCash}`, 'Mon 2 Nov · Done') },
  { name: 'money-pay-paid-pack', ...lerato, act: (page) => press(page, `money-paid-${ids.pack}`, 'Pack of 10') },
  {
    name: 'money-pay-unpaid',
    ...lerato,
    act: async (page) => {
      await press(page, `money-paid-${m.leratoCash}`, 'Mon 2 Nov · Done');
      await justBeforeRecording(page);
      await press(page, 'pay-unpaid');
      await toastShown(page);
    },
  },

  // Everything marked paid in one go: the items, a way picked, one switched off, saved.
  { name: 'money-mark-paid', ...layla, act: (page) => press(page, 'money-mark-all') },
  // Lerato's: a pack not paid among her sessions, its line wrapping beside its amount on a narrow phone.
  { name: 'money-mark-paid-pack', ...lerato, act: (page) => press(page, 'money-mark-all') },
  {
    name: 'money-mark-paid-way',
    ...layla,
    act: async (page) => {
      await press(page, 'money-mark-all');
      await press(page, 'mark-paid-method-eft');
    },
  },
  {
    name: 'money-mark-paid-mine',
    ...layla,
    act: async (page) => {
      await press(page, 'money-mark-all');
      await press(page, 'mark-paid-method-eft');
      await press(page, `mark-paid-item-${ids.sessionNoShow}`);
    },
  },
  {
    name: 'money-mark-paid-done',
    ...layla,
    act: async (page) => {
      await press(page, 'money-mark-all');
      await press(page, 'mark-paid-method-eft');
      await press(page, `mark-paid-item-${ids.sessionNoShow}`);
      await justBeforeRecording(page);
      await press(page, 'mark-paid-save');
      await toastShown(page);
    },
  },
  // Omar owes only in US dollars, from before Thandi changed currency.
  { name: 'money-mark-paid-dollars', ...moneyOf(m.omar), act: (page) => press(page, 'money-mark-all') },
  {
    name: 'money-mark-paid-items-done',
    ...moneyOf(m.omar),
    act: async (page) => {
      await press(page, 'money-mark-all');
      await press(page, 'mark-paid-method-other');
      await justBeforeRecording(page);
      await press(page, 'mark-paid-save');
      await toastShown(page);
    },
  },

  // Selling a pack: Lerato has booked sessions and done ones not paid.
  { name: 'money-sell', ...lerato, act: openSell },
  {
    name: 'money-sell-other-size',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await press(page, 'sell-size-other');
    },
  },
  {
    name: 'money-sell-paid-now',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await press(page, 'sell-paid-now');
    },
  },
  {
    name: 'money-sell-moves',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await press(page, 'sell-use-booked');
      await press(page, 'sell-use-unpaid');
    },
  },
  {
    name: 'money-sell-ends',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await press(page, 'sell-ends-pick');
    },
  },
  {
    name: 'money-sell-no-way',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await press(page, 'sell-paid-now');
      await press(page, 'sell-save');
    },
  },
  {
    name: 'money-sell-no-price',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await type(page, 'sell-price', '');
      await press(page, 'sell-save');
    },
  },
  // Thandi has no usual price and Pieter none of his own: the price is asked for with an example.
  {
    name: 'money-sell-example',
    ...moneyOf(ids.linkPieter),
    act: async (page, s) => {
      await changeRows(page, s, noUsualPrice);
      await press(page, 'money-sell-empty');
    },
  },
  {
    name: 'money-sell-counts-failed',
    ...moneyOf(ids.linkLerato, { hooks: failedRead('sessions', 'HEAD') }),
    act: openSell,
  },
  {
    name: 'money-sell-sold',
    ...lerato,
    act: async (page) => {
      await openSell(page);
      await sellCountsKnown(page);
      await justBeforeRecording(page);
      await press(page, 'sell-save');
      await toastShown(page);
    },
  },
  {
    name: 'money-sell-sold-moved',
    ...moneyOf(ids.linkLerato, { hooks: sellMoves }),
    act: async (page) => {
      await openSell(page);
      await sellCountsKnown(page);
      await justBeforeRecording(page);
      await press(page, 'sell-save');
      await toastShown(page);
    },
  },

  // One pack: paid (no sessions on it), unpaid with one booked (remove it), and one whose places are all taken.
  { name: 'money-pack', ...lerato, act: (page) => openPackSheet(page, ids.pack) },
  { name: 'money-pack-unpaid', ...lerato, act: (page) => openPackSheet(page, m.leratoUnpaid) },
  { name: 'money-pack-ended', ...lerato, act: (page) => openPackSheet(page, m.leratoEnded) },
  { name: 'money-pack-taken', ...moneyOf(m.naledi), act: (page) => openPackSheet(page, m.nalediPack) },
  {
    name: 'money-pack-paid-now',
    ...lerato,
    act: async (page) => {
      await openPackSheet(page, m.leratoUnpaid);
      await press(page, 'pack-paid-yes', 'Paid');
      await press(page, 'pack-save');
    },
  },
  {
    name: 'money-pack-no-price',
    ...lerato,
    act: async (page) => {
      await openPackSheet(page, m.leratoUnpaid);
      await type(page, 'pack-price', '');
      await press(page, 'pack-save');
    },
  },
  {
    name: 'money-pack-ends',
    ...lerato,
    act: async (page) => {
      await openPackSheet(page, m.leratoUnpaid);
      await press(page, 'pack-ends-pick');
    },
  },
  {
    name: 'money-pack-remove',
    ...lerato,
    act: async (page, s) => {
      await openPackSheet(page, m.leratoUnpaid);
      await press(page, 'pack-remove');
      await dialogShown(page, s, 'asking to remove the pack');
    },
  },
  {
    name: 'money-pack-remove-empty',
    ...lerato,
    act: async (page, s) => {
      await openPackSheet(page, ids.pack);
      await press(page, 'pack-remove');
      await dialogShown(page, s, 'asking to remove the pack');
    },
  },
  {
    name: 'money-pack-removed',
    ...lerato,
    act: async (page) => {
      await openPackSheet(page, m.leratoUnpaid);
      await answerYes(page);
      await justBeforeRecording(page);
      await press(page, 'pack-remove');
      await toastShown(page);
    },
  },
  {
    name: 'money-pack-saved',
    ...lerato,
    act: async (page) => {
      await openPackSheet(page, m.leratoUnpaid);
      await type(page, 'pack-note', 'Pays at the end of the month');
      await justBeforeRecording(page);
      await press(page, 'pack-save');
      await toastShown(page);
    },
  },

  // ---------- Earnings ----------
  // This week: done sessions (one free, two with no price, one in US dollars), a no-show, a pack sold and one used.
  { name: 'money-earnings', ...earnings },
  { name: 'money-earnings-month', ...earnings, act: month },
  { name: 'money-earnings-last-week', ...earnings, act: (page) => back(page) },
  // A week with nothing done, a month with nothing done, and the week ahead.
  { name: 'money-earnings-quiet-week', ...earnings, act: (page) => back(page, 4) },
  {
    name: 'money-earnings-quiet-month',
    ...earnings,
    act: async (page) => {
      await month(page);
      await back(page, 2);
    },
  },
  { name: 'money-earnings-next-week', ...earnings, act: (page) => press(page, 'earnings-next') },
  // October: more done sessions than one page, then the rest.
  {
    name: 'money-earnings-more',
    ...earnings,
    act: async (page) => {
      await month(page);
      await back(page);
    },
  },
  {
    name: 'money-earnings-more-failed',
    ...earnings,
    expectConsole: [STATUS_500],
    act: async (page, s) => {
      await month(page);
      await back(page);
      await expectShown(page, 'earnings-more', 'Show more');
      failReadsFromNow(s, 'sessions');
      await justBeforeRecording(page);
      await press(page, 'earnings-more', 'Show more');
      await toastShown(page);
    },
  },
  // Nothing done yet this week.
  { name: 'money-earnings-nothing-yet', ...earnings, act: (page, s) => changeRows(page, s, nothingDoneThisWeek) },
  // Places on packs that ended unused.
  { name: 'money-earnings-packs-ended', ...earnings, hooks: packsEnded },
  // Before any price: the first price is asked for.
  {
    name: 'money-earnings-first-price',
    ...earnings,
    act: (page, s) =>
      changeRows(page, s, (db) => {
        noUsualPrice(db);
        noOwnPrices(db);
        nothingPriced(db);
      }),
  },
  // Sessions with no price, and no price to give them: the usual price is asked for.
  {
    name: 'money-earnings-set-price',
    ...earnings,
    act: (page, s) =>
      changeRows(page, s, (db) => {
        noUsualPrice(db);
        noOwnPrices(db);
      }),
  },
  // Giving sessions with no price their prices: the question, none priced, three priced.
  {
    name: 'money-earnings-fill',
    ...earnings,
    act: async (page, s) => {
      await press(page, 'earnings-fill');
      await dialogShown(page, s, 'asking to price the sessions');
    },
  },
  {
    name: 'money-earnings-filled-none',
    ...earnings,
    act: async (page) => {
      await answerYes(page);
      await justBeforeRecording(page);
      await press(page, 'earnings-fill');
      await toastShown(page);
    },
  },
  {
    name: 'money-earnings-filled',
    ...earnings,
    hooks: fillsThree,
    act: async (page) => {
      await answerYes(page);
      await justBeforeRecording(page);
      await press(page, 'earnings-fill');
      await toastShown(page);
    },
  },
  // An older database: no money_totals; then no session_totals either.
  { name: 'money-earnings-older', ...earnings, hooks: missing('money_totals') },
  { name: 'money-earnings-oldest', ...earnings, hooks: missing('money_totals', 'session_totals') },
  // The page couldn't be loaded; then loaded, and couldn't load again after pricing.
  { name: 'money-earnings-failed', ...earnings, hooks: failedRead('sessions') },
  {
    name: 'money-earnings-refresh-failed',
    ...earnings,
    expectConsole: [STATUS_500],
    act: async (page, s) => {
      await answerYes(page);
      failReadsFromNow(s, 'sessions');
      await justBeforeRecording(page);
      await press(page, 'earnings-fill');
      await toastShown(page);
      await expectShown(page, 'earnings-retry');
    },
  },

  // ---------- Who owes you ----------
  // Lerato, Layla, Naledi and Omar (only US dollars); Karen is archived.
  { name: 'money-owed', ...owed },
  { name: 'money-owed-paid-up', ...owed, act: (page, s) => changeRows(page, s, allPaid) },
  { name: 'money-owed-failed', ...owed, hooks: failedCall('clients_overview_v2') },
  {
    name: 'money-owed-refresh-failed',
    ...owed,
    expectConsole: [FAILED],
    act: async (page, s) => {
      await press(page, `owed-paid-${ids.linkLayla}`);
      await press(page, 'mark-paid-method-cash');
      failFromNow(s, (method, p) => method === 'POST' && p === '/rest/v1/rpc/clients_overview_v2');
      await justBeforeRecording(page);
      await press(page, 'mark-paid-save');
      await toastShown(page);
    },
  },
  // Marking one client paid from the list: Layla's sheet; it couldn't load; she owes nothing any more.
  { name: 'money-owed-mark', ...owed, act: (page) => press(page, `owed-paid-${ids.linkLayla}`) },
  {
    name: 'money-owed-mark-failed',
    ...owed,
    expectConsole: [FAILED],
    act: async (page, s) => {
      failFromNow(s, (method, p) => method === 'POST' && p === '/rest/v1/rpc/owed_items');
      await press(page, `owed-paid-${ids.linkLayla}`);
      await expectShown(page, 'mark-paid-retry');
    },
  },
  {
    name: 'money-owed-mark-nothing',
    ...owed,
    hooks: answer('owed_items', []),
    act: (page) => press(page, `owed-paid-${ids.linkLayla}`),
  },

  // ---------- Settings › Prices ----------
  { name: 'money-prices-currency', ...prices, act: (page) => press(page, 'prices-currency') },
  { name: 'money-prices-country', ...prices, act: (page) => press(page, 'prices-country') },
  {
    name: 'money-prices-change-currency',
    ...prices,
    act: async (page, s) => {
      await press(page, 'prices-currency');
      await press(page, 'currency-USD');
      await dialogShown(page, s, 'asking to change the currency');
    },
  },
  {
    name: 'money-prices-changed',
    ...prices,
    act: async (page) => {
      await answerYes(page);
      await press(page, 'prices-currency');
      await press(page, 'currency-USD');
      await press(page, 'prices-country');
      await press(page, 'country-US');
    },
  },
  { name: 'money-prices-bad-price', ...prices, act: (page) => type(page, 'prices-price', '4 0 0 R') },
  {
    name: 'money-prices-saved',
    ...prices,
    act: async (page) => {
      await type(page, 'prices-price', '480');
      await justBeforeRecording(page);
      await press(page, 'prices-save');
      await toastShown(page);
    },
  },
  // A first usual price: sessions with no price can take it.
  {
    name: 'money-prices-first',
    ...prices,
    act: async (page, s) => {
      await changeRows(page, s, noUsualPrice);
      await type(page, 'prices-price', '400');
      await press(page, 'prices-save');
      await dialogShown(page, s, 'asking to price the sessions');
    },
  },
  {
    name: 'money-prices-no-shows',
    ...prices,
    act: async (page) => {
      await justBeforeRecording(page);
      await press(page, 'prices-no-shows');
      await toastShown(page);
    },
  },
  // The one client with a price of their own trains for free.
  { name: 'money-prices-own-free', ...prices, act: (page, s) => changeRows(page, s, nalediFree) },
  { name: 'money-prices-none', ...prices, act: (page, s) => changeRows(page, s, noOwnPrices) },
  { name: 'money-prices-failed', ...prices, hooks: failedRead('clients') },

  // ---------- Exercises ----------
  { name: 'money-exercises', ...library() },
  // The library couldn't be loaded: the notice and its Try again, and no rows loading for ever.
  { name: 'money-exercises-failed', ...library(), hooks: failedRead('exercises') },
  { name: 'money-exercises-search', ...library(), act: (page) => type(page, 'exercises-search', 'squat', SEARCH) },
  { name: 'money-exercises-search-none', ...library(), act: (page) => type(page, 'exercises-search', 'zercher', SEARCH) },
  { name: 'money-exercises-group', ...library(), act: (page) => press(page, 'exercises-group-legs', 'Legs') },
  { name: 'money-exercises-group-empty', ...library(), act: (page) => press(page, 'exercises-group-arms', 'Arms') },
  { name: 'money-exercises-pick', ...library(`?workoutId=${ids.workoutA}`) },
  // The form: a new exercise's checks; Thandi's own, to edit; one that is gone.
  { name: 'money-exercise-no-name', ...form(), act: (page) => press(page, 'exercise-save', 'Add exercise') },
  {
    name: 'money-exercise-no-group',
    ...form(),
    act: async (page) => {
      await type(page, 'exercise-name', 'Sled pull', { css: 'input[placeholder="For example: Sled Push"]' });
      await press(page, 'exercise-save', 'Add exercise');
    },
  },
  { name: 'money-exercise-edit', ...editHillSprints },
  { name: 'money-exercise-missing', ...form(`?id=${m.gone}`) },
  // Deleting it: the question; refused, since workouts use it, with where; where couldn't be checked; nowhere now.
  {
    name: 'money-exercise-delete',
    ...editHillSprints,
    act: async (page, s) => {
      await press(page, 'exercise-delete', 'Delete exercise');
      await dialogShown(page, s, 'asking to delete the exercise');
    },
  },
  {
    name: 'money-exercise-in-use',
    ...form(`?id=${ids.exerciseOwn}`, { hooks: stillUsed }),
    act: async (page) => {
      await answerYes(page);
      await press(page, 'exercise-delete', 'Delete exercise');
      await expectShown(page, 'exercise-usage');
    },
  },
  {
    name: 'money-exercise-in-use-failed',
    ...form(`?id=${ids.exerciseOwn}`, { hooks: stillUsed }),
    expectConsole: [STATUS_500],
    act: async (page, s) => {
      await answerYes(page);
      failReadsFromNow(s, 'workout_exercises');
      await press(page, 'exercise-delete', 'Delete exercise');
      await expectShown(page, 'exercise-usage-retry');
    },
  },
  {
    name: 'money-exercise-in-use-none',
    ...form(`?id=${ids.exerciseOwn}`, { hooks: nowhereUsed }),
    act: async (page) => {
      await answerYes(page);
      await press(page, 'exercise-delete', 'Delete exercise');
      await expectShown(page, 'exercise-usage-none');
    },
  },
];
