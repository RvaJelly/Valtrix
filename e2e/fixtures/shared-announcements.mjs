// Announcements in more than one language (PLAN O1; design-worldwide 7.6, decision 20), for both apps (TRAINS Train 2
// decisions: one shared fixture, imported by e2e/screens/<app>/announcements.mjs). Ids start with `a22c`
// (fixtures/ids.mjs).
//
// - People whose account has a language (profiles.locale, 20261203100000_release_c_language.sql): a trainer and a
//   client in isiZulu, a trainer and a client in Arabic. Neither language has an app bundle in the test builds, so
//   each app ignores the account's language and shows in English (design-worldwide 2.5: an unknown or hidden locale
//   from the account is ignored), and only the announcement comes in the account's language.
// - The Voltrix owner in each app (profiles.is_admin), for the Owner centre's Announcements page and its form.
// - Announcements of every state the Owner centre shows (live, scheduled, ended), with translations in isiZulu,
//   Arabic and Brazilian Portuguese on some of them, and none on others.
// - owner_save_announcement_translations() as supabase/migrations/20261203130000_release_c_announcements.sql defines
//   it, and owner_announcements() as 20261015090000_owner_centre.sql:3236-3256 does (no fixture had it).
//   current_announcements() and current_announcements_v2() are the base fixture's (base/functions.mjs), so every
//   screen state has both; this fixture's contract replays v2 for its people in isiZulu and Arabic.
//
// The steps never throw: an element that does not show is reported on the page's console, so the sweep's console
// check fails that state with the reason, and the same states open on a build from before the change (english --base).
import { Refusal } from '../fake/server.mjs';
import { TERMS, ts } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'shared-announcements';
const id = (n) => fixtureId('a22c', n);

export const ids = {
  nandi: id(0x01), // a trainer whose account is in isiZulu
  karim: id(0x02), // a trainer whose account is in Arabic
  zodwa: id(0x03), // a client whose account is in isiZulu
  amira: id(0x04), // a client whose account is in Arabic
  owner: id(0x05), // the Voltrix owner, in Voltrix Coach
  ownerClient: id(0x06), // the Voltrix owner's account in Voltrix
  maintenance: id(0x101), // live, Voltrix Coach, in isiZulu, Arabic and Brazilian Portuguese
  groups: id(0x102), // live, Voltrix Coach, English only
  clientMaintenance: id(0x103), // live, Voltrix, in isiZulu and Arabic
  barcode: id(0x104), // live, Voltrix, English only
  update: id(0x105), // scheduled, both apps, in isiZulu
  ended: id(0x106), // ended, both apps
  stopped: id(0x107), // stopped, both apps
};

export const people = {
  nandi: 'nandi@example.com',
  karim: 'karim@example.com',
  zodwa: 'zodwa@example.com',
  amira: 'amira@example.com',
  owner: 'owner@example.com',
  ownerClient: 'owner.client@example.com',
};

const user = (key, meta) => ({
  id: ids[key],
  email: people[key],
  raw_user_meta_data: meta,
  created_at: '2026-10-20T08:00:00.000Z',
});

const chosen = '2026-11-01T08:00:00.000Z';

const trainer = (key, fields) => ({
  id: ids[key],
  role: 'trainer',
  created_at: '2026-10-20T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  trial_ends_at: '2026-11-03T08:00:00.000Z',
  subscription_status: 'active',
  subscription_expires_at: '2026-12-20T08:00:00.000Z',
  preferences: {},
  country: 'ZA',
  currency: 'ZAR',
  session_price_cents: 45000,
  time_zone: 'Africa/Johannesburg',
  terms_version: TERMS,
  terms_accepted_at: '2026-10-20T08:00:00.000Z',
  ...fields,
});

const client = (key, fields) => ({
  id: ids[key],
  role: 'client',
  created_at: '2026-10-22T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  terms_version: TERMS,
  terms_accepted_at: '2026-10-22T08:00:00.000Z',
  ...fields,
});

