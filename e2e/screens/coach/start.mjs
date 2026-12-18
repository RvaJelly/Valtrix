// The start and clients states of Voltrix Coach (PLAN C1, coach areas 1 and 3), beside routes.mjs's `welcome`,
// `sign-in`, `sign-up`, `forgot-password`, `setup`, `paywall`, `wrong-app`, `connecting`, `update-pending`,
// `new-password`, `subscribe`, `clients` and `client-new`: the welcome screen; signing in (each refusal, an email not
// confirmed with a link or a code, a suspended account); signing up (its errors, an address that has an account, a
// refusal, the email to confirm, Terms ticked too long ago); a forgotten password by link and by code; a new password;
// Set up; the plan before, during and after the free trial; the screens for a client account, no connection and a
// database waiting for an update; the Clients tab (searched, archived, empty, failed); adding a client (each question
// and refusal) and editing one; the WhatsApp invite for each kind of client; and the sheet of someone asking to train.
// The rows and steps are e2e/fixtures/coach-start.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  addRefused,
  appStatuses,
  CLIENT_PHONE,
  dialogShown,
  EMAIL,
  expectShown,
  failedCall,
  failedGet,
  FIRST_NAME,
  holdClock,
  later,
  PASSWORD,
  press,
  refusedCall,
  search,
  signIn,
  signUp,
  startIds as s,
  startPeople,
  submitClient,
  submitFrom,
  textAnswers,
  tickTerms,
  typeInto,
} from '../../fixtures/coach-start.mjs';
import { answers, authAnswers, justBeforeRecording, service, toastShown } from '../../fixtures/shared-blocks.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';
import { combine, olderDatabase, profileUnreachable } from '../../lib/hooks.mjs';
import { termsKnown, termsPending } from '../../lib/phone.mjs';

const thandi = people.thandi;
const fixtures = ['coach-start'];
const signedOut = { as: null, storage: languageSaved('en'), fixtures };
const welcome = { route: '(auth)/index.tsx', path: '/', ...signedOut };
const signInPage = { route: '(auth)/sign-in.tsx', path: '/sign-in', ...signedOut };
const signUpPage = { route: '(auth)/sign-up.tsx', path: '/sign-up', ...signedOut };
const forgot = { route: '(auth)/forgot-password.tsx', path: '/forgot-password', ...signedOut };
const clientsTab = { route: '(app)/(tabs)/clients.tsx', path: '/clients', as: thandi, fixtures, hooks: appStatuses };
const newClient = { route: '(app)/clients/new.tsx', path: '/clients/new', as: thandi, fixtures };
// The client's page and the Requests page answer their functions' texts as JSON, and the client's page gives the
// clients' statuses (the fixtures' textAnswers and appStatuses).
const pageHooks = combine(appStatuses, textAnswers);
const clientPage = (link, query = '') => ({
  route: '(app)/clients/[id]/index.tsx',
  path: `/clients/${link}${query}`,
  as: thandi,
  fixtures,
  hooks: pageHooks,
});
const requests = { route: '(app)/requests.tsx', path: '/requests', as: thandi, fixtures, hooks: textAnswers };

// service_status() with email confirmations and resets by link (email mode 'link'), not by code.
const byLink = answers({ service_status: service({ email_mode: 'link' }) });

// Sign-in service answers (shared-blocks' authAnswers) for one page.
const banned = () => ({ status: 400, body: { code: 400, error_code: 'user_banned', msg: 'User is banned' } });
const cantSave = () => ({ status: 500, body: { code: 500, error_code: 'unexpected_failure', msg: 'Database error saving new user' } });

// The person sheet of a request on the Requests page.
const openRequest = (rid) => (page) => press(page, `person-row-${rid}`);

