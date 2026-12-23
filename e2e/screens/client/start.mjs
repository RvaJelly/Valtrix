// The start and Home states of Voltrix (PLAN K1, client areas 1 and 2), beside routes.mjs's `welcome`, `sign-in`,
// `sign-up`, `forgot-password`, `new-password`, `invite-link`, `invite-link-cut` and `home`: the welcome screen (an
// empty clipboard, a trainer's invite); signing in (each refusal, an email not confirmed with a link or a code, a
// suspended account); signing up (its errors, an address that has an account, the email to confirm, Terms ticked too
// long ago, a trainer's invite waiting); a forgotten password by link and by code; a new password; and Home in each of
// its cases: no trainer yet (the connect card, a long email, a request to train waiting, an invite), a trainer account,
// nothing booked, a next session that isn't soon, times waiting for an answer, a trainer's answer, the health card,
// trainers with and without names, the Today card's workouts, food, habits and a workout kept on the phone, and the
// loads that fail. The rows and steps are e2e/fixtures/client-start.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  answering,
  dialogShown,
  EMAIL,
  expectShown,
  failedCalls,
  holdClock,
  inPounds,
  later,
  PASSWORD,
  press,
  signIn,
  signUp,
  startPeople,
  submitFrom,
  tickTerms,
  typeInto,
  workoutOnPhone,
} from '../../fixtures/client-start.mjs';
import { answers, authAnswers, justBeforeRecording, service, toastShown } from '../../fixtures/shared-blocks.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';
import { CLOCK } from '../../fake/server.mjs';
import { RECORD_AFTER_MS } from '../../lib/harness.mjs';
import { profileUnreachable } from '../../lib/hooks.mjs';

const sipho = people.sipho;
const fixtures = ['client-start'];
const signedOut = { as: null, storage: languageSaved('en'), fixtures };
const welcome = { route: '(auth)/index.tsx', path: '/', ...signedOut };
const signInPage = { route: '(auth)/sign-in.tsx', path: '/sign-in', ...signedOut };
const signUpPage = { route: '(auth)/sign-up.tsx', path: '/sign-up', ...signedOut };
const forgot = { route: '(auth)/forgot-password.tsx', path: '/forgot-password', ...signedOut };
const home = { route: '(app)/(tabs)/index.tsx', path: '/', fixtures };

// service_status() with email confirmations and resets by link (email mode 'link'), not by code.
const byLink = answers({ service_status: service({ email_mode: 'link' }) });

// Sign-in service answers (shared-blocks' authAnswers) for one page.
const banned = () => ({ status: 400, body: { code: 400, error_code: 'user_banned', msg: 'User is banned' } });

// Pieter's invite (base: Thandi's code K7QM2XJ9), kept on the phone as the invite link keeps it.
const pendingInvite = { 'voltrix.pendingInvite': JSON.stringify({ code: 'K7QM2XJ9', at: Date.parse('2026-11-16T06:50:00.000Z'), lang: null, from: 'link' }) };

// Home at another time of the fixtures' day.
// The button inside the element with this test id (a TextLink in a View that carries the id).
async function pressIn(page, testId) {
  const el = page.locator(`[data-testid="${testId}"] [role="button"]`).filter({ visible: true }).first();
  if (await el.waitFor({ timeout: 10000 }).then(() => true, () => false)) await el.click();
  else await page.evaluate((m) => console.error(m), `start: no button in ${testId} to press`);
}

// The page's clock set two seconds before the sweep records it, still running: a toast raised now (it shows for 2.5 s,
// components/toast.tsx) is on the screen then. Paste's note measures where it may show first, which needs the page's
// animation frames, so the clock keeps running (shared-blocks' justBeforeRecording pauses it).
async function nearRecording(page) {
  await page.clock.setSystemTime(new Date(new Date(CLOCK).getTime() + RECORD_AFTER_MS - 2000));
}

const clockAt = (time) => new Date(`2026-11-16T${time}:00+02:00`).toISOString();

