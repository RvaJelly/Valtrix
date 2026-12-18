// Home, Updates, Requests and Needs you of Voltrix Coach (PLAN C2; DESIGN 6.4, 7.9): Home with requests, the day,
// updates, clients who need the trainer, the week's figures and the account cards; the request sheet in every state
// and the toasts an answer raises; a new trainer's Get started; a video call on now; the Needs you page with every
// kind; the Updates page by day with its New marks and pills; the Requests page with times, people and answered
// requests of every status; the Chat tab with no chats yet; and what can go wrong on each. The data and steps are
// e2e/fixtures/coach-home.mjs.
import { ids as base, people } from '../../fixtures/base.mjs';
import {
  answerFailed,
  approveAnswersJson,
  at,
  click,
  expect,
  ids,
  justBeforeRecording,
  liveNews,
  offline,
  olderNewsFail,
  refused,
  requestWithdrawn,
  scrollToEnd,
  tableOffline,
  timeFilled,
  toastShown,
  withdrawn,
  zinhle,
} from '../../fixtures/coach-home.mjs';

const fixtures = ['coach-home'];
const thandi = people.thandi;
const home = { route: '(app)/(tabs)/index.tsx', path: '/', as: thandi, fixtures };
const needsYou = { route: '(app)/needs-you.tsx', path: '/needs-you', as: thandi, fixtures };
const news = { route: '(app)/news.tsx', path: '/news', as: thandi, fixtures };
const requests = { route: '(app)/requests.tsx', path: '/requests', as: thandi, fixtures };

// The request sheet, opened from a row on Home.
const openSheet = (requestId) => (page) => click(page, `request-row-${requestId}`);

export default [
  // Home with everything: four times asked for and "See all" (six waiting), Sipho up next in an hour, two sessions
  // to mark, three updates and "2 more updates", five clients who need Thandi of ten, the week's figures and the
  // profile card.
  { name: 'home-full', ...home },

  // The request sheet: a note and "Asked 2 h ago"; a request on the client's pack; a time that clashes with Sipho's
  // session today, named.
  { name: 'home-request-sheet', ...home, act: openSheet(ids.askSipho) },
  { name: 'home-request-pack', ...home, act: openSheet(ids.askLerato) },
  { name: 'home-request-clash', ...home, act: openSheet(ids.askLayla) },
  // Approve on the row turned away: the time filled since ("Book anyway"), the client withdrew it (settled), or an
  // error the app has no words for.
  { name: 'home-request-busy', ...home, hooks: timeFilled, act: (page) => click(page, `home-approve-${ids.askSipho}`) },
  { name: 'home-request-settled', ...home, hooks: requestWithdrawn, act: (page) => click(page, `home-approve-${ids.askSipho}`) },
  {
    name: 'home-request-refused',
    ...home,
    hooks: answerFailed,
    act: async (page) => {
      await openSheet(ids.askSipho)(page);
      await click(page, 'request-approve');
      await expect(page, 'request-error');
    },
  },
  // The request withdrawn while its sheet is open.
  {
    name: 'home-request-gone',
    ...home,
    act: async (page, s) => {
      await openSheet(ids.askSipho)(page);
      await withdrawn(page, s, ids.askSipho);
    },
  },
  // Approved from the row, and declined from the sheet: the toasts.
  {
    name: 'home-request-approved',
    ...home,
    hooks: approveAnswersJson,
    act: async (page) => {
      await justBeforeRecording(page);
      await click(page, `home-approve-${ids.askSipho}`);
      await toastShown(page);
    },
  },
  {
    name: 'home-request-declined',
    ...home,
    act: async (page) => {
      await openSheet(ids.askSipho)(page);
      await justBeforeRecording(page);
      await click(page, 'request-decline');
      await toastShown(page);
    },
  },

  // Clear on Updates refused: the toast.
  {
    name: 'home-updates-clear-failed',
    ...home,
    hooks: refused('news', 'PATCH'),
    act: async (page) => {
      await justBeforeRecording(page);
      await click(page, 'home-updates-clear');
      await toastShown(page);
    },
  },

  // News from a client while Home is open: the toast for each kind.
  {
    name: 'home-live-booked',
    ...home,
    act: (page, s) => liveNews(page, s, 'liveBooked', 'booked', base.linkLerato, { session_id: ids.liveBooked, starts_at: at(24, '17:30'), minutes: 45, name: 'Lerato Dlamini' }),
  },
  {
    name: 'home-live-requested',
    ...home,
    act: (page, s) => liveNews(page, s, 'liveRequested', 'requested', base.linkSipho, { request_id: ids.liveRequested, starts_at: at(25, '10:00'), minutes: 60, name: 'Sipho Ndlovu' }),
  },
  {
    name: 'home-live-cancelled',
    ...home,
    act: (page, s) => liveNews(page, s, 'liveCancelled', 'cancelled', base.linkLayla, { session_id: base.sessionTomorrow, starts_at: at(17, '07:00'), minutes: 60, name: 'ليلى حسن' }),
  },
  {
    name: 'home-live-training',
    ...home,
    act: (page, s) => liveNews(page, s, 'liveTraining', 'training_request', null, { request_id: ids.liveTraining, name: 'Naledi Sithole' }),
  },

  // The day that couldn't be loaded, and the week's money that couldn't (round 3's and round 2's functions both).
  { name: 'home-day-failed', ...home, hooks: tableOffline('sessions') },
  { name: 'home-money-failed', ...home, hooks: offline('money_totals', 'session_totals') },

  // A trainer in her free trial with no clients yet: Get started, nothing booked today, the trial card.
  { name: 'home-new-trainer', ...home, as: people.lindiwe },
  // The last day of a trial, a video call on now with a client who is not on the app yet, no price and no photo,
  // everyone on track.
  { name: 'home-last-day', ...home, as: zinhle },
  // A video call on now with a client on the app (Join), and one session to mark.
  { name: 'home-live-call', ...home, as: people.johan },

  // Needs you: every kind, grouped; nobody; the list that couldn't be loaded.
  { name: 'home-needs-you', ...needsYou },
  { name: 'home-needs-you-empty', ...needsYou, as: zinhle },
  { name: 'home-needs-you-failed', ...needsYou, hooks: offline('clients_overview_v2', 'clients_overview') },

  // Updates: today, yesterday and older days with New marks and the two pills; none yet; the list that couldn't be
  // loaded; a first page that fills (Johan's 50), then older ones that couldn't be loaded, and the end of the 30 days.
  { name: 'home-news', ...news },
  { name: 'home-news-empty', ...news, as: people.lindiwe },
  { name: 'home-news-failed', ...news, hooks: tableOffline('news') },
  { name: 'home-news-older-failed', ...news, as: people.johan, hooks: olderNewsFail, act: scrollToEnd },
  { name: 'home-news-end', ...news, as: people.johan, act: scrollToEnd },

  // Requests: times asked for, people asking and the answered ones with every status; none; the lists that couldn't
  // be loaded; the sheet of a request with a long note, asked three days ago.
  { name: 'home-requests', ...requests },
  { name: 'home-requests-empty', ...requests, as: people.lindiwe },
  { name: 'home-requests-failed', ...requests, hooks: offline('booking_requests_for_me') },
  { name: 'home-requests-sheet', ...requests, act: openSheet(ids.askAnele) },

  // The Chat tab of a trainer with no chats yet.
  { name: 'home-messages-empty', route: '(app)/(tabs)/messages.tsx', path: '/messages', as: people.lindiwe, fixtures },
];
