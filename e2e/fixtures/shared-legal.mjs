// The legal screens of both apps (PLAN X2, DESIGN 8): what their states need beyond the base fixture, and the phone
// records they start from. The screens themselves are e2e/screens/<app>/legal.mjs.
//
// - `tables`: the fixtures' Terms version (base/functions.mjs TERMS) published in private.terms_versions, as the
//   owner publishes a version when the builds that carry it ship (20261011130000_terms.sql section 3). The fake does
//   not read it; the contract replay seeds it, so the database records an acceptance of that version.
// - `contract`: accept_terms() as the apps call it since X2, with the app language and how the short legal texts were
//   shown (TermsPayload locale and shown, DESIGN 8.3), compared with the database's record_terms(), which stores
//   both since 20261203100000_release_c_language.sql.
import { unreachable } from '../lib/hooks.mjs';
import { ids, people } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { languageSaved } from './shared-language.mjs';

export const name = 'shared-legal';

export const tables = {
  'private.terms_versions': [{ version: TERMS, published_at: '2026-10-01T08:00:00.000Z' }],
};

export const contract = {
  accept_terms: [
    {
      as: 'zanele',
      with: 'shared-legal',
      args: (f) => ({
        p_terms: {
          version: TERMS,
          app: 'coach',
          platform: 'web',
          accepted_at: f.dbNow,
          checks: { age: true, terms: true, health: true },
          locale: 'en',
          shown: 'english',
        },
      }),
    },
    {
      as: 'thabo',
      with: 'shared-legal',
      args: (f) => ({
        p_terms: {
          version: TERMS,
          app: 'client',
          platform: 'ios',
          accepted_at: f.dbNow,
          checks: { age: true, terms: true, health: true },
          locale: 'ar-XB',
          shown: 'english',
        },
      }),
    },
  ],
};

// What a phone keeps (lib/terms.tsx), for states that start from an acceptance made on it.
// - `waiting(userId, { version, at, early })`: an acceptance not yet recorded by the server (PENDING_KEY). `early`:
//   the server answered that it has not published that version yet.
// - `currentKept(version)`: the server's version as the phone last heard it (CURRENT_KEY).
export function waiting(userId, { app = 'coach', version = TERMS, at = '2026-11-14T07:00:00.000Z', early = false } = {}) {
  const record = { userId, version, acceptedAt: at, since: at, app, platform: 'web', checks: { age: true, terms: true, health: true } };
  return { 'voltrix.termsPending': JSON.stringify([early ? { ...record, early: true } : record]) };
}

export function currentKept(version) {
  return { 'voltrix.termsCurrent': JSON.stringify(version) };
}

// A Terms version newer than every build: the server's, in the states that ask for the update.
export const NEWER = '2027-01-15';

// A version published after the fixtures' one, accepted on the phone ahead of it (Settings › Help's note).
const LATER = '2026-12-01';

const FAILED = [/Failed to load resource: net::ERR_FAILED/];
// accept_terms never reaches the server (no signal): what was accepted on the phone stays there.
const noAccept = { ...unreachable((method, path) => method === 'POST' && path === '/rest/v1/rpc/accept_terms'), expectConsole: FAILED };
// current_terms_version never reaches the server: the version the phone last heard stands.
const noCurrent = { ...unreachable((method, path) => method === 'POST' && path === '/rest/v1/rpc/current_terms_version'), expectConsole: FAILED };

const click = (page, id) => page.locator(`[data-testid="${id}"]`).first().click();

// Ticks every box of the acceptance screen: the health box opens the Health and Safety Notice, and closing it ticks
// the box.
async function tickAll(page) {
  await click(page, 'terms-check-age');
  await click(page, 'terms-check-terms');
  await click(page, 'terms-check-health');
  await click(page, 'legal-reader-close');
}

