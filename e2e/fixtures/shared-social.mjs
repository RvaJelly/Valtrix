// Reels, stories, comments, sharing and reports in both apps (PLAN X4; design-worldwide 4.4, 7.7, 7.8): what their
// states need beyond the base fixture, the steps that bring each state about, and the states themselves
// (socialStates(app), which e2e/screens/<app>/social.mjs export). The same screens and steps in both apps: Thandi's
// side in Voltrix Coach, Sipho's in Voltrix.
//
// - People: someone who never gave a name (the server sends no name, the apps say "Voltrix member") and a trainer
//   with no name either, who trains Sipho (my_chats calls them "Your trainer", a stand-in word, design-worldwide
//   7.8), so Sipho's share sheet has a chat with no name.
// - Posts: stories by Johan, Layla (her name is in Arabic script), the person with no name and Sipho, and a reel by
//   Sipho, so each app has a story and a reel of its own and some of someone else's.
// - Comments on Thandi's reel by six people (one long, one in Arabic, one by the person with no name, one each by
//   Thandi and Sipho, so each side has one of its own), likes on Thandi's and Sipho's stories, and in Thandi and
//   Sipho's chat a reel sent by Sipho and one deleted since it was sent.
// - The server answering otherwise (hooks, e2e/lib/hooks.mjs): counts in the thousands and millions, the owner
//   signed in, a reel that can't be shared, a report refused, a database without report_person, a list of likes or
//   chats that is empty or never arrives, a workout with a video.
//
// A step never throws: an element that never shows is reported on the page's console, so the sweep's console check
// fails that state with the reason, and the same states open on the train base for the English diff. Steps find what
// they press by test id, by the icon it shows (an icon is a letter of the Ionicons font, the same in every language),
// or by a value from these fixtures, never by English words.
import { unreachable } from '../lib/hooks.mjs';
import { STORY_BARS } from '../lib/record.mjs';
import { Refusal } from '../fake/server.mjs';
import { ids as base, people, rpc as baseRpc } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'shared-social';

const PREFIX = '50c1';
const id = (n) => fixtureId(PREFIX, n);

export const ids = {
  nameless: id(0x11), // a client who never gave a name
  noNameTrainer: id(0x12), // a trainer with no name and no business name, who trains Sipho
  linkNoName: id(0x101), // that trainer and Sipho
  storyJohan: id(0x201),
  storyLayla: id(0x202),
  storyNameless: id(0x203),
  storySipho: id(0x204),
  reelSipho: id(0x205),
  sharedReel: id(0x401), // Sipho sends Johan's reel in his chat with Thandi
  goneReel: id(0x402), // Thandi sent a reel deleted since
};

const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();

// ---------- People ----------

const users = [
  { id: ids.nameless, email: 'member@example.com', raw_user_meta_data: {}, created_at: '2026-10-28T08:00:00.000Z' },
  { id: ids.noNameTrainer, email: 'trainer.noname@example.com', raw_user_meta_data: {}, created_at: '2026-10-28T08:00:00.000Z' },
];

const profiles = [
  {
    id: ids.nameless,
    role: 'client',
    full_name: null,
    created_at: '2026-10-28T08:00:00.000Z',
    updated_at: '2026-11-10T08:00:00.000Z',
    preferences: {},
    terms_version: TERMS,
    terms_accepted_at: '2026-10-28T08:00:00.000Z',
  },
  {
    id: ids.noNameTrainer,
    role: 'trainer',
    full_name: null,
    business_name: null,
    created_at: '2026-10-28T08:00:00.000Z',
    updated_at: '2026-11-10T08:00:00.000Z',
    trial_ends_at: '2026-11-11T08:00:00.000Z',
    subscription_status: 'active',
    subscription_expires_at: '2026-12-20T08:00:00.000Z',
    preferences: {},
    country: 'ZA',
    currency: 'ZAR',
    time_zone: 'Africa/Johannesburg',
    terms_version: TERMS,
    terms_accepted_at: '2026-10-28T08:00:00.000Z',
  },
];

