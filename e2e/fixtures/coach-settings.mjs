// The Settings and social states of Voltrix Coach (PLAN C7, coach areas 10 and 11): Settings and its pages (the
// account, the look, help, privacy and the profile), the Reels tab, a reel on its own page, a new story or reel, and
// the stories viewer. Rows the base fixtures do not have, on the fixtures' clock (Monday 16 November 2026, 09:00 in
// Johannesburg): a client who never gave a name and one more, Musa, whom Thandi blocked in the privacy states; a story
// each by Johan, by Musa and by the person with no name; likes on Thandi's own story; and two messages from Voltrix
// Thandi hasn't seen.
//
// Ids start with `5e77` (fixtures/ids.mjs). The base fixtures answer every function these screens call (my_blocks,
// set_trainer_visibility, feed_reels_v2, reels_by_ids, feed_stories, post_counts, calendar_link, delete_my_account):
// a state that needs another answer, or rows only it should see, gives them in a hook (`withRows`, `answers`, `failing`).
// The steps find what they press by the test id the app gives it, or, on a build from before this package gave it
// one, by its English words or by the icon it shows (the English diff opens these states on that build too). A step
// never throws: what never shows is reported on the page's console, so the sweep's console check fails that state.
import { readFileSync } from 'node:fs';

import { RestError } from '../fake/postgrest.mjs';
import { Refusal } from '../fake/server.mjs';
import { ids } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-settings';
const id = (n) => fixtureId('5e77', n);
const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();

export const settingsIds = {
  nameless: id(0x11), // a client who never gave a name
  musa: id(0x12), // a client Thandi blocks in the privacy states
  storyJohan: id(0x201),
  storyMusa: id(0x202),
  storyNameless: id(0x203),
  noticeOne: id(0x301),
  noticeTwo: id(0x302),
  missingReel: id(0xfff), // a reel that is not there
};
const s = settingsIds;

// ---------- People and posts ----------

const client = (key, fields) => ({
  id: s[key],
  role: 'client',
  created_at: '2026-10-28T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  terms_version: TERMS,
  terms_accepted_at: '2026-10-28T08:00:00.000Z',
  ...fields,
});

const story = (key, author, time) => ({
  id: s[key],
  author_id: author,
  kind: 'story',
  media_path: `${author}/${s[key]}.png`,
  media_type: 'image',
  created_at: at(16, time),
  expires_at: at(17, time),
});

export const tables = {
  'auth.users': [
    { id: s.nameless, email: 'nameless@example.com', raw_user_meta_data: {}, created_at: '2026-10-28T08:00:00.000Z' },
    { id: s.musa, email: 'musa@example.com', raw_user_meta_data: { full_name: 'Musa Dube' }, created_at: '2026-10-28T08:00:00.000Z' },
  ],
  profiles: [client('nameless', { full_name: null }), client('musa', { full_name: 'Musa Dube' })],
  posts: [story('storyJohan', ids.johan, '07:00'), story('storyMusa', s.musa, '07:20'), story('storyNameless', s.nameless, '07:40')],
};

export const storage = {
  [`posts/${ids.johan}/${s.storyJohan}.png`]: { file: 'story.png' },
  [`posts/${s.musa}/${s.storyMusa}.png`]: { file: 'story.png' },
  [`posts/${s.nameless}/${s.storyNameless}.png`]: { file: 'story.png' },
  [`avatars/${ids.thandi}/photo.png`]: { file: 'story.png' },
};

// Thandi's profile photo, as the app saves its public address (lib/photo.ts).
export const PHOTO = `http://127.0.0.1:54321/storage/v1/object/public/avatars/${ids.thandi}/photo.png`;

// ---------- The server answering otherwise ----------

// Changes the fake's rows before it answers anything: `change(db)` runs once per page, at its first request.
export function withRows(change) {
  const done = new WeakSet();
  const once = (req) => {
    if (done.has(req.ctx.db)) return;
    done.add(req.ctx.db);
    change(req.ctx.db);
  };
  return {
    table(req) {
      once(req);
    },
    rpc(_fn, _args, req) {
      once(req);
    },
  };
}

const profile = (db, who = ids.thandi) => db.rows('profiles').find((p) => p.id === who);

// Thandi's profile with these fields.
export const thandiWith = (fields) => withRows((db) => Object.assign(profile(db), fields));

// Answers these functions with these results.
export function answers(map) {
  return {
    rpc(fn) {
      if (Object.hasOwn(map, fn)) throw new Refusal(200, map[fn]);
    },
  };
}

const FAILED = /Failed to load resource: net::ERR_FAILED/;
export const expectFailed = [FAILED];

// Requests whose method and path match never reach the server, as with no connection.
export const failing = (match) => ({ abort: (method, path) => match(method, path), expectConsole: [FAILED] });
export const failingCall = (fn) => failing((method, path) => method === 'POST' && path === `/rest/v1/rpc/${fn}`);