export default [
  // ---------- Welcome ----------
  { name: 'start-welcome', ...welcome },

  // ---------- Sign in ----------
  { name: 'start-sign-in', ...signInPage },
  // Nothing typed: the email is asked for; then an email and no password.
  { name: 'start-sign-in-empty', ...signInPage, act: (page) => submitFrom(page, PASSWORD, 'password field') },
  {
    name: 'start-sign-in-no-password',
    ...signInPage,
    act: async (page) => {
      await typeInto(page, EMAIL, thandi, 'email field');
      await submitFrom(page, PASSWORD, 'password field');
    },
  },
  // A wrong password: the refusal shows at the password.
  { name: 'start-sign-in-wrong', ...signInPage, act: (page) => signIn(page, thandi, 'not my password'), expectConsole: [/status of 400/] },
  // An email not confirmed yet, with email codes on (the base's mode): "Send a code"; then the code page.
  { name: 'start-sign-in-unconfirmed', ...signInPage, act: (page) => signIn(page, startPeople.zinhle), expectConsole: [/status of 400/] },
  {
    name: 'start-sign-in-code',
    ...signInPage,
    act: async (page) => {
      await signIn(page, startPeople.zinhle);
      await holdClock(page);
      await press(page, 'resend-link');
      await expectShown(page, 'email-code');
    },
    expectConsole: [/status of 400/],
  },
  // The same with confirmation links: "Send it again", then the new link's notice.
  { name: 'start-sign-in-unconfirmed-link', ...signInPage, hooks: byLink, act: (page) => signIn(page, startPeople.zinhle), expectConsole: [/status of 400/] },
  {
    name: 'start-sign-in-link-sent',
    ...signInPage,
    hooks: byLink,
    act: async (page) => {
      await signIn(page, startPeople.zinhle);
      await press(page, 'resend-link');
      await expectShown(page, 'sign-in-link-sent', `We sent a new link to ${startPeople.zinhle}. Open it to confirm your account, then sign in.`);
    },
    expectConsole: [/status of 400/],
  },
  // A suspended account: the hold screen, from the sign-in service's answer compared by key.
  {
    name: 'start-sign-in-suspended',
    ...signInPage,
    act: async (page) => {
      await authAnswers(page, 'token', 'POST', banned);
      await signIn(page, people.ruan);
    },
    expectConsole: [/status of 400/],
  },

  // ---------- Sign up ----------
  // The form after the Terms.
  { name: 'start-sign-up-form', ...signUpPage, act: tickTerms },
  // Nothing typed: the name is asked for; then a short password.
  { name: 'start-sign-up-empty', ...signUpPage, act: (page) => signUp(page, { name: null, email: null, password: null }) },
  { name: 'start-sign-up-short', ...signUpPage, act: (page) => signUp(page, { password: 'short' }) },
  // An address with a Voltrix account already.
  { name: 'start-sign-up-existing', ...signUpPage, act: (page) => signUp(page, { email: thandi }) },
  // The database refused to make the account: the sentence compared by key, with how to reach Voltrix.
  {
    name: 'start-sign-up-refused',
    ...signUpPage,
    act: async (page) => {
      await authAnswers(page, 'signup', 'POST', cantSave);
      await signUp(page);
    },
    expectConsole: [/status of 500/],
  },
  // A confirmation link (email mode 'link'), and the code page (the base's mode 'code').
  { name: 'start-sign-up-check-email', ...signUpPage, hooks: byLink, act: (page) => signUp(page) },
  {
    name: 'start-sign-up-code',
    ...signUpPage,
    act: async (page) => {
      await tickTerms(page);
      await holdClock(page);
      await typeInto(page, 'input[autocomplete="name"]', 'Nomsa Dube', 'name field');
      await typeInto(page, EMAIL, 'nomsa.dube@example.com', 'email field');
      await typeInto(page, PASSWORD, 'long enough', 'password field');
      await submitFrom(page, PASSWORD, 'password field');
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
  { name: 'start-forgot', ...forgot },
  { name: 'start-forgot-empty', ...forgot, act: (page) => submitFrom(page, EMAIL, 'email field') },
  { name: 'start-forgot-link', ...forgot, hooks: byLink },
  {
    name: 'start-forgot-link-sent',
    ...forgot,
    hooks: byLink,
    act: async (page) => {
      await typeInto(page, EMAIL, thandi, 'email field');
      await submitFrom(page, EMAIL, 'email field');
    },
  },
  {
    name: 'start-forgot-code',
    ...forgot,
    act: async (page) => {
      await holdClock(page);
      await typeInto(page, EMAIL, thandi, 'email field');
      await submitFrom(page, EMAIL, 'email field');
      await expectShown(page, 'email-code');
    },
  },

  // ---------- A new password (the reset link) ----------
  { name: 'start-new-password', route: 'new-password.tsx', path: `/?token_hash=e2e:${ids.thandi}&type=recovery`, as: null, fixtures },
  {
    name: 'start-new-password-short',
    route: 'new-password.tsx',
    path: `/?token_hash=e2e:${ids.thandi}&type=recovery`,
    as: null,
    fixtures,
    act: async (page) => {
      await typeInto(page, PASSWORD, 'short', 'password field');
      await submitFrom(page, PASSWORD, 'password field');
    },
  },

  // ---------- Set up ----------
  // A trainer with a trial running (Nomsa): one step; one with no plan (Sizwe): step 1 of 2, and the name asked for.
  { name: 'start-setup', route: '(setup)/index.tsx', path: '/', as: people.nomsa, fixtures },
  { name: 'start-setup-two-steps', route: '(setup)/index.tsx', path: '/', as: startPeople.sizwe, fixtures },
  {
    name: 'start-setup-empty',
    route: '(setup)/index.tsx',
    path: '/',
    as: startPeople.sizwe,
    fixtures,
    act: (page) => submitFrom(page, 'input[autocomplete="organization"]', 'business name field'),
  },

  // ---------- The plan ----------
  // Before the free trial (step 2 of 2), after it, and when more free days are refused.
  { name: 'start-paywall-start', route: '(paywall)/index.tsx', path: '/', as: startPeople.bongani, fixtures, hooks: textAnswers },
  { name: 'start-paywall-ended', route: '(paywall)/index.tsx', path: '/', as: people.david, fixtures },
  {
    name: 'start-paywall-refused',
    route: '(paywall)/index.tsx',
    path: '/',
    as: people.david,
    fixtures,
    hooks: combine(refusedCall('start_my_trial', 'planEndedSubscribeAgain'), textAnswers),
    act: async (page) => {
      await press(page, 'start-trial');
      await expectShown(page, 'start-trial-error', 'Your plan has ended. Subscribe again to carry on.');
    },
  },
  // From Settings while the trial runs: 11 days left (Lindiwe), the last day (Palesa), one day left (Musa).
  { name: 'start-subscribe', route: '(app)/subscribe.tsx', path: '/subscribe', as: people.lindiwe, fixtures },
  { name: 'start-subscribe-last-day', route: '(app)/subscribe.tsx', path: '/subscribe', as: startPeople.palesa, fixtures },
  { name: 'start-subscribe-one-day', route: '(app)/subscribe.tsx', path: '/subscribe', as: startPeople.musa, fixtures },

  // ---------- Other start-up screens ----------
  { name: 'start-wrong-app', route: 'wrong-app.tsx', path: '/', as: people.sipho, fixtures },
  { name: 'start-connecting', route: 'connecting.tsx', path: '/', as: thandi, fixtures, hooks: profileUnreachable, storage: termsKnown(ids.thandi) },
  {
    name: 'start-connecting-tried',
    route: 'connecting.tsx',
    path: '/',
    as: thandi,
    fixtures,
    hooks: profileUnreachable,
    storage: termsKnown(ids.thandi),
    act: async (page) => {
      await press(page, 'connecting-try-again');
      await expectShown(page, 'connecting-tried', 'Still no connection. Check your Wi-Fi or mobile data, then try again.');
    },
  },

  // A database older than this build (the Terms accepted on this phone while it had no Terms columns).
  {
    name: 'start-update-pending',
    route: 'update-pending.tsx',
    path: '/',
    as: thandi,
    fixtures,
    hooks: olderDatabase,
    storage: termsPending(ids.thandi, { olderDb: true }),
  },
  {
    name: 'start-update-pending-tried',
    route: 'update-pending.tsx',
    path: '/',
    as: thandi,
    fixtures,
    hooks: olderDatabase,
    storage: termsPending(ids.thandi, { olderDb: true }),
    act: async (page) => {
      await press(page, 'update-try-again');
      await expectShown(page, 'update-tried', 'Not quite yet. Try again in a few minutes.');
    },
  },

  // ---------- Clients ----------
  { name: 'start-clients', ...clientsTab },
  { name: 'start-clients-search', ...clientsTab, act: (page) => search(page, 'sip') },
  { name: 'start-clients-search-none', ...clientsTab, act: (page) => search(page, 'zz') },
  // A search finds an archived client too.
  { name: 'start-clients-search-archived', ...clientsTab, act: (page) => search(page, 'karen') },
  { name: 'start-clients-archived', ...clientsTab, act: (page) => press(page, 'clients-archived') },
  {
    name: 'start-clients-restored',
    ...clientsTab,
    act: async (page) => {
      await press(page, 'clients-archived');
      await justBeforeRecording(page);
      await press(page, `restore-${ids.linkKaren}`);
      await toastShown(page);
    },
  },
  // No clients at all (Lindiwe), only an archived one (Grace), and a list that couldn't load.
  { name: 'start-clients-empty', ...clientsTab, as: people.lindiwe },
  { name: 'start-clients-only-archived', ...clientsTab, as: startPeople.grace },
  { name: 'start-clients-failed', ...clientsTab, hooks: combine(failedGet('clients'), appStatuses) },

  // ---------- Adding and editing a client ----------
  { name: 'start-client-new', ...newClient },
  // No first name and an email that can't be one.
  {
    name: 'start-client-new-errors',
    ...newClient,
    act: async (page) => {
      await typeInto(page, EMAIL, 'pieter@example', 'email field');
      await submitClient(page);
    },
  },
  // A phone number WhatsApp can't open, once the field is left.
  {
    name: 'start-client-new-phone',
    ...newClient,
    act: async (page) => {
      await typeInto(page, CLIENT_PHONE, '12345', 'phone field');
      await page.locator(EMAIL).first().click();
      await expectShown(page, 'client-phone-hint');
    },
  },
  // The email of a client already on the list, and of an archived one: each asks first.
  {
    name: 'start-client-new-same',
    ...newClient,
    act: async (page, st) => {
      await typeInto(page, FIRST_NAME, 'Sipho', 'first name field');
      await typeInto(page, EMAIL, people.sipho, 'email field');
      await submitClient(page);
      await dialogShown(page, st, 'for a client with this email');
    },
  },
  {
    name: 'start-client-new-archived',
    ...newClient,
    act: async (page, st) => {
      await typeInto(page, FIRST_NAME, 'Karen', 'first name field');
      await typeInto(page, EMAIL, 'karen@example.com', 'email field');
      await submitClient(page);
      await dialogShown(page, st, 'for an archived client with this email');
    },
  },
  // Turned away (42501): the trainer still has access, then not (the plan's sentence).
  {
    name: 'start-client-new-refused',
    ...newClient,
    hooks: addRefused(true),
    act: async (page) => {
      await typeInto(page, FIRST_NAME, 'Thabo', 'first name field');
      await submitClient(page);
      await expectShown(page, 'client-form-error', 'That couldn’t be saved. Go back and try again.');
    },
  },
  {
    name: 'start-client-new-no-plan',
    ...newClient,
    hooks: addRefused(false),
    act: async (page) => {
      await typeInto(page, FIRST_NAME, 'Thabo', 'first name field');
      await submitClient(page);
      await expectShown(page, 'client-form-error', 'Your Voltrix Coach plan isn’t active. Keep going free to add clients, workouts and sessions again.');
    },
  },
  // Editing Pieter (not on Voltrix yet): a new email sends a new invite.
  {
    name: 'start-client-edit',
    ...clientPage(ids.linkPieter),
    act: async (page) => {
      await press(page, 'client-edit');
      await typeInto(page, `[role="dialog"] ${EMAIL}`, 'pieter.botha@example.com', 'email field');
    },
  },

  // ---------- The WhatsApp invite ----------
  // Right after adding Pieter (an email, not on Voltrix yet, a number): the whole message.
  { name: 'start-invite-added', ...clientPage(ids.linkPieter, '?invite=1') },
  // Ayanda: no number (typed, or WhatsApp asks), no email; then a number that can't be one.
  { name: 'start-invite-no-phone', ...clientPage(s.ayanda, '?invite=1') },
  {
    name: 'start-invite-bad-number',
    ...clientPage(s.ayanda, '?invite=1'),
    act: (page) => typeInto(page, '[data-testid="invite-number"]', '12345', 'number field'),
  },
  // The message's language (design-worldwide 9.2): the list of languages in place of the message, then the message
  // written from another language's peek messages: en-XA (the harness build's languages are English and the two
  // pseudo-languages), and ar-XB, a right-to-left message whatever the app language.
  {
    name: 'start-invite-language',
    ...clientPage(ids.linkPieter, '?invite=1'),
    act: async (page) => {
      await press(page, 'invite-language');
      await expectShown(page, 'invite-languages');
    },
  },
  {
    name: 'start-invite-language-accented',
    ...clientPage(ids.linkPieter, '?invite=1'),
    act: async (page) => {
      await press(page, 'invite-language');
      await press(page, 'language-en-XA');
      await expectShown(page, 'invite-message');
    },
  },
  {
    name: 'start-invite-language-rtl',
    ...clientPage(ids.linkPieter, '?invite=1'),
    act: async (page) => {
      await press(page, 'invite-language');
      await press(page, 'language-ar-XB');
      await expectShown(page, 'invite-message');
    },
  },
  // Precious declined: invited again, or shown on her Voltrix Home.
  { name: 'start-invite-declined', ...clientPage(s.precious, '?invite=1') },
  {
    name: 'start-invite-home',
    ...clientPage(s.precious, '?invite=1'),
    act: async (page) => {
      await justBeforeRecording(page);
      await press(page, 'invite-home');
      await toastShown(page);
    },
  },
  // Kagiso has Voltrix with this email: he only needs to open it.
  { name: 'start-invite-invited', ...clientPage(s.kagisoInvited, '?invite=1') },
  // The code couldn't be got; and the client turned out to be connected already (the sheet closes).
  { name: 'start-invite-failed', ...clientPage(ids.linkPieter, '?invite=1'), hooks: combine(failedCall('invite_code'), pageHooks) },
  { name: 'start-invite-connected', ...clientPage(ids.linkPieter, '?invite=1'), hooks: combine(refusedCall('invite_code', 'clientAlreadyConnected'), pageHooks) },

  // ---------- Someone asking to train ----------
  { name: 'start-person', ...requests, act: openRequest(s.askKagiso) },
  // An account with no name.
  { name: 'start-person-no-name', ...requests, act: openRequest(s.askFemi) },
  {
    name: 'start-person-decline',
    ...requests,
    act: async (page) => {
      await openRequest(s.askKagiso)(page);
      await press(page, 'person-decline');
      await press(page, 'person-block');
    },
  },
  {
    name: 'start-person-no-name-decline',
    ...requests,
    act: async (page) => {
      await openRequest(s.askFemi)(page);
      await press(page, 'person-decline');
    },
  },
  // Accepted: the toast, over the new client's page.
  {
    name: 'start-person-accepted',
    ...requests,
    act: async (page) => {
      await openRequest(s.askKagiso)(page);
      await justBeforeRecording(page);
      await press(page, 'person-accept');
      await toastShown(page);
    },
  },
  // The request was withdrawn meanwhile: the refusal, compared by key, turns the buttons off.
  {
    name: 'start-person-withdrawn',
    ...requests,
    hooks: combine(refusedCall('answer_request', 'requestWithdrawn'), textAnswers),
    act: async (page) => {
      await openRequest(s.askKagiso)(page);
      await press(page, 'person-accept');
      await expectShown(page, 'person-error');
    },
  },
];