const clients = [
  {
    id: ids.linkNoName,
    trainer_id: ids.noNameTrainer,
    first_name: 'Sipho',
    last_name: 'Ndlovu',
    email: people.sipho,
    user_id: base.sipho,
    last_user_id: base.sipho,
    status: 'active',
    created_at: '2026-10-28T08:00:00.000Z',
    updated_at: '2026-11-10T08:00:00.000Z',
    invited_at: '2026-10-28T08:00:00.000Z',
    invite_status: 'joined',
    invite_answered_at: '2026-10-28T09:00:00.000Z',
    self_booking: true,
  },
];

// ---------- Posts, comments and likes ----------

const story = (key, author) => ({
  id: ids[key],
  author_id: author,
  kind: 'story',
  media_path: `${author}/${ids[key]}.png`,
  media_type: 'image',
  created_at: at(16, '07:00'),
  expires_at: at(17, '07:00'),
});

const posts = [
  story('storyJohan', base.johan),
  story('storyLayla', base.layla),
  story('storyNameless', ids.nameless),
  story('storySipho', base.sipho),
  {
    id: ids.reelSipho,
    author_id: base.sipho,
    kind: 'reel',
    media_path: `${base.sipho}/${ids.reelSipho}.mp4`,
    media_type: 'video',
    caption: 'My first 5 km under 30 minutes',
    duration_seconds: 12,
    created_at: at(12, '18:00'),
  },
];

// The comments on Thandi's reel (base), oldest first. The sheet shows them newest first.
export const COMMENTS = {
  johan: 'Great cues. I would add a slow three-second lowering on the last move: it makes a big difference for people coming back from a knee injury.',
  lerato: 'These helped my knees so much, thank you!',
  layla: 'تمرين رائع، شكراً لك',
  nameless: 'Can I do these every day?',
  sipho: 'Trying these tonight after work.',
  thandi: 'Two sets of ten is plenty to start.',
};
const comment = (n, author, body, day, time) => ({ id: id(n), post_id: base.reel, author_id: author, body, created_at: at(day, time) });
const post_comments = [
  comment(0x301, base.johan, COMMENTS.johan, 14, '12:00'),
  comment(0x302, base.lerato, COMMENTS.lerato, 15, '18:00'),
  comment(0x303, base.layla, COMMENTS.layla, 15, '19:30'),
  comment(0x304, ids.nameless, COMMENTS.nameless, 16, '07:10'),
  comment(0x305, base.sipho, COMMENTS.sipho, 16, '08:00'),
  comment(0x306, base.thandi, COMMENTS.thandi, 16, '08:30'),
];

const like = (post, user, time) => ({ post_id: post, user_id: user, created_at: at(16, time) });
const post_likes = [
  like(base.story, base.sipho, '07:00'),
  like(base.story, base.lerato, '07:30'),
  like(base.story, base.layla, '08:00'),
  like(base.story, ids.nameless, '08:30'),
  like(ids.storySipho, base.thandi, '08:00'),
  like(ids.storySipho, base.johan, '08:15'),
  like(ids.storySipho, ids.nameless, '08:40'),
];

// A reel sent in Thandi and Sipho's chat, and one deleted since it was sent (the database cleared post_id and kept
// shared_reel, 20261008190000_comments_shares_story_likes.sql).
const messages = [
  {
    id: ids.sharedReel,
    chat_id: base.linkSipho,
    sender_id: base.sipho,
    kind: 'text',
    body: '🎬 Reel',
    post_id: base.reelJohan,
    shared_reel: true,
    created_at: at(16, '08:10'),
    read_at: at(16, '08:12'),
  },
  {
    id: ids.goneReel,
    chat_id: base.linkSipho,
    sender_id: base.thandi,
    kind: 'text',
    body: '🎬 Reel',
    post_id: null,
    shared_reel: true,
    created_at: at(16, '08:20'),
  },
];

