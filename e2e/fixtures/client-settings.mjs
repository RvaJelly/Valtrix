// The Settings, Chats tab and social states of Voltrix (PLAN K5, client areas 9, 10, 11, 14, 15 and 16): Settings and
// its pages (the account, the look, the calendar link, help, privacy and the profile), the Chats tab with no chats
// yet, the Reels tab, a reel on its own page, a new story or reel, the stories viewer, and Join video call. Rows the
// base fixtures do not have, on the fixtures' clock (Monday 16 November 2026, 09:00 in Johannesburg): a client who
// never gave a name and one more, Musa, whom Sipho blocks in the privacy states; a story each by Lerato (a client), by
// the person with no name and by Sipho himself; Thandi's and Johan's invites to Kagiso, who has no trainer yet; and two
// messages from Voltrix Sipho hasn't seen.
//
// Ids start with `c15e` (fixtures/ids.mjs). The base fixtures answer every function these screens call (my_trainers_v2,
// my_invites, my_blocks, my_health_form, calendar_link, feed_reels_v2, reels_by_ids, feed_stories, post_counts,
// delete_my_client_account): a state that needs another answer, or rows only it should see, gives them in a hook. The
// generic hooks and steps (withRows, answers, failing, press, chooseFile and the rest) are Voltrix Coach's
// (fixtures/coach-settings.mjs), used here as they are.
import { readFileSync } from 'node:fs';

import { RestError } from '../fake/postgrest.mjs';
import { Refusal } from '../fake/server.mjs';
import { ids, people } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { withRows } from './coach-settings.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'client-settings';
const id = (n) => fixtureId('c15e', n);
const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();

export const clientSettingsIds = {
  nameless: id(0x11), // a client who never gave a name
  musa: id(0x12), // a client Sipho blocks in the privacy states
  storyLerato: id(0x201),
  storyNameless: id(0x202),
  storySipho: id(0x203),
  noticeOne: id(0x301),
  noticeTwo: id(0x302),
  inviteThandi: id(0x401), // Thandi's invite to Kagiso
  inviteJohan: id(0x402), // Johan's invite to Kagiso
  missingReel: id(0xfff), // a reel that is not there
};
const s = clientSettingsIds;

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
  posts: [
    story('storyLerato', ids.lerato, '07:00'),
    story('storyNameless', s.nameless, '07:20'),
    story('storySipho', ids.sipho, '07:40'),
  ],
};

export const storage = {
  [`posts/${ids.lerato}/${s.storyLerato}.png`]: { file: 'story.png' },
  [`posts/${s.nameless}/${s.storyNameless}.png`]: { file: 'story.png' },
  [`posts/${ids.sipho}/${s.storySipho}.png`]: { file: 'story.png' },
  [`avatars/${ids.sipho}/photo.png`]: { file: 'story.png' },
};

// Sipho's profile photo, as the app saves its public address (lib/photo.ts).
export const PHOTO = `http://127.0.0.1:54321/storage/v1/object/public/avatars/${ids.sipho}/photo.png`;

// ---------- The server answering otherwise ----------

const profile = (db, who) => db.rows('profiles').find((p) => p.id === who);

// A person's profile with these fields: Sipho's unless another is named.
export const profileWith = (fields, who = ids.sipho) => withRows((db) => Object.assign(profile(db, who), fields));

// Thandi archived Sipho for now: her row under My trainers says so.
export const archived = withRows((db) => {
  Object.assign(
    db.rows('clients').find((c) => c.id === ids.linkSipho),
    { status: 'archived' },
  );
});

// Sipho's health form, signed last Tuesday.
export const healthSigned = withRows((db) => {
  db.rows('health_forms').push({
    user_id: ids.sipho,
    version: 1,
    answers: {},
    details: null,
    emergency_name: 'Zodwa Ndlovu',
    emergency_phone: '+27 82 555 0177',
    signed_name: 'Sipho Ndlovu',
    needs_doctor: false,
    signed_at: at(10, '18:00'),
    created_at: at(10, '18:00'),
    updated_at: at(10, '18:00'),
  });
});