// The owner's own words. The English is what everyone sees unless their account's language has a translation.
const MAINTENANCE = {
  title: 'Maintenance on Sunday night',
  body: 'Voltrix will be unavailable for about an hour from 23:00 on Sunday while we move to a faster database.',
  translations: {
    zu: {
      title: 'Ukulungiswa okuhleliwe ngeSonto ebusuku',
      body: 'I-Voltrix ngeke itholakale cishe ihora elilodwa kusukela ngo-23:00 ngeSonto, sisathuthela kusizindalwazi esishesha kakhulu.',
    },
    ar: {
      title: 'صيانة مجدولة ليلة الأحد',
      body: 'لن يكون Voltrix متاحًا لمدة ساعة تقريبًا ابتداءً من الساعة 23:00 يوم الأحد، بينما ننتقل إلى قاعدة بيانات أسرع.',
    },
    'pt-BR': {
      title: 'Manutenção planejada no domingo à noite',
      body: 'O Voltrix ficará indisponível por cerca de uma hora a partir das 23:00 de domingo, enquanto mudamos para um banco de dados mais rápido.',
    },
  },
};

export const tables = {
  'auth.users': [
    user('nandi', { full_name: 'Nandi Zungu', role: 'trainer' }),
    user('karim', { full_name: 'كريم حداد', role: 'trainer' }),
    user('zodwa', { full_name: 'Zodwa Mthembu', role: 'client' }),
    user('amira', { full_name: 'أميرة سالم', role: 'client' }),
    user('owner', { full_name: 'Naledi Mokoena', role: 'trainer' }),
    user('ownerClient', { full_name: 'Naledi Mokoena', role: 'client' }),
  ],
  profiles: [
    trainer('nandi', { full_name: 'Nandi Zungu', business_name: 'Nandi Moves', locale: 'zu', locale_chosen_at: chosen }),
    trainer('karim', { full_name: 'كريم حداد', business_name: 'Karim Fit', locale: 'ar', locale_chosen_at: chosen }),
    client('zodwa', { full_name: 'Zodwa Mthembu', locale: 'zu', locale_chosen_at: chosen }),
    client('amira', { full_name: 'أميرة سالم', locale: 'ar', locale_chosen_at: chosen }),
    trainer('owner', { full_name: 'Naledi Mokoena', business_name: 'Voltrix', is_admin: true }),
    client('ownerClient', { full_name: 'Naledi Mokoena', is_admin: true }),
  ],
  'private.announcements': [
    {
      id: ids.maintenance,
      audience: 'coach',
      title: MAINTENANCE.title,
      body: MAINTENANCE.body,
      translations: MAINTENANCE.translations,
      starts_at: '2026-11-12T08:00:00.000Z',
      ends_at: '2026-11-23T08:00:00.000Z',
      created_at: '2026-11-12T08:00:00.000Z',
      updated_at: '2026-11-12T08:00:00.000Z',
    },
    {
      id: ids.groups,
      audience: 'coach',
      title: 'New: group sessions',
      body: 'Book up to 12 clients into one session and see who is coming at a glance.',
      translations: {},
      starts_at: '2026-11-10T08:00:00.000Z',
      ends_at: '2026-12-01T08:00:00.000Z',
      created_at: '2026-11-10T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z',
    },
    {
      id: ids.clientMaintenance,
      audience: 'client',
      title: MAINTENANCE.title,
      body: MAINTENANCE.body,
      translations: { zu: MAINTENANCE.translations.zu, ar: MAINTENANCE.translations.ar },
      starts_at: '2026-11-12T08:00:00.000Z',
      ends_at: '2026-11-23T08:00:00.000Z',
      created_at: '2026-11-12T08:00:00.000Z',
      updated_at: '2026-11-12T08:00:00.000Z',
    },
    {
      id: ids.barcode,
      audience: 'client',
      title: 'New: log food by barcode',
      body: 'Scan the barcode on a pack to add it to your food diary in one go.',
      translations: {},
      starts_at: '2026-11-10T08:00:00.000Z',
      ends_at: '2026-12-01T08:00:00.000Z',
      created_at: '2026-11-10T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z',
    },
    {
      id: ids.update,
      audience: 'everyone',
      title: 'Update the app before 1 December',
      body: 'From 1 December, versions older than October can’t sign in. Update from your app store.',
      translations: {
        zu: {
          title: 'Buyekeza uhlelo ngaphambi kuka-1 Disemba',
          body: 'Kusukela ngo-1 Disemba, izinguqulo ezindala kuno-Okthoba ngeke zikwazi ukungena. Buyekeza esitolo sakho sezinhlelo.',
        },
      },
      starts_at: '2026-11-20T07:00:00.000Z',
      ends_at: '2026-12-01T07:00:00.000Z',
      created_at: '2026-11-14T08:00:00.000Z',
      updated_at: '2026-11-14T08:00:00.000Z',
    },
    {
      id: ids.ended,
      audience: 'everyone',
      title: 'Voltrix is back',
      body: 'Everything is working again. Thanks for your patience.',
      translations: {},
      starts_at: '2026-11-02T08:00:00.000Z',
      ends_at: '2026-11-09T08:00:00.000Z',
      created_at: '2026-11-02T08:00:00.000Z',
      updated_at: '2026-11-02T08:00:00.000Z',
    },
    {
      id: ids.stopped,
      audience: 'client',
      title: 'Try the new progress photos',
      body: 'Take a photo each week and compare them side by side.',
      translations: {},
      starts_at: '2026-11-05T08:00:00.000Z',
      ends_at: '2026-11-25T08:00:00.000Z',
      stopped_at: '2026-11-08T08:00:00.000Z',
      created_at: '2026-11-05T08:00:00.000Z',
      updated_at: '2026-11-08T08:00:00.000Z',
    },
  ],
};