export const tables = {
  'auth.users': users,
  profiles,
  clients,
  posts,
  post_comments,
  post_likes,
  messages,
};

// The workout video a video state gives Thandi's first workout (workouts.video_path).
const VIDEO = `${base.thandi}/${id(0x501)}.mp4`;

export const storage = {
  [`posts/${base.johan}/${ids.storyJohan}.png`]: { file: 'story.png' },
  [`posts/${base.layla}/${ids.storyLayla}.png`]: { file: 'story.png' },
  [`posts/${ids.nameless}/${ids.storyNameless}.png`]: { file: 'story.png' },
  [`posts/${base.sipho}/${ids.storySipho}.png`]: { file: 'story.png' },
  [`posts/${base.sipho}/${ids.reelSipho}.mp4`]: { file: 'reel.webm', type: 'video/webm' },
  [`workout-videos/${VIDEO}`]: { file: 'reel.webm', type: 'video/webm' },
};

// ---------- The server answering otherwise ----------

// Answers `fn` with what the base fixture's handler answers, changed by `change`: the hook runs before the handler
// (fake/postgrest.mjs), and a thrown Refusal with status 200 is sent as the function's result (fake/server.mjs).
function reshaped(fn, change) {
  return {
    rpc(name, args, req) {
      if (name === fn) throw new Refusal(200, change(baseRpc[fn](args, req.ctx)));
    },
  };
}

// Answers these functions with these results.
function answers(map) {
  return {
    rpc(fn) {
      if (Object.hasOwn(map, fn)) throw new Refusal(200, map[fn]);
    },
  };
}

// Counts the apps show compact (design-worldwide 4.4): 1,234 likes ("1.2K") and 12,345 comments ("12K").
const bigCounts = reshaped('reels_by_ids', (rows) => rows.map((r) => ({ ...r, like_count: 1234, comment_count: 12345, liked_by_me: true })));

// The owner signed in (my_account_status, 20261015090000_owner_centre.sql): Remove, Suspend and the Owner centre,
// with nothing in the owner's inbox (owner_badge, 20261016200000_speed_reels_badge_indexes.sql).
const owner = answers({
  my_account_status: { status: 'active', owner: true, contact: 'support@getvoltrix.app' },
  owner_badge: { open_reports: 0, urgent_reports: 0 },
});

// A reel that can't be shared any more (messages_check_shared_reel, 20261008190000_comments_shares_story_likes.sql).
const cantShare = {
  write(table, row, req) {
    if (table === 'messages' && row.post_id) req.ctx.refuse('reelCantShared', { code: '42501', status: 403 });
  },
  expectConsole: [/status of 403/],
};

// Too many reports today (report_content, 20261015090000_owner_centre.sql).
const tooManyReports = {
  rpc(fn, _args, req) {
    if (fn === 'report_content') req.ctx.refuse('sentLotReportsToday');
  },
  expectConsole: [/status of 400/],
};

// A database from before report_person.
const noReportPerson = {
  rpc(fn, args, req) {
    if (fn !== 'report_person') return;
    const names = Object.keys(args).sort().join(', ');
    req.ctx.fail(404, {
      code: 'PGRST202',
      message: `Could not find the function public.report_person(${names}) in the schema cache`,
    });
  },
  expectConsole: [/status of 404/],
};

// A video the base fixture does not have, set before the server answers. In Voltrix Coach on the second exercise of
// Thandi's first workout (Push-up: a short name, so its row in the Videos sheet fits at 360 px beside Replace and
// Remove), in Voltrix on that workout itself (the plan's workout page).
function videoOn(app) {
  const set = (ctx) => {
    if (app === 'coach') {
      const item = ctx.db.rows('workout_exercises').find((w) => w.workout_id === base.workoutA && w.position === 1);
      if (item) item.video_path = VIDEO;
    } else {
      const workout = ctx.db.rows('workouts').find((w) => w.id === base.workoutA);
      if (workout) workout.video_path = VIDEO;
    }
  };
  return {
    table(req) {
      set(req.ctx);
    },
    rpc(_fn, _args, req) {
      set(req.ctx);
    },
  };
}