// Combines hooks: each function runs in turn until one answers, and the expected console lines add up.
export function combine(...list) {
  const out = { expectConsole: [] };
  for (const h of list) {
    for (const [k, v] of Object.entries(h)) {
      if (k === 'expectConsole') out.expectConsole.push(...v);
      else if (typeof v === 'function' && out[k]) {
        const prev = out[k];
        out[k] = (...args) => prev(...args) || v(...args);
      } else out[k] = v;
    }
  }
  return out;
}

// The server answering with an error the app has no words for (an internal error): the screen's own words show.
const SERVER_ERROR = () => new RestError(500, { code: 'XX000', message: '' });
export const callFails = (...fns) => ({
  rpc(name) {
    if (fns.includes(name)) throw SERVER_ERROR();
  },
  expectConsole: [/status of 500/],
});
export const tableFails = (table, method) => ({
  table(req) {
    if (req.table === table && req.method === method) throw SERVER_ERROR();
  },
  expectConsole: [/status of 500/],
});

// What clients see couldn't be read (the profile's ghost and show_week columns): any other read of the profile works.
export const visibilityFails = {
  table(req) {
    if (req.table === 'profiles' && /ghost/.test(req.params.get('select') ?? '')) {
      throw new RestError(500, { code: 'XX000', message: 'Server error' });
    }
  },
  expectConsole: [/status of 500/],
};

// The switches don't save.
export const visibilitySaveFails = { ...failingCall('set_trainer_visibility') };

// Thandi blocked Musa, then the person with no name.
export const blocked = withRows((db) => {
  db.rows('user_blocks').push(
    { blocker_id: ids.thandi, blocked_id: s.musa, created_at: at(10, '08:00') },
    { blocker_id: ids.thandi, blocked_id: s.nameless, created_at: at(12, '08:00') },
  );
});

// Unblocking fails.
export const unblockFails = tableFails('user_blocks', 'DELETE');

// Two messages from Voltrix Thandi hasn't seen.
export const unseenNotices = withRows((db) => {
  db.rows('private.owner_notices').push(
    { id: s.noticeOne, person_id: ids.thandi, kind: 'verified', title: 'You’re verified', body: 'Clients now see a Verified badge on your profile.', ref: {}, created_at: at(15, '10:00'), seen_at: null },
    { id: s.noticeTwo, person_id: ids.thandi, kind: 'listing_hidden', title: 'You’re not in the Trainers list for now', body: 'We are checking your qualification after a client asked about it.', ref: {}, created_at: at(16, '08:00'), seen_at: null },
  );
});

// The calendar link is on.
export const linkOn = withRows((db) => {
  db.rows('private.calendar_feeds').push({ user_id: ids.thandi, token: 'e2e-settings-link', created_at: at(10, '08:00'), last_used_at: null });
});

// Likes on Thandi's own story: one, or so many they show compact.
export const oneLike = withRows((db) => {
  db.rows('post_likes').push({ post_id: ids.story, user_id: ids.sipho, created_at: at(16, '07:00') });
});
export const manyLikes = {
  rpc(fn, args, req) {
    if (fn === 'post_counts') {
      throw new Refusal(
        200,
        (args.p_ids ?? []).map((post_id) => ({ post_id, like_count: post_id === ids.story ? 1234 : 0, comment_count: 0, liked_by_me: false })),
      );
    }
    void req;
  },
};

// ---------- Steps ----------

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, state = 'visible', timeout = 10000) {
  return locator.waitFor({ state, timeout }).then(
    () => true,
    () => false,
  );
}

const byTestId = (page, testId) => page.locator(`[data-testid="${testId}"]`).first();

// What a step presses: the element with this test id, or on a build from before it had one, the button or the text
// with these English words.
async function target(page, testId, english) {
  const el = byTestId(page, testId);
  if (!english || (await shows(el, 'visible', 3000))) return el;
  const named = page.getByRole('button', { name: english, exact: true }).first();
  if (await shows(named, 'visible', 3000)) return named;
  return page.getByText(english, { exact: true }).first();
}

export async function press(page, testId, english = null) {
  const el = await target(page, testId, english);
  if (!(await shows(el))) return complain(page, `settings: no ${testId} to press`);
  await el.click().catch((e) => complain(page, `settings: ${testId} could not be pressed: ${e.message.split('\n')[0]}`));
}

export async function type(page, testId, text, english = null) {
  const el = await target(page, testId, english);
  if (!(await shows(el))) return complain(page, `settings: no ${testId} to type in`);
  await el.fill(text).catch((e) => complain(page, `settings: could not type in ${testId}: ${e.message.split('\n')[0]}`));
}

export async function expectShown(page, testId, english = null) {
  const el = await target(page, testId, english);
  if (!(await shows(el))) await complain(page, `settings: ${testId} never showed`);
}