// ---------- Functions ----------

const ms = (d) => new Date(d).getTime();
const TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/;

// What PostgREST answers for a function a role may not execute (owner_centre.sql section 15: signed-in people only).
function signedIn(ctx, fn) {
  if (!ctx.uid) ctx.fail(401, { code: '42501', message: `permission denied for function ${fn}`, details: null, hint: null });
}

// private.assert_owner() (owner_centre.sql:373-390), with the authenticator app not required (app_controls' default).
function assertOwner(ctx, fn) {
  signedIn(ctx, fn);
  const me = ctx.db.rows('profiles').find((p) => p.id === ctx.uid);
  if (!me?.is_admin) ctx.fail(403, { code: '42501', message: 'Only the Voltrix owner can do that.', details: null, hint: null });
}

const bad = (ctx, message, code = '22023') => ctx.fail(code === 'P0002' ? 404 : 400, { code, message, details: null, hint: null });

export const rpc = {
  // The Owner centre's list (owner_centre.sql:3236-3256): live and scheduled ones, and those that ended or stopped in
  // the last 60 days; live and scheduled first, newest start first.
  owner_announcements(_args, ctx) {
    assertOwner(ctx, 'owner_announcements');
    const now = ms(ctx.now);
    const state = (a) => (a.stopped_at || ms(a.ends_at) <= now ? 'ended' : ms(a.starts_at) > now ? 'scheduled' : 'live');
    const open = (a) => !a.stopped_at && ms(a.ends_at) > now;
    return ctx.db
      .rows('private.announcements')
      .filter((a) => open(a) || ms(a.stopped_at ?? a.ends_at) > now - 60 * 86_400_000)
      .sort((a, b) => Number(open(b)) - Number(open(a)) || ms(b.starts_at) - ms(a.starts_at))
      .slice(0, 100)
      .map((a) => ({
        id: a.id,
        audience: a.audience,
        title: a.title,
        body: a.body,
        starts_at: ts(a.starts_at),
        ends_at: ts(a.ends_at),
        stopped_at: ts(a.stopped_at),
        created_at: ts(a.created_at),
        state: state(a),
      }));
  },

  // Replaces the translations (null: reads them), as 20261203130000_release_c_announcements.sql does.
  owner_save_announcement_translations({ p_id = null, p_translations = null } = {}, ctx) {
    assertOwner(ctx, 'owner_save_announcement_translations');
    const row = ctx.db.rows('private.announcements').find((a) => a.id === p_id);
    if (!row) bad(ctx, "That message isn't there any more.", 'P0002');
    if (p_translations === null) return { id: row.id, translations: row.translations ?? {} };
    if (row.stopped_at) bad(ctx, 'That message has been stopped. Make a new one.', 'P0002');
    if (typeof p_translations !== 'object' || Array.isArray(p_translations)) {
      bad(ctx, 'Send the translations as languages, each with a title and a message.');
    }
    if (Object.keys(p_translations).length > 120) bad(ctx, 'Add 120 translations at most.');
    const next = {};
    for (const locale of Object.keys(p_translations).sort()) {
      const words = p_translations[locale];
      if (locale.length > 16 || !TAG.test(locale)) bad(ctx, 'Choose a language for each translation.');
      if (locale === 'en' || locale.startsWith('en-')) bad(ctx, 'The English is the message itself. Add other languages only.');
      const title = typeof words?.title === 'string' ? words.title.trim() : '';
      const body = typeof words?.body === 'string' ? words.body.trim() : '';
      if (!title || [...title].length > 60) bad(ctx, 'Give each translation a title of up to 60 characters.');
      if (!body || [...body].length > 280) bad(ctx, 'Write each translation, up to 280 characters.');
      next[locale] = { title, body };
    }
    row.translations = next;
    row.updated_at = ts(ctx.now);
    return { id: row.id, translations: next };
  },
};