// The legal screens of one app (DESIGN 8): the acceptance screen (signed in with an older version, at sign-up, ticked,
// late, stuck), the reader over it for each document, the update screen, the documents in Settings, the Community
// Rules before a first post, and what Settings › Help says was accepted. `older` is the person whose account opens the
// acceptance screen (base.mjs: an older version accepted), `me` the app's main person, and `other` someone with the
// other app's kind of account and an older version.
export function legalStates(app) {
  const coach = app === 'coach';
  const me = coach ? people.thandi : people.sipho;
  const myId = coach ? ids.thandi : ids.sipho;
  const older = coach ? people.zanele : people.thabo;
  const olderId = coach ? ids.zanele : ids.thabo;
  const other = coach ? people.thabo : people.zanele;
  const gate = { route: 'terms.tsx', path: '/', as: older };
  const reader = (doc) => ({ ...gate, act: (page) => click(page, `terms-doc-${doc}`) });
  return [
    // The acceptance screen for someone who accepted the version before: What's changed at the top, nothing ticked.
    { name: 'legal-gate', ...gate },
    // Two of three ticked; the health box still opens the Notice first.
    {
      name: 'legal-gate-ticked',
      ...gate,
      act: async (page) => {
        await click(page, 'terms-check-age');
        await click(page, 'terms-check-terms');
      },
    },
    // Every box ticked, through the Notice: Agree and continue can be tapped.
    { name: 'legal-gate-all', ...gate, act: tickAll },
    // Accepted on this phone two days ago and never sent: the screen says why it is back.
    { name: 'legal-gate-overdue', ...gate, hooks: noAccept, storage: waiting(olderId, { app }) },
    // ... and tapping Agree and continue still can't send it.
    {
      name: 'legal-gate-stuck',
      ...gate,
      hooks: noAccept,
      storage: waiting(olderId, { app }),
      act: async (page) => {
        await tickAll(page);
        await click(page, 'terms-accept');
      },
    },
    // Signed in to the other app's kind of account: deleting it is done in the other app.
    { name: 'legal-gate-other-app', ...gate, as: other },
    // At sign-up: no account yet, so no account section.
    { name: 'legal-signup', route: '(auth)/sign-up.tsx', path: '/sign-up', as: null, storage: languageSaved('en') },
    // The sign-up form after its Terms screen: the line that says which version was accepted.
    {
      name: 'legal-signup-accepted',
      route: '(auth)/sign-up.tsx',
      path: '/sign-up',
      as: null,
      storage: languageSaved('en'),
      act: async (page) => {
        await tickAll(page);
        await click(page, 'terms-accept');
      },
    },
    // ... and its link, which opens the Terms again.
    {
      name: 'legal-signup-read-again',
      route: '(auth)/sign-up.tsx',
      path: '/sign-up',
      as: null,
      storage: languageSaved('en'),
      act: async (page) => {
        await tickAll(page);
        await click(page, 'terms-accept');
        await click(page, 'terms-read-again');
      },
    },
    // Each document in the reader, over the acceptance screen.
    { name: 'legal-reader-terms', ...reader('terms') },
    { name: 'legal-reader-health', ...reader('health') },
    { name: 'legal-reader-community', ...reader('community') },
    { name: 'legal-reader-privacy', ...reader('privacy') },
    // A document opened from the Privacy Policy's list, in the same reader: a way back to the Policy.
    {
      name: 'legal-reader-moved',
      ...gate,
      act: async (page) => {
        await click(page, 'terms-doc-privacy');
        await click(page, 'privacy-doc-health');
      },
    },
    // The server's version is newer than this build's: the update screen.
    { name: 'legal-update', route: 'terms.tsx', path: '/', as: me, hooks: noCurrent, storage: currentKept(NEWER) },
    // The documents in Settings, and the Community Rules page.
    { name: 'legal-settings-terms', route: '(app)/settings/legal/[doc].tsx', path: '/settings/legal/terms', as: me },
    { name: 'legal-settings-health', route: '(app)/settings/legal/[doc].tsx', path: '/settings/legal/health', as: me },
    { name: 'legal-settings-privacy', route: '(app)/settings/privacy-policy.tsx', path: '/settings/privacy-policy', as: me },
    { name: 'legal-rules', route: '(app)/rules.tsx', path: '/rules', as: me },
    // The Community Rules' short version before a first story, and the full Rules from it.
    { name: 'legal-post-rules', route: '(app)/posts/new.tsx', path: '/posts/new?kind=story', as: me },
    { name: 'legal-post-rules-full', route: '(app)/posts/new.tsx', path: '/posts/new?kind=story', as: me, act: (page) => click(page, 'rules-full') },
    // Settings › Help: the version accepted and when; then a later version accepted on this phone, waiting for the
    // server to publish it, and waiting for a connection.
    { name: 'legal-help', route: '(app)/settings/help.tsx', path: '/settings/help', as: me },
    {
      name: 'legal-help-early',
      route: '(app)/settings/help.tsx',
      path: '/settings/help',
      as: me,
      hooks: noAccept,
      storage: waiting(myId, { app, version: LATER, at: '2026-11-15T18:00:00.000Z', early: true }),
    },
    {
      name: 'legal-help-offline',
      route: '(app)/settings/help.tsx',
      path: '/settings/help',
      as: me,
      hooks: noAccept,
      storage: waiting(myId, { app, version: LATER, at: '2026-11-15T18:00:00.000Z' }),
    },
  ];
}