// A text field by the words of its label on the base build, or its test id.
export async function typeInField(page, testId, label, text) {
  let el = byTestId(page, testId);
  if (!(await shows(el, 'visible', 3000))) el = page.getByLabel(label, { exact: false }).first();
  if (!(await shows(el))) return complain(page, `settings: no field ${testId}`);
  await el.fill(text).catch((e) => complain(page, `settings: could not type in ${testId}: ${e.message.split('\n')[0]}`));
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records it).
export async function dialogShown(page, st, what) {
  for (let i = 0; i < 100; i += 1) {
    if (st.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `settings: no dialog ${what}`);
}

// The icons steps press by (@expo/vector-icons glyphmaps/Ionicons.json).
const GLYPHS = {
  heartOutline: 0xf377, // heart-outline: Like story
};
export const glyph = (icon) => String.fromCodePoint(GLYPHS[icon]);

// The button that shows this icon.
export async function pressIcon(page, icon, what) {
  const el = page.locator('[role="button"]').filter({ hasText: glyph(icon) }).first();
  if (!(await shows(el))) return complain(page, `settings: no ${what} to press`);
  await el.click().catch((e) => complain(page, `settings: ${what} could not be pressed: ${e.message.split('\n')[0]}`));
}

// A file chosen in the browser's file picker, which "Choose a file" opens (expo-image-picker on the web).
const FILES = new URL('./files/', import.meta.url);
const STORY_PNG = { name: 'story.png', mimeType: 'image/png', buffer: readFileSync(new URL('story.png', FILES)) };
const CLIP_WEBM = { name: 'clip.webm', mimeType: 'video/webm', buffer: readFileSync(new URL('reel.webm', FILES)) };
// The same clip with an MP4 name and type: the app takes MP4 and MOV only, and Chromium plays it by its content.
const CLIP_MP4 = { name: 'clip.mp4', mimeType: 'video/mp4', buffer: CLIP_WEBM.buffer };
export const MEDIA = { photo: STORY_PNG, webm: CLIP_WEBM, mp4: CLIP_MP4 };

export async function chooseFile(page, file) {
  const chooser = page.waitForEvent('filechooser', { timeout: 10000 }).catch(() => null);
  await press(page, 'post-choose', 'Choose a file');
  const picker = await chooser;
  if (!picker) return complain(page, 'settings: the file picker never opened');
  await picker.setFiles(file).catch((e) => complain(page, `settings: no file chosen: ${e.message.split('\n')[0]}`));
}

// ---------- The profile page's failures ----------

// The button right after an element that shows these words or this icon glyph, in any language: the profile editor's
// photo and location buttons have no test id, and their words change with the language. `anchor` is an avatar's
// initials (no photo) or an icon tile's glyph.
export async function pressAfter(page, anchor, what) {
  const near = page.getByText(anchor, { exact: true }).filter({ visible: true }).first();
  if (!(await shows(near))) return complain(page, `settings: nothing showing ${JSON.stringify(anchor)} before ${what}`);
  const el = near.locator('xpath=following::*[@role="button"][1]');
  if (!(await shows(el))) return complain(page, `settings: no ${what} to press`);
  await el.click().catch((e) => complain(page, `settings: ${what} could not be pressed: ${e.message.split('\n')[0]}`));
}

// Thandi's initials on her avatar (no photo), and the location row's icon (location-outline, no location saved).
export const INITIALS = 'TM';
export const LOCATION_GLYPH = String.fromCodePoint(0xf3c5);

// The server's profile can't be read after the page first showed: the phone keeps its copy (lib/auth.tsx), so the app
// opens again on it, and the profile page waits for the server's (ProfileWait), which never comes.
export async function profileUnreadable(page) {
  // The phone's copy is written once the server's profile has come (lib/profile-copy.ts).
  await page
    .waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('voltrix.profile.')), null, { timeout: 10000 })
    .catch(() => complain(page, 'settings: the phone never kept a copy of the profile'));
  await page.route(
    (u) => u.pathname === '/rest/v1/profiles',
    (route) => (route.request().method() === 'GET' ? route.abort('failed') : route.fallback()),
  );
  await page.reload();
}

// The browser's answer when the page asks where the phone is: 'denied' (the person said no), or 'unavailable' (allowed,
// but no position came: POSITION_UNAVAILABLE).
export async function geolocation(page, answer) {
  await page.evaluate((how) => {
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (d) =>
      d?.name === 'geolocation' ? Promise.resolve({ state: how === 'denied' ? 'denied' : 'granted', onchange: null }) : query(d);
    const error = { code: how === 'denied' ? 1 : 2, message: how, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
    navigator.geolocation.getCurrentPosition = (_ok, fail) => setTimeout(() => fail?.(error), 0);
  }, answer);
}

// A new profile photo whose upload the file server turns away (a 500): the photo isn't saved.
export async function photoUploadFails(page) {
  await page.route(
    (u) => u.pathname.startsWith('/storage/v1/object/avatars/'),
    (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 500,
            headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
            body: JSON.stringify({ statusCode: '500', error: 'internal', message: 'internal error' }),
          })
        : route.fallback(),
  );
  const chooser = page.waitForEvent('filechooser', { timeout: 10000 }).catch(() => null);
  await pressAfter(page, INITIALS, 'the photo button');
  const picker = await chooser;
  if (!picker) return complain(page, 'settings: the photo picker never opened');
  await picker.setFiles(STORY_PNG).catch((e) => complain(page, `settings: no photo chosen: ${e.message.split('\n')[0]}`));
}

// A file that says it is a PNG but is not a picture, chosen for a story: the app can't open it.
export const BROKEN_PNG = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') };