const FAILED = /Failed to load resource: net::ERR_FAILED/;
const failing = (match) => ({ ...unreachable(match), expectConsole: [FAILED] });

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

const byId = (page, testId) => page.locator(`[data-testid="${testId}"]`).first();

// The icons steps press by (@expo/vector-icons glyphmaps/Ionicons.json).
const GLYPHS = {
  comments: 0xf215, // chatbubble-outline
  share: 0xf48e, // paper-plane-outline
  more: 0xf2ce, // ellipsis-horizontal
  flag: 0xf311, // flag-outline: Report
  block: 0xf35c, // hand-left-outline: Block
  trash: 0xf5f6, // trash-outline: Delete, Remove
  heart: 0xf36a, // heart: the likes on one's own story
  link: 0xf3b9, // link-outline: Copy link
  videos: 0xf611, // videocam-outline: a workout's videos
  play: 0xf4c6, // play
};
const glyph = (icon) => String.fromCodePoint(GLYPHS[icon]);

// The button in `scope` that shows this icon.
const withIcon = (scope, icon) => scope.locator('[role="button"]').filter({ hasText: glyph(icon) }).first();

async function press(page, locator, what) {
  if (!(await shows(locator))) return complain(page, `social: no ${what} to press`);
  await locator.click().catch((e) => complain(page, `social: ${what} could not be pressed: ${e.message.split('\n')[0]}`));
}

async function typeIn(page, locator, text, what) {
  if (!(await shows(locator))) return complain(page, `social: no ${what} to type in`);
  await locator.fill(text).catch((e) => complain(page, `social: could not type in ${what}: ${e.message.split('\n')[0]}`));
}

async function waitFor(page, locator, what) {
  if (!(await shows(locator))) await complain(page, `social: ${what} never showed`);
}

// The sheet open on top (components/sheet.tsx, or the comments sheet, which is a dialog of its own).
const sheet = (page) => page.locator('[role="dialog"][aria-modal="true"]').last();

// A dialog the app raised (window.confirm on the web; the harness answers No and records it).
async function dialogShown(page, s, what) {
  for (let i = 0; i < 100; i += 1) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `social: no dialog ${what}`);
}

// The reel on screen (components/reel-view.tsx) and its buttons.
const reelView = (page) => page.locator('[data-testid="reel-view"]').first();
const reelButton = (page, icon, what) => press(page, withIcon(reelView(page), icon), what);

// The comments sheet, open with its comments loaded.
async function openComments(page, { loaded = true } = {}) {
  await reelButton(page, 'comments', 'Comments button');
  if (loaded) await waitFor(page, page.getByText(COMMENTS.lerato, { exact: true }).first(), 'the comments');
}

// A comment's "..." (its row is the nearest element around its text that holds the "..." icon).
async function commentOptions(page, body) {
  const text = page.getByText(body, { exact: true }).first();
  if (!(await shows(text))) return complain(page, `social: no comment "${body}"`);
  const row = text.locator(`xpath=ancestor::div[contains(., "${glyph('more')}")][1]`);
  await press(page, withIcon(row, 'more'), `options of the comment "${body}"`);
}

const composer = (page) => page.locator('textarea').first();

// The "..." of the reel or story on screen, then one of its rows.
async function menu(page, icon, what) {
  const scope = (await reelView(page).count()) ? reelView(page) : page;
  await press(page, withIcon(scope, 'more'), 'More options');
  if (icon) await press(page, withIcon(sheet(page), icon), what);
}

// The report form (components/report-sheet.tsx): a reason, maybe a note, then Send report.
async function report(page, reason, { note, send = true } = {}) {
  await press(page, byId(page, `report-reason-${reason}`), `the reason ${reason}`);
  if (note) await typeIn(page, byId(page, 'report-note'), note, 'the note');
  if (!send) return;
  await press(page, byId(page, 'report-send'), 'Send report');
  await waitFor(page, byId(page, 'report-thanks'), 'the thanks');
}