export default [
  // ---------- Welcome ----------
  // Paste with nothing on the clipboard: the note says where the code is.
  {
    name: 'start-welcome-paste-empty',
    ...welcome,
    act: async (page) => {
      await page.evaluate(() => {
        try {
          Object.defineProperty(navigator.clipboard, 'readText', { value: () => Promise.resolve(''), configurable: true });
          Object.defineProperty(navigator.clipboard, 'read', { value: () => Promise.resolve([]), configurable: true });
        } catch {
          // A browser without a clipboard: the link isn't shown, and the state reports it below.
        }
      });
      await nearRecording(page);
      await pressIn(page, 'welcome-paste');
      await toastShown(page);
    },
  },
  // A trainer's invite waiting from its link: the invite card in place of the list.
  { name: 'start-welcome-invite', ...welcome, storage: { ...languageSaved('en'), ...pendingInvite } },

  // ---------- Sign in ----------
  // Nothing typed: the email is asked for; then an email and no password.
  { name: 'start-sign-in-empty', ...signInPage, act: (page) => submitFrom(page, PASSWORD, 'password field') },
  {
    name: 'start-sign-in-no-password',
    ...signInPage,
    act: async (page) => {
      await typeInto(page, EMAIL, sipho, 'email field');
      await submitFrom(page, PASSWORD, 'password field');
    },
  },
  // A wrong password: the refusal shows at the password.
  { name: 'start-sign-in-wrong', ...signInPage, act: (page) => signIn(page, sipho, 'not my password'), expectConsole: [/status of 400/] },
  // An email not confirmed yet, with email codes on (the base's mode): "Send a code"; then the code page.
  {
    name: 'start-sign-in-unconfirmed',
    ...signInPage,
    act: (page) => signIn(page, startPeople.mbali),
    expectConsole: [/status of 400/],
  },
  {
    name: 'start-sign-in-code',
    ...signInPage,
    act: async (page) => {
      await signIn(page, startPeople.mbali);
      await holdClock(page);
      await press(page, 'sign-in-resend');
      await expectShown(page, 'email-code');
    },
    expectConsole: [/status of 400/],
  },
  // The same with confirmation links: "Send it again", then the new link's notice.
  { name: 'start-sign-in-unconfirmed-link', ...signInPage, hooks: byLink, act: (page) => signIn(page, startPeople.mbali), expectConsole: [/status of 400/] },
  {
    name: 'start-sign-in-link-sent',
    ...signInPage,
    hooks: byLink,
    act: async (page) => {
      await signIn(page, startPeople.mbali);
      await press(page, 'sign-in-resend');
      await expectShown(page, 'sign-in-link-sent', `We sent a new link to ${startPeople.mbali}. Open it to confirm your account, then sign in.`);
    },
    expectConsole: [/status of 400/],
  },
  // A suspended account: the hold screen, from the sign-in service's answer compared by key.
  {
    name: 'start-sign-in-suspended',
    ...signInPage,
    act: async (page) => {
      await authAnswers(page, 'token', 'POST', banned);
      await signIn(page, people.ayesha);
    },
    expectConsole: [/status of 400/],
  },

  // ---------- Sign up ----------
  // The form after the Terms, with and without a trainer's invite waiting.
  { name: 'start-sign-up-form', ...signUpPage, act: tickTerms },
  { name: 'start-sign-up-invite', ...signUpPage, storage: { ...languageSaved('en'), ...pendingInvite }, act: tickTerms },
  // Nothing typed: the name is asked for; then no email; then a short password.
  { name: 'start-sign-up-empty', ...signUpPage, act: (page) => signUp(page, { name: null, email: null, password: null }) },
  { name: 'start-sign-up-no-email', ...signUpPage, act: (page) => signUp(page, { email: null }) },
  { name: 'start-sign-up-short', ...signUpPage, act: (page) => signUp(page, { password: 'short' }) },
  // An address with a Voltrix account already.
  { name: 'start-sign-up-existing', ...signUpPage, act: (page) => signUp(page, { email: sipho }) },
  // A confirmation link (email mode 'link'), sent again; and the code page (the base's mode 'code').
  { name: 'start-sign-up-check-email', ...signUpPage, hooks: byLink, act: (page) => signUp(page) },
  {
    name: 'start-sign-up-sent-again',
    ...signUpPage,
    hooks: byLink,
    act: async (page) => {
      await signUp(page);
      await press(page, 'check-email-resend', 'Send it again');
      await expectShown(page, 'check-email-resend', 'Sent again');
    },
  },
  {
    name: 'start-sign-up-code',
    ...signUpPage,
    act: async (page) => {
      await tickTerms(page);
      await holdClock(page);
      await signUp(page, { ticked: true });
      await expectShown(page, 'email-code');
    },
  },
  // The Terms were ticked more than 15 minutes before Create account: ticked again.
  {
    name: 'start-sign-up-tick-again',
    ...signUpPage,
    act: async (page) => {
      await tickTerms(page);
      await typeInto(page, 'input[autocomplete="name"]', 'Nomsa Dube', 'name field');
      await typeInto(page, EMAIL, 'nomsa.dube@example.com', 'email field');
      await typeInto(page, PASSWORD, 'long enough', 'password field');
      await later(page, 16 * 60_000, () => submitFrom(page, PASSWORD, 'password field'));
      await expectShown(page, 'terms-gate');
    },
  },

  // ---------- Forgot password ----------
  { name: 'start-forgot-empty', ...forgot, act: (page) => submitFrom(page, EMAIL, 'email field') },
  { name: 'start-forgot-link', ...forgot, hooks: byLink },
  {
    name: 'start-forgot-link-sent',
    ...forgot,
    hooks: byLink,
    act: async (page) => {
      await typeInto(page, EMAIL, sipho, 'email field');
      await submitFrom(page, EMAIL, 'email field');
    },
  },
  {
    name: 'start-forgot-code',
    ...forgot,
    act: async (page) => {
      await holdClock(page);
      await typeInto(page, EMAIL, sipho, 'email field');
      await submitFrom(page, EMAIL, 'email field');
      await expectShown(page, 'email-code');
    },
  },

  // ---------- A new password (the reset link) ----------
  {
    name: 'start-new-password-short',
    route: 'new-password.tsx',
    path: `/?token_hash=e2e:${ids.sipho}&type=recovery`,
    as: null,
    fixtures,
    act: async (page) => {
      await typeInto(page, PASSWORD, 'short', 'password field');
      await submitFrom(page, PASSWORD, 'password field');
    },
  },

  // ---------- Home without a trainer ----------
  // Connect with your trainer: the email (a long one, Nandi's), the code, Check again; Johan's no to her request.
  { name: 'start-home-new', ...home, as: people.kagiso },
  { name: 'start-home-long-email', ...home, as: startPeople.nandi },
  {
    name: 'start-home-email-copied',
    ...home,
    as: people.kagiso,
    act: async (page) => {
      await page.evaluate(() => {
        try {
          Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.resolve(), configurable: true });
        } catch {
          // A browser without a clipboard.
        }
      });
      await press(page, 'home-email-copy');
      await expectShown(page, 'home-email-copy', 'Copied');
    },
  },
  // "I have an invite code": the code sheet.
  { name: 'start-home-code', ...home, as: people.kagiso, act: (page) => press(page, 'home-enter-code', 'I have an invite code') },
  // An invite from Thandi to Bheki's email.
  { name: 'start-home-invited', ...home, as: startPeople.bheki },
  // A request to train waiting for Thandi, and Withdraw's question.
  { name: 'start-home-request', ...home, as: startPeople.zola },
  {
    name: 'start-home-request-withdraw',
    ...home,
    as: startPeople.zola,
    act: async (page, s) => {
      await press(page, 'home-request-withdraw', 'Withdraw');
      await dialogShown(page, s, 'to withdraw the request');
    },
  },
  // Withdrawn by the time it was sent: Thandi had answered already.
  {
    name: 'start-home-request-answered',
    ...home,
    as: startPeople.zola,
    hooks: answering('withdraw_request', false),
    act: async (page) => {
      await page.evaluate(() => {
        window.confirm = () => true;
      });
      await justBeforeRecording(page);
      await press(page, 'home-request-withdraw', 'Withdraw');
      await toastShown(page);
    },
  },
  // A trainer's own account in Voltrix: the trainer card.
  { name: 'start-home-trainer-account', ...home, as: people.thandi },

  // ---------- Home with trainers ----------
  // One trainer, nothing booked: Book a time with Thandi; Thandi's no to a time; four workouts today, one done; past
  // the day's calories.
  { name: 'start-home-nothing-booked', ...home, as: startPeople.amara },
  // Johan books Tumi's sessions; his yes to her request to train.
  { name: 'start-home-trainer-books', ...home, as: startPeople.tumi },
  // A session on Thursday (not soon), two times waiting for Thandi, her yes to a third, a pack, a rest day.
  { name: 'start-home-waiting', ...home, as: startPeople.refilwe },
  // Times waiting for two trainers, one of them paused.
  { name: 'start-home-waiting-two', ...home, as: startPeople.lwazi },
  // No name on the account, and a trainer with no name.
  { name: 'start-home-no-names', ...home, as: startPeople.sizakele },
  // Lerato: one trainer, a session online today (the next session first), her pack, the weekly check-in and Thandi's
  // reply to the last one.
  { name: 'start-home-lerato', ...home, as: people.lerato },
  // Sipho in the afternoon and the evening (the greeting), and with pounds and ounces.
  { name: 'start-home-afternoon', ...home, as: sipho, clock: clockAt('14:00') },
  { name: 'start-home-evening', ...home, as: sipho, clock: clockAt('19:30') },
  { name: 'start-home-pounds', ...home, as: sipho, storage: inPounds },
  // A workout kept on the phone: going (two of six sets), finished but not saved (one set), and too old to save.
  { name: 'start-home-workout-going', ...home, as: sipho, storage: workoutOnPhone(ids.sipho) },
  { name: 'start-home-workout-unsaved', ...home, as: sipho, storage: workoutOnPhone(ids.sipho, { done: 1, finished: true }) },
  { name: 'start-home-workout-old', ...home, as: sipho, storage: workoutOnPhone(ids.sipho, { day: '2026-11-02', finished: true }) },
  {
    name: 'start-home-workout-discard',
    ...home,
    as: sipho,
    storage: workoutOnPhone(ids.sipho, { day: '2026-11-02', finished: true }),
    act: async (page, s) => {
      await press(page, 'today-discard', 'Discard');
      await dialogShown(page, s, 'to discard the workout');
    },
  },

  // ---------- Home when loads fail ----------
  // Nothing loads; the sessions don't; the account's details don't; today's workouts don't.
  {
    name: 'start-home-failed',
    ...home,
    as: sipho,
    hooks: failedCalls('my_trainers_v2', 'my_invites', 'my_sessions_v2', 'list_trainers', 'list_trainers_v2', 'feed_stories'),
  },
  { name: 'start-home-sessions-failed', ...home, as: sipho, hooks: failedCalls('my_sessions_v2') },
  { name: 'start-home-profile-failed', ...home, as: sipho, hooks: profileUnreachable },
  { name: 'start-home-today-failed', ...home, as: sipho, hooks: failedCalls('my_plan', 'my_plan_v2') },
];
