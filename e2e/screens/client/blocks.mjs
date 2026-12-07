// The shared building blocks, account pieces, hold screens and the not-found page of Voltrix (PLAN X1;
// design-worldwide 5.4, 6.4, 7.5, 7.9): every hold kind and its variants, the page someone who is not the owner meets
// at /owner, the email code page and its errors, the change-email sheet, sign-out everywhere else, the verified sheet,
// leaving a form with changes, and the notices of a link from Voltrix's emails. The same states as
// e2e/screens/coach/blocks.mjs, with the client app's people; their data and steps are e2e/fixtures/shared-blocks.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  askForCode,
  ban,
  click,
  dialogShown,
  ended,
  fill,
  goBack,
  heldOnPhone,
  holdClock,
  maintenance,
  noContact,
  openChangeEmail,
  sendChangeEmail,
  sheetShown,
  update,
  waitFor,
  wrongCode,
} from '../../fixtures/shared-blocks.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';

const sipho = people.sipho;
const fixtures = ['shared-blocks'];
const hold = { route: 'hold.tsx', path: '/', fixtures };
const account = { route: '(app)/settings/account.tsx', path: '/settings/account', as: sipho, fixtures };
const signedOut = { as: null, storage: languageSaved('en'), fixtures };

export default [
  // Holds (components/hold-screen.tsx). Ayesha's suspension (base fixtures): until a date, with a reason code and the
  // owner's own words.
  { name: 'blocks-hold-suspended', ...hold, as: people.ayesha },
  // Suspended for good, a reason code and no words of the owner's, on a phone whose login Voltrix ended.
  { name: 'blocks-hold-permanent', ...hold, as: null, storage: heldOnPhone('suspended', ban({ code: 'scam' })) },
  // The owner's words and no reason code this version knows (none here), until a date, and no appeal address.
  {
    name: 'blocks-hold-note',
    ...hold,
    as: null,
    storage: heldOnPhone('suspended', ban({ reason: "Messages asking trainers for money outside Voltrix.", until: '2026-11-30T10:00:00.000Z' }), null),
    hooks: noContact,
  },
  { name: 'blocks-hold-device', ...hold, as: null, storage: heldOnPhone('device_blocked') },
  { name: 'blocks-hold-email', ...hold, as: null, storage: heldOnPhone('email_blocked', null, null), hooks: noContact },
  { name: 'blocks-hold-signed-out', ...hold, as: sipho, hooks: ended('signed_out') },
  // Maintenance, back by a time today (12:00 UTC is 14:00 in Johannesburg), signed in.
  { name: 'blocks-hold-maintenance', ...hold, as: sipho, hooks: maintenance({ backBy: '2026-11-16T12:00:00.000Z' }) },
  // Maintenance with the owner's message, back by tomorrow, on a signed-out phone (its quiet Sign in link).
  {
    name: 'blocks-hold-maintenance-message',
    ...hold,
    ...signedOut,
    hooks: maintenance({ backBy: '2026-11-17T06:00:00.000Z', message: "We're moving Voltrix to faster servers." }),
  },
  { name: 'blocks-hold-update', ...hold, as: sipho, hooks: update() },
  { name: 'blocks-hold-update-link', ...hold, as: sipho, hooks: update({ url: 'https://getvoltrix.app/app' }) },

  // The Owner centre for someone who is not the owner (app/(app)/owner/_layout.tsx, which draws not-available.tsx). No
  // `route`: run.mjs coverage leaves the owner centre's folder out (lib/coverage.mjs), so a state naming a file in it
  // would count as a state for a route that is not there.
  { name: 'blocks-not-available', path: '/owner', as: sipho, fixtures },
  { name: 'blocks-not-found', route: '+not-found.tsx', path: '/no-such-page', as: sipho, fixtures },

  // The email code (components/email-code.tsx): Forgot password with codes on, the code page with its countdown, a
  // code too short, and a wrong one.
  { name: 'blocks-email-code', route: '(auth)/forgot-password.tsx', path: '/forgot-password', ...signedOut, act: (page) => askForCode(page, sipho) },
  {
    name: 'blocks-email-code-short',
    route: '(auth)/forgot-password.tsx',
    path: '/forgot-password',
    ...signedOut,
    act: async (page) => {
      await askForCode(page, sipho);
      await fill(page, 'email-code', '1234');
      await click(page, 'email-code-confirm');
      await waitFor(page, 'email-code-error');
    },
  },
  {
    name: 'blocks-email-code-wrong',
    route: '(auth)/forgot-password.tsx',
    path: '/forgot-password',
    ...signedOut,
    act: async (page) => {
      await askForCode(page, sipho);
      await wrongCode(page);
    },
    // The sign-in service refuses the code (403), as Supabase does.
    expectConsole: [/status of 403/],
  },

  // Settings, Account and password (components/change-email.tsx, sign-out-others.tsx).
  { name: 'blocks-change-email', ...account, act: openChangeEmail },
  {
    name: 'blocks-change-email-empty',
    ...account,
    act: async (page) => {
      await openChangeEmail(page);
      await click(page, 'change-email-send');
    },
  },
  { name: 'blocks-change-email-invalid', ...account, act: (page) => sendChangeEmail(page, 'sipho@example') },
  { name: 'blocks-change-email-same', ...account, act: (page) => sendChangeEmail(page, 'Sipho@Example.com') },
  {
    name: 'blocks-change-email-code',
    ...account,
    act: async (page) => {
      await openChangeEmail(page);
      await holdClock(page);
      await fill(page, 'change-email-field', 'sipho.new@example.com');
      await click(page, 'change-email-send');
      await waitFor(page, 'change-email-code');
    },
  },
  {
    name: 'blocks-sign-out-others',
    ...account,
    act: async (page, s) => {
      await click(page, 'sign-out-others');
      await dialogShown(page, s, 'asking to sign out everywhere else');
    },
  },

  // A trainer's profile for someone looking for one (components/verified-badge.tsx): the footnote, and the sheet the
  // Verified badge opens.
  {
    name: 'blocks-verified',
    route: '(app)/trainers/[id].tsx',
    path: `/trainers/${ids.thandi}`,
    as: people.kagiso,
    fixtures,
    act: async (page) => {
      await click(page, 'verified-badge');
      await sheetShown(page);
    },
  },

  // Leaving the health form with a change not saved (lib/leave-guard.ts): the header's back asks first.
  {
    name: 'blocks-leave-guard',
    route: '(app)/health.tsx',
    path: '/health',
    as: sipho,
    fixtures,
    act: async (page, s) => {
      await fill(page, 'health-emergency-name', 'Nomvula Ndlovu');
      await goBack(page);
      await dialogShown(page, s, 'asking to leave without saving');
    },
  },

  // Links from Voltrix's emails (lib/auth-links.ts): one that expired, one that didn't work, and one for another
  // account while Sipho is signed in.
  {
    name: 'blocks-link-expired',
    route: '(auth)/index.tsx',
    path: '/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    ...signedOut,
    act: (page, s) => dialogShown(page, s, 'saying the link expired'),
  },
  {
    name: 'blocks-link-failed',
    route: '(auth)/index.tsx',
    path: '/?token_hash=e2e:nobody@example.com&type=signup',
    ...signedOut,
    // The sign-in service refuses the link (403), as Supabase does.
    expectConsole: [/status of 403/],
    act: (page, s) => dialogShown(page, s, "saying the link didn't work"),
  },
  {
    name: 'blocks-link-switch',
    route: '(app)/(tabs)/index.tsx',
    path: `/?token_hash=e2e:${ids.kagiso}&type=magiclink`,
    as: sipho,
    fixtures,
    act: (page, s) => dialogShown(page, s, 'asking to switch account'),
  },
];