// Each handler's calls, replayed against the real functions (e2e/tools/contract.mjs): in each language and none, as
// the owner, and as someone who is not the owner.
export const contract = {
  // The base fixture's function (base/functions.mjs), with this fixture's rows and people.
  current_announcements_v2: [
    { as: ids.nandi, with: 'shared-announcements', args: { p_app: 'coach' } },
    { as: ids.amira, with: 'shared-announcements', args: { p_app: 'client' } },
    { as: ids.owner, with: 'shared-announcements', args: { p_app: 'coach' } },
  ],
  owner_announcements: [{ as: ids.owner }, { as: 'thandi' }],
  owner_save_announcement_translations: [
    { as: ids.owner, args: { p_id: ids.maintenance, p_translations: null } },
    {
      as: ids.owner,
      args: { p_id: ids.groups, p_translations: { zu: { title: 'Okusha: amaseshini eqembu', body: 'Bhukha amakhasimende afika ku-12 eseshini eyodwa.' } } },
    },
    { as: ids.owner, args: { p_id: ids.groups, p_translations: { en: { title: 'New', body: 'Group sessions' } } } },
    { as: ids.owner, args: { p_id: ids.stopped, p_translations: {} } },
    { as: 'thandi', args: { p_id: ids.maintenance, p_translations: null } },
  ],
};

// ---------- Hooks and steps ----------