// Sipho's calendar link is on.
export const linkOn = withRows((db) => {
  db.rows('private.calendar_feeds').push({ user_id: ids.sipho, token: 'e2e-client-settings-link', created_at: at(10, '08:00'), last_used_at: null });
});

// Two messages from Voltrix Sipho hasn't seen.
export const unseenNotices = withRows((db) => {
  db.rows('private.owner_notices').push(
    { id: s.noticeOne, person_id: ids.sipho, kind: 'verified', title: 'Welcome to Voltrix', body: 'Your account is ready.', ref: {}, created_at: at(15, '10:00'), seen_at: null },
    { id: s.noticeTwo, person_id: ids.sipho, kind: 'listing_hidden', title: 'A story was taken down', body: 'It broke the Community Rules.', ref: {}, created_at: at(16, '08:00'), seen_at: null },
  );
});

// Sipho blocked Musa, then the person with no name.
export const blocked = withRows((db) => {
  db.rows('user_blocks').push(
    { blocker_id: ids.sipho, blocked_id: s.musa, created_at: at(10, '08:00') },
    { blocker_id: ids.sipho, blocked_id: s.nameless, created_at: at(12, '08:00') },
  );
});

// Invites waiting for Kagiso (no trainer yet): Thandi's, and with `two` Johan's too. `fields` change the trainers'
// profiles (a trainer with no name).
const invite = (key, trainer, day) => ({
  id: s[key],
  trainer_id: trainer,
  status: 'active',
  created_at: at(day, '08:00'),
  updated_at: at(day, '08:00'),
  invited_at: at(day, '08:00'),
  invite_status: 'waiting',
  invite_answered_at: null,
  self_booking: true,
  first_name: 'Kagiso',
  last_name: 'Molefe',
  email: people.kagiso,
  user_id: null,
});
export const invitesFor = ({ two = false, nameless = false } = {}) =>
  withRows((db) => {
    db.rows('clients').push(invite('inviteThandi', ids.thandi, 14));
    if (two) db.rows('clients').push(invite('inviteJohan', ids.johan, 15));
    if (nameless) Object.assign(profile(db, ids.thandi), { full_name: null, business_name: null });
  });

// Lerato's online session is on now (09:00 to 09:45): Join video call shows on her Home and Sessions.
export const onlineNow = withRows((db) => {
  Object.assign(
    db.rows('sessions').find((x) => x.id === ids.sessionTodayOnline),
    { starts_at: at(16, '08:55') },
  );
});

// Likes on Sipho's own story: one, or so many they show compact.
export const oneLike = withRows((db) => {
  db.rows('post_likes').push({ post_id: s.storySipho, user_id: ids.lerato, created_at: at(16, '08:00') });
});
export const manyLikes = {
  rpc(fn, args) {
    if (fn === 'post_counts') {
      throw new Refusal(
        200,
        (args.p_ids ?? []).map((post_id) => ({ post_id, like_count: post_id === s.storySipho ? 1234 : 0, comment_count: 0, liked_by_me: false })));
    }
  },
};

// The profile can't be read at all, and the phone has no copy of it: Settings offers Try again, and the profile and
// calendar link pages wait with Try again (ProfileWait). Every other request works.
export const profileUnreadable = {
  table(req) {
    if (req.table === 'profiles' && req.method === 'GET' && /eq\./.test(req.params.get('id') ?? '')) {
      throw new RestError(500, { code: 'XX000', message: '' });
    }
  },
  expectConsole: [/status of 500/],
};

// The storage won't list Sipho's progress photos: deleting the account stops before anything is removed.
export async function progressPhotosFail(page) {
  await page.route(
    (u) => u.pathname.startsWith('/storage/v1/object/list/'),
    (route) =>
      route.fulfill({
        status: 500,
        headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
        body: JSON.stringify({ statusCode: '500', error: 'internal', message: 'internal error' }),
      }),
  );
}

// A file chosen in the browser's file picker for Sipho's own profile photo, whose upload the file server turns away.
const FILES = new URL('./files/', import.meta.url);
export const STORY_PNG = { name: 'story.png', mimeType: 'image/png', buffer: readFileSync(new URL('story.png', FILES)) };