// A phone outside South Africa: the zone the report form reads (lib/zones.ts deviceZone) is London's.
async function inLondon(page) {
  await page.evaluate(() => {
    const Original = Intl.DateTimeFormat;
    function DateTimeFormat(...args) {
      const format = new Original(...args);
      const options = format.resolvedOptions.bind(format);
      Object.defineProperty(format, 'resolvedOptions', { value: () => ({ ...options(), timeZone: 'Europe/London' }) });
      return format;
    }
    DateTimeFormat.prototype = Original.prototype;
    DateTimeFormat.supportedLocalesOf = Original.supportedLocalesOf;
    Intl.DateTimeFormat = DateTimeFormat;
  });
}

// ---------- The states ----------

const SIDES = {
  coach: {
    as: people.thandi,
    theirReel: base.reelJohan, // Johan's
    ownReel: base.reel, // Thandi's, with the comments
    ownStory: base.thandi, // /stories/<author>
    theirStory: base.johan,
    chatWith: 'Sipho Ndlovu', // a chat in the share sheet
    deletable: COMMENTS.lerato, // anyone's comment on her own reel
    workout: { route: '(app)/workouts/[id].tsx', path: `/workouts/${base.workoutA}` },
  },
  client: {
    as: people.sipho,
    theirReel: base.reel, // Thandi's, with the comments
    ownReel: ids.reelSipho,
    ownStory: base.sipho,
    theirStory: base.thandi,
    chatWith: 'Thandi Mokoena',
    deletable: COMMENTS.sipho, // his own comment
    workout: { route: '(app)/workouts/[id].tsx', path: `/workouts/${base.planItemA}` },
  },
};