// What the Owner centre asks for besides its Announcements page, answered without a handler, as shared-social.mjs
// answers owner_badge (an RPC handler is the area's that owns the page): the owner's inbox count once the app knows
// the owner is signed in (lib/owner-alerts.tsx; owner_badge, 20261016200000_speed_reels_badge_indexes.sql), nothing
// waiting; and the Owner centre's first page, which a link straight to Announcements keeps under it
// (app/(app)/owner/_layout.tsx; owner_numbers, 20261015090000_owner_centre.sql), the numbers of this fixture's world.
const NUMBERS = {
  trainers: 8, clients: 9, client_records: 6, new_7d: 2, new_30d: 17, trial: 1, free: 0, paying: 6, lapsed: 1,
  active_7d: 12, active_30d: 15, reels_7d: 3, stories_live: 2, comments_7d: 6, open_reports: 0, urgent_reports: 0,
  suspended: 2, blocked: 0, announcements_live: 4, maintenance: false, as_of: '2026-11-16T07:00:00+00:00',
};
export const ownerHooks = {
  rpc(fn) {
    if (fn === 'owner_badge') throw new Refusal(200, { open_reports: 0, urgent_reports: 0 });
    if (fn === 'owner_numbers') throw new Refusal(200, NUMBERS);
  },
};

// A database from before this release (no current_announcements_v2): PostgREST answers 404 with PGRST202, and the
// banner falls back to current_announcements, which answers in English.
export const olderDatabase = {
  rpc(fn) {
    if (fn === 'current_announcements_v2') {
      throw new Refusal(404, {
        code: 'PGRST202',
        message: 'Could not find the function public.current_announcements_v2(p_app) in the schema cache',
        details: null,
        hint: null,
      });
    }
  },
  expectConsole: [/status of 404/],
};

// The translations of a message, which the editor reads (p_translations null) and saves with the message
// (owner_save_announcement_translations, 20261203130000_release_c_announcements.sql).
const TRANSLATIONS = '/rest/v1/rpc/owner_save_announcement_translations';

// No connection when the editor reads a message's translations: "Couldn't load the translations" and Try again.
export const translationsUnreachable = {
  abort: (method, path) => method === 'POST' && path === TRANSLATIONS,
  expectConsole: [/Failed to load resource: net::ERR_FAILED/],
};

// A database from before this release has no owner_save_announcement_translations: PostgREST answers 404 with
// PGRST202, and the editor says translations need the latest database.
export const translationsMissing = {
  rpc(fn) {
    if (fn === 'owner_save_announcement_translations') {
      throw new Refusal(404, {
        code: 'PGRST202',
        message: 'Could not find the function public.owner_save_announcement_translations(p_id, p_translations) in the schema cache',
        details: null,
        hint: null,
      });
    }
  },
  expectConsole: [/status of 404/],
};

// The message itself is saved (owner_save_announcement answers its id, 20261015090000_owner_centre.sql), then the
// connection drops before its translations are: "The message is saved, but not its translations." The reading of
// the translations (p_translations null) goes through.
export const translationsNotSaved = {
  rpc(fn, args) {
    if (fn === 'owner_save_announcement') throw new Refusal(200, { id: args.p_id ?? ids.groups });
  },
  abort: (method, path, body) => method === 'POST' && path === TRANSLATIONS && body?.p_translations != null,
  expectConsole: [/Failed to load resource: net::ERR_FAILED/],
};

// Two hooks for one state: each answers what it answers (an rpc hook that throws answers the call).
function both(a, b) {
  return {
    rpc: (...args) => {
      a.rpc?.(...args);
      b.rpc?.(...args);
    },
    abort: (...args) => Boolean(a.abort?.(...args) || b.abort?.(...args)),
    expectConsole: [...(a.expectConsole ?? []), ...(b.expectConsole ?? [])],
  };
}

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

const byId = (page, testId) => page.locator(`[data-testid="${testId}"]`).first();

export async function expect(page, testId) {
  const ok = await byId(page, testId)
    .waitFor({ state: 'visible', timeout: 8000 })
    .then(() => true, () => false);
  if (!ok) await complain(page, `announcements: ${testId} is not visible`);
  return ok;
}

export async function click(page, testId) {
  if (await expect(page, testId)) await byId(page, testId).click();
}

// The Owner centre asks "Open the Owner centre" with window.confirm on the web (lib/owner-confirm.web.ts), which the
// harness dismisses: this answers it with OK and opens the page again.
export async function asOwner(page, path) {
  await page.addInitScript(() => {
    window.confirm = () => true;
  });
  const url = new URL(path, page.url());
  const locale = new URL(page.url()).searchParams.get('locale');
  if (locale) url.searchParams.set('locale', locale);
  await page.goto(url.href);
}

// ---------- States ----------

// The states of both apps: the same steps, with the people and audiences of each app.
export function announcementStates(app) {
  const coach = app === 'coach';
  const fixtures = ['shared-announcements'];
  const home = { route: '(app)/(tabs)/index.tsx', path: '/', fixtures };
  const page = '/owner/announcements';
  const owner = { path: page, as: coach ? people.owner : people.ownerClient, fixtures, hooks: ownerHooks };
  const open = (then) => async (p) => {
    await asOwner(p, page);
    await expect(p, 'announcement-new');
    if (then) await then(p);
  };
  // The first live message of this app (the one with translations), the editor of it.
  const live = coach ? ids.maintenance : ids.clientMaintenance;

  return [
    // Home: an account in isiZulu sees the translation of the message that has one, and the English of the other.
    { name: 'announcements-home-zulu', ...home, as: coach ? people.nandi : people.zodwa },
    // An account in Arabic: right-to-left words of the owner's in an app shown in English (or in a pseudo-locale).
    { name: 'announcements-home-arabic', ...home, as: coach ? people.karim : people.amira },
    // A database from before Release C: no current_announcements_v2, so the banner shows current_announcements' English.
    { name: 'announcements-home-older', ...home, as: coach ? people.nandi : people.zodwa, hooks: olderDatabase },

    // The Owner centre's Announcements page (English only, decision 19): live, scheduled and ended messages.
    { name: 'announcements-owner', ...owner, act: open() },
    // A live message opened: its translations listed under the English, with "Add a translation".
    { name: 'announcements-owner-edit', ...owner, act: open((p) => click(p, `announcement-${live}`)) },
    // A translation opened from the list: its language, title and message.
    {
      name: 'announcements-owner-translation',
      ...owner,
      act: open(async (p) => {
        await click(p, `announcement-${live}`);
        await click(p, 'announcement-translation-ar');
      }),
    },
    // A new message, then "Add a translation": the language still to choose.
    {
      name: 'announcements-owner-add',
      ...owner,
      act: open(async (p) => {
        await click(p, 'announcement-new');
        await click(p, 'announcement-translation-add');
      }),
    },
    // The list of languages to choose from.
    {
      name: 'announcements-owner-languages',
      ...owner,
      act: open(async (p) => {
        await click(p, 'announcement-new');
        await click(p, 'announcement-translation-add');
        await click(p, 'translation-language');
      }),
    },
    // A live message opened with no connection for its translations: "Couldn't load the translations" and Try again.
    {
      name: 'announcements-owner-translations-failed',
      ...owner,
      hooks: both(ownerHooks, translationsUnreachable),
      act: open(async (p) => {
        await click(p, `announcement-${live}`);
        await expect(p, 'announcement-translations-retry');
      }),
    },
    // A live message opened on a database from before this release: translations need the latest database.
    {
      name: 'announcements-owner-translations-older',
      ...owner,
      hooks: both(ownerHooks, translationsMissing),
      act: open((p) => click(p, `announcement-${live}`)),
    },
    // A translation removed and the message saved: the message is, but the connection drops before its translations
    // are, so the sheet stays open and says so.
    {
      name: 'announcements-owner-translations-unsaved',
      ...owner,
      hooks: both(ownerHooks, translationsNotSaved),
      act: open(async (p) => {
        await click(p, `announcement-${live}`);
        await click(p, 'announcement-translation-ar');
        await click(p, 'translation-remove');
        await click(p, 'announcement-save');
        await expect(p, 'announcement-error');
      }),
    },
  ];
}