export function socialStates(app) {
  const side = SIDES[app];
  const fixtures = ['shared-social'];
  const reel = (postId, more = {}) => ({ route: '(app)/reel/[id].tsx', path: `/reel/${postId}`, as: side.as, fixtures, masks: ['video'], ...more });
  // The comments are on Thandi's reel in both apps.
  const comments = (more) => reel(base.reel, more);
  const stories = (author, more = {}) => ({ route: '(app)/stories/[author].tsx', path: `/stories/${author}`, as: side.as, fixtures, masks: [STORY_BARS], ...more });
  const chat = (more = {}) => ({ route: '(app)/chat/[id].tsx', path: `/chat/${base.linkSipho}`, as: side.as, fixtures, ...more });
  const shareSheet = async (page) => {
    await reelButton(page, 'share', 'Share button');
    await waitFor(page, sheet(page), 'the share sheet');
  };
  const sendTo = (page) => press(page, sheet(page).locator(`[role="button"][aria-label*="${side.chatWith}"]`).first(), `Send to ${side.chatWith}`);
  // The person menu of the chat (app/(app)/chat/[id].tsx: the "..." in its header).
  const personMenu = (page) => press(page, byId(page, 'chat-more'), 'the chat menu');

  return [
    // A reel (components/reel-view.tsx): counts in the thousands, compact; one's own reel.
    { name: 'social-reel-counts', ...reel(side.theirReel, { hooks: bigCounts }) },
    { name: 'social-reel-mine', ...reel(side.ownReel) },

    // The comments sheet (components/comments-sheet.tsx): the comments; none yet; not loaded; the letters left near
    // the limit (many, then one); a comment that did not post; a comment's options, Delete and Block asked first;
    // reporting a comment, and the thanks; the owner's options.
    { name: 'social-comments', ...comments(), act: (page) => openComments(page) },
    { name: 'social-comments-empty', ...reel(base.reelJohan), act: (page) => openComments(page, { loaded: false }) },
    {
      name: 'social-comments-failed',
      ...comments({ hooks: failing((method, path) => path === '/rest/v1/rpc/post_comments_for') }),
      act: (page) => openComments(page, { loaded: false }),
    },
    {
      name: 'social-comments-counter',
      ...comments(),
      act: async (page) => {
        await openComments(page);
        await typeIn(page, composer(page), 'Strong knees, strong life. '.repeat(20).slice(0, 470), 'the comment box');
      },
    },
    {
      name: 'social-comments-counter-one',
      ...comments(),
      act: async (page) => {
        await openComments(page);
        await typeIn(page, composer(page), 'Strong knees, strong life. '.repeat(20).slice(0, 499), 'the comment box');
      },
    },
    {
      name: 'social-comments-unsent',
      ...comments({ hooks: failing((method, path) => method === 'POST' && path === '/rest/v1/post_comments') }),
      act: async (page) => {
        await openComments(page);
        await typeIn(page, composer(page), 'See you at the park.', 'the comment box');
        await composer(page).press('Enter').catch(() => {});
      },
    },
    {
      name: 'social-comments-options',
      ...comments(),
      act: async (page) => {
        await openComments(page);
        await commentOptions(page, COMMENTS.layla);
      },
    },
    {
      name: 'social-comments-delete',
      ...comments(),
      act: async (page, s) => {
        await openComments(page);
        await commentOptions(page, side.deletable);
        await press(page, withIcon(sheet(page), 'trash'), 'Delete comment');
        await dialogShown(page, s, 'asking to delete the comment');
      },
    },
    {
      name: 'social-comments-block',
      ...comments(),
      act: async (page, s) => {
        await openComments(page);
        await commentOptions(page, COMMENTS.nameless);
        await press(page, withIcon(sheet(page), 'block'), 'Block');
        await dialogShown(page, s, 'asking to block');
      },
    },
    {
      name: 'social-comments-report',
      ...comments(),
      act: async (page) => {
        await openComments(page);
        await commentOptions(page, COMMENTS.lerato);
        await press(page, withIcon(sheet(page), 'flag'), 'Report comment');
        await report(page, 'harassment', { send: false });
      },
    },
    {
      name: 'social-comments-reported',
      ...comments(),
      act: async (page) => {
        await openComments(page);
        await commentOptions(page, COMMENTS.lerato);
        await press(page, withIcon(sheet(page), 'flag'), 'Report comment');
        await report(page, 'spam');
      },
    },
    {
      name: 'social-comments-owner',
      ...comments({ hooks: owner }),
      act: async (page) => {
        await openComments(page);
        await commentOptions(page, COMMENTS.lerato);
        await waitFor(page, byId(page, 'comment-menu-owner'), "the owner's options");
      },
    },

    // The "..." of a reel or story (components/post-menu.tsx): Block and Delete asked first; the owner's rows.
    {
      name: 'social-menu-block',
      ...reel(side.theirReel),
      act: async (page, s) => {
        await menu(page, 'block', 'Block');
        await dialogShown(page, s, 'asking to block');
      },
    },
    {
      name: 'social-menu-delete',
      ...reel(side.ownReel),
      act: async (page, s) => {
        await menu(page, 'trash', 'Delete');
        await dialogShown(page, s, 'asking to delete the reel');
      },
    },
    {
      name: 'social-menu-owner',
      ...reel(side.theirReel, { hooks: owner }),
      act: async (page) => {
        await menu(page);
        await waitFor(page, byId(page, 'post-menu-owner'), "the owner's rows");
      },
    },
    {
      name: 'social-story-block',
      ...stories(side.theirStory),
      act: async (page, s) => {
        await menu(page, 'block', 'Block');
        await dialogShown(page, s, 'asking to block');
      },
    },
    {
      name: 'social-story-delete',
      ...stories(side.ownStory),
      act: async (page, s) => {
        await menu(page, 'trash', 'Delete');
        await dialogShown(page, s, 'asking to delete the story');
      },
    },

    // Reporting a reel or story (components/report-sheet.tsx): a reason chosen and a note; the thanks; the thanks
    // after an urgent reason, and after self-harm, in South Africa and elsewhere; the report did not send, or was
    // refused; Block from the thanks.
    {
      name: 'social-report',
      ...reel(side.theirReel),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'harassment', { note: 'Rude remarks under every reel.', send: false });
      },
    },
    {
      name: 'social-report-thanks',
      ...reel(side.theirReel),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'spam');
      },
    },
    {
      name: 'social-report-urgent',
      ...reel(side.theirReel),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'threat');
      },
    },
    {
      name: 'social-report-self-harm',
      ...reel(side.theirReel),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'self_harm');
        await waitFor(page, byId(page, 'report-helpline'), 'Find a helpline');
      },
    },
    {
      name: 'social-report-elsewhere',
      ...reel(side.theirReel),
      act: async (page) => {
        await inLondon(page);
        await menu(page, 'flag', 'Report');
        await report(page, 'self_harm');
      },
    },
    {
      name: 'social-report-failed',
      ...reel(side.theirReel, { hooks: failing((method, path) => path === '/rest/v1/rpc/report_content') }),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'spam', { send: false });
        await press(page, byId(page, 'report-send'), 'Send report');
        await waitFor(page, byId(page, 'report-error'), 'the error');
      },
    },
    {
      name: 'social-report-refused',
      ...reel(side.theirReel, { hooks: tooManyReports }),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'spam', { send: false });
        await press(page, byId(page, 'report-send'), 'Send report');
        await waitFor(page, byId(page, 'report-error'), 'the error');
      },
    },
    {
      name: 'social-report-block',
      ...reel(side.theirReel),
      act: async (page, s) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'spam');
        await press(page, byId(page, 'report-block'), 'Block');
        await dialogShown(page, s, 'asking to block');
      },
    },
    {
      name: 'social-report-story',
      ...stories(side.theirStory),
      act: async (page) => {
        await menu(page, 'flag', 'Report');
        await report(page, 'spam');
      },
    },

    // The person menu of a chat (components/report-sheet.tsx PersonMenu): the menu; reporting the person, and the
    // thanks; the owner's row; a database without report_person.
    { name: 'social-person-menu', ...chat(), act: (page) => personMenu(page) },
    {
      name: 'social-person-report',
      ...chat(),
      act: async (page) => {
        await personMenu(page);
        await press(page, byId(page, 'person-menu-report'), 'Report');
        await report(page, 'inappropriate', { send: false });
      },
    },
    {
      name: 'social-person-thanks',
      ...chat(),
      act: async (page) => {
        await personMenu(page);
        await press(page, byId(page, 'person-menu-report'), 'Report');
        await report(page, 'inappropriate');
      },
    },
    {
      name: 'social-person-owner',
      ...chat({ hooks: owner }),
      act: async (page) => {
        await personMenu(page);
        await waitFor(page, byId(page, 'person-menu-owner'), "the owner's row");
      },
    },
    {
      name: 'social-person-not-ready',
      ...chat({ hooks: noReportPerson }),
      act: async (page) => {
        await personMenu(page);
        await press(page, byId(page, 'person-menu-report'), 'Report');
        await report(page, 'spam', { send: false });
        await press(page, byId(page, 'report-send'), 'Send report');
        await waitFor(page, byId(page, 'report-error'), 'the error');
      },
    },

    // Who liked one's own story (components/likers-sheet.tsx): the list; nobody yet; not loaded.
    {
      name: 'social-likers',
      ...stories(side.ownStory),
      act: async (page) => {
        await press(page, withIcon(page, 'heart'), 'the likes');
        await waitFor(page, sheet(page), 'the likes sheet');
      },
    },
    {
      name: 'social-likers-empty',
      ...stories(side.ownStory, { hooks: answers({ post_likers: [] }) }),
      act: (page) => press(page, withIcon(page, 'heart'), 'the likes'),
    },
    {
      name: 'social-likers-failed',
      ...stories(side.ownStory, { hooks: failing((method, path) => path === '/rest/v1/rpc/post_likers') }),
      act: (page) => press(page, withIcon(page, 'heart'), 'the likes'),
    },

    // The stories at the top of Home (components/stories-row.tsx): one's own, someone's not seen yet, Layla's seen,
    // and one by someone with no name.
    {
      name: 'social-stories',
      route: '(app)/(tabs)/index.tsx',
      path: '/',
      as: side.as,
      fixtures,
      storage: { 'valtrix.seenStories': JSON.stringify([ids.storyLayla]) },
    },

    // A reel sent in a chat, and one deleted since (components/reel-card.tsx).
    { name: 'social-reel-card', ...chat() },

    // Sharing a reel (components/share-sheet.tsx, lib/share-reel.ts): the chats and Copy link; sent; a reel that
    // can't be shared; not sent; the link copied, or not; no chats yet; the chats not loaded.
    { name: 'social-share', ...reel(side.theirReel), act: (page) => shareSheet(page) },
    {
      name: 'social-share-sent',
      ...reel(side.theirReel),
      act: async (page) => {
        await shareSheet(page);
        await sendTo(page);
      },
    },
    {
      name: 'social-share-refused',
      ...reel(side.theirReel, { hooks: cantShare }),
      act: async (page) => {
        await shareSheet(page);
        await sendTo(page);
      },
    },
    {
      name: 'social-share-failed',
      ...reel(side.theirReel, { hooks: failing((method, path) => method === 'POST' && path === '/rest/v1/messages') }),
      act: async (page) => {
        await shareSheet(page);
        await sendTo(page);
      },
    },
    {
      name: 'social-share-copied',
      ...reel(side.theirReel),
      act: async (page) => {
        await shareSheet(page);
        await press(page, withIcon(sheet(page), 'link'), 'Copy link');
      },
    },
    {
      name: 'social-share-copy-failed',
      ...reel(side.theirReel),
      act: async (page) => {
        // A browser that won't copy (expo-clipboard tries navigator.clipboard, then the copy command).
        await page.evaluate(() => {
          if (navigator.clipboard) navigator.clipboard.writeText = () => Promise.reject(new Error('Not allowed'));
          document.execCommand = () => {
            throw new Error('Not allowed');
          };
        });
        await shareSheet(page);
        await press(page, withIcon(sheet(page), 'link'), 'Copy link');
      },
    },
    { name: 'social-share-no-chats', ...reel(side.theirReel, { hooks: answers({ my_chats: [] }) }), act: (page) => shareSheet(page) },
    {
      name: 'social-share-chats-failed',
      ...reel(side.theirReel, { hooks: failing((method, path) => path === '/rest/v1/rpc/my_chats') }),
      act: (page) => shareSheet(page),
    },

    // A workout video full screen (components/video-viewer.tsx): playing, and a video that can't be loaded.
    {
      name: 'social-video',
      ...side.workout,
      as: side.as,
      fixtures,
      hooks: videoOn(app),
      masks: ['video'],
      act: async (page) => {
        await openVideo(app, page);
        await waitFor(page, page.locator('video').first(), 'the video');
      },
    },
    {
      name: 'social-video-failed',
      ...side.workout,
      as: side.as,
      fixtures,
      hooks: {
        ...videoOn(app),
        ...unreachable((method, path) => path.startsWith('/storage/v1/object/sign/workout-videos/')),
        expectConsole: [FAILED],
      },
      act: (page) => openVideo(app, page),
    },
  ];
}

// The video: in Voltrix Coach in the workout's Videos sheet (app/(app)/workouts/[id].tsx), in Voltrix on the plan's
// workout page (components/plan-video.tsx), whose Start workout button also shows the play icon.
async function openVideo(app, page) {
  if (app === 'coach') {
    await press(page, withIcon(page, 'videos'), 'Videos');
    await press(page, withIcon(sheet(page), 'play'), 'the workout video');
  } else {
    const play = page.locator('[role="button"]:not([data-testid="start-workout"])').filter({ hasText: glyph('play') }).first();
    await press(page, play, 'the workout video');
  }
}
