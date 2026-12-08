// Chat, calls and the chat list in both apps (PLAN X3; design-worldwide 6.4, 7.8, 7.9): what their states need
// beyond the base fixture, the steps that bring each state about, and the states themselves (chatStates(app), which
// e2e/screens/<app>/chat.mjs export). The same screens and steps in both apps: Thandi's side in Voltrix Coach,
// Sipho's in Voltrix.
//
// - People and chats: three more of Thandi's clients (Andile, Naledi, Nandi), her chat with Ayesha (suspended, base),
//   and three more trainers for Sipho: Zola, Mpho (suspended) and a trainer who never gave a name, whom the server
//   calls "Your trainer" (a stand-in word, design-worldwide 7.8). Thandi has seven chats and Sipho five, so each chat
//   list shows its search box (components/chat-list.tsx SEARCH_FROM). The names fit the chat header at 360 px, which
//   cuts a longer one short today (e2e/known.json has Thandi's and Sipho's).
// - Messages: in each app, one chat of calls (every kind of call line, over the days that give each kind of day
//   heading: Thandi and Andile; Sipho and Thandi) and one of everything else a chat shows (texts both ways, read and
//   sent, photos with and without a caption, a reel and a reel no longer there, a message from last year: Thandi and
//   Naledi; Sipho and Zola). The last message of each chat gives the chat list a preview of each kind, and Nandi's
//   hundred unread messages its "99+".
// - Calls: no call rings at the start of a state. A state rings one by adding its row and sending the database's
//   `call` broadcast (announce_call, 20261008150000_chat_and_calls.sql) to the person's inbox, as the database does;
//   the calls a state starts get their answers from `callAnswers()`, a hook that answers start_call and update_call as
//   the database does (call_payload; update_call of 20261016220000_hang_up_ends_answered_call.sql), with the row it
//   writes. The call page (lib/call-page.ts) runs in an iframe whose camera and microphone never answer
//   (`quietMedia`), and the states send what the page would (media, connected, dropped) themselves.
// - Time: a state that ends a call (the screen closes 0.6 to 3.5 s later) holds the page's clock just before the
//   recording moment (lib/harness.mjs RECORD_AFTER_MS) and ends it then, so every run records the words, not the
//   screen under them; a connected call connects at 15 s, so its timer reads 0:05.
//
// A step never throws: an element that never shows is reported on the page's console, so the sweep's console check
// fails that state with the reason, and the same states open on the train base for the English diff.
import { unreachable } from '../lib/hooks.mjs';
import { CLOCK, Refusal } from '../fake/server.mjs';
import { ids as base, people } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'shared-chat';

const PREFIX = 'c4a7';
const id = (n) => fixtureId(PREFIX, n);

// ---------- People and chats ----------

export const ids = {
  andile: id(0x11), // Thandi's client: the chat of calls
  naledi: id(0x12), // Thandi's client: the chat of everything else
  nandi: id(0x13), // Thandi's client: a hundred messages Thandi has not read
  noName: id(0x14), // a trainer with no name and no business name: "Your trainer" to the server
  zola: id(0x15), // Sipho's trainer: the chat of everything else in Voltrix
  mpho: id(0x16), // Sipho's trainer, suspended
  linkAndile: id(0x101),
  linkNaledi: id(0x102),
  linkNandi: id(0x103),
  linkAyesha: id(0x104), // Thandi and Ayesha, who is suspended
  linkMphoSipho: id(0x105), // Mpho, who is suspended, and Sipho
  linkNoNameSipho: id(0x106), // the trainer with no name and Sipho
  linkZolaSipho: id(0x107), // Zola and Sipho: the chat of everything else in Voltrix
  ban: id(0x201), // Mpho's suspension
  goneReel: id(0x9ff), // a reel deleted since it was sent
};

const at = (day, time, month = '2026-11') => new Date(`${month}-${String(day).padStart(2, '0')}T${time}+02:00`).toISOString();

const user = (key, email, meta) => ({ id: ids[key], email, raw_user_meta_data: meta, created_at: '2026-10-28T08:00:00.000Z' });

const clientProfile = (key, fullName) => ({
  id: ids[key],
  role: 'client',
  full_name: fullName,
  created_at: '2026-10-28T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  terms_version: '2026-10-11',
  terms_accepted_at: '2026-10-28T08:00:00.000Z',
});

const link = (key, fields) => ({
  id: ids[key],
  trainer_id: base.thandi,
  status: 'active',
  created_at: '2026-10-28T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-10-28T08:00:00.000Z',
  invite_status: 'joined',
  invite_answered_at: '2026-10-28T09:00:00.000Z',
  self_booking: true,
  ...fields,
});

// ---------- Messages ----------

let next = 0x1000;
const rowId = () => id(next++);

// A call and the message the database writes for it when it ends (finish_call: read at once when it was ended or
// declined, unread otherwise), between `me` and `them` in `chat`. `from`: who called. `talk`: seconds talked, for an
// ended call.
function call(chat, me, them, { from, video = false, status, day, time, talk }) {
  const caller = from === 'me' ? me : them;
  const callee = from === 'me' ? them : me;
  const created = at(day, time);
  const answered = talk !== undefined ? new Date(Date.parse(created) + 10_000).toISOString() : null;
  const ended = status === 'accepted' ? null : new Date(Date.parse(answered ?? created) + (talk ?? 30) * 1000).toISOString();
  const row = { id: rowId(), chat_id: chat, caller_id: caller, callee_id: callee, video, status, created_at: created, answered_at: answered, ended_at: ended };
  const message = {
    id: rowId(),
    chat_id: chat,
    sender_id: caller,
    kind: 'call',
    call_id: row.id,
    created_at: ended ?? created,
    read_at: ['ended', 'declined'].includes(status) ? ended : null,
  };
  return { row, message };
}

// Every line a call can leave in a chat (lib/chat.ts callLabel), from the side of `me`, over a Thursday, yesterday
// and this morning.
function callChat(chat, me, them) {
  const list = [
    { from: 'me', status: 'ended', talk: 245, day: 12, time: '17:00:00' }, // Voice call · 4:05
    { from: 'me', video: true, status: 'declined', day: 12, time: '18:00:00' }, // Video call declined
    { from: 'me', status: 'busy', day: 15, time: '09:00:00' }, // Voice call · on another call
    { from: 'me', video: true, status: 'cancelled', day: 15, time: '09:05:00' }, // Cancelled video call
    { from: 'me', status: 'missed', day: 15, time: '10:00:00' }, // Voice call · no answer
    { from: 'them', video: true, status: 'ended', talk: 3723, day: 15, time: '12:00:00' }, // Video call · 1:02:03
    { from: 'them', status: 'busy', day: 15, time: '18:00:00' }, // Missed voice call
    { from: 'them', status: 'cancelled', day: 16, time: '08:30:00' }, // Missed voice call
    { from: 'them', video: true, status: 'missed', day: 16, time: '08:40:00' }, // Missed video call
  ].map((c) => call(chat, me, them, c));
  return { calls: list.map((c) => c.row), messages: list.map((c) => c.message) };
}

const photoPath = (chat, message) => `${chat}/${message}.jpg`;

// The chat of everything else, from the side of `me`: last year, earlier this month, three days ago (a reel, and one
// deleted since), yesterday (a photo with its caption, a reply) and this morning (a photo with no caption; in Voltrix
// Coach a reply not read yet after it).
function threadChat(chat, me, them, { lastFromMe }) {
  const text = (from, body, when, read = true) => ({
    id: rowId(),
    chat_id: chat,
    sender_id: from,
    kind: 'text',
    body,
    created_at: when,
    read_at: read ? new Date(Date.parse(when) + 60_000).toISOString() : null,
  });
  const reel = (post, when) => ({ ...text(me, '🎬 Reel', when), post_id: post, shared_reel: true });
  const photo = (from, caption, when, read = true) => {
    const row = text(from, caption, when, read);
    return { ...row, kind: 'image', media_path: photoPath(chat, row.id) };
  };
  const list = [
    text(them, 'Happy holidays! See you in January.', at(20, '10:00:00', '2025-12')),
    text(me, 'Your program for November is ready.', at(2, '08:00:00')),
    reel(base.reel, at(13, '07:00:00')),
    reel(ids.goneReel, at(13, '07:05:00')),
    photo(them, 'My new running shoes', at(15, '18:00:00')),
    text(me, 'Love them! Wear them on Saturday.', at(15, '18:01:00')),
    photo(them, null, at(16, '07:30:00'), false),
  ];
  if (lastFromMe) list.push(text(me, 'Bring them today.', at(16, '08:50:00'), false));
  return list;
}

const andile = callChat(ids.linkAndile, base.thandi, ids.andile);
const sipho = callChat(base.linkSipho, base.sipho, base.thandi);
const naledi = threadChat(ids.linkNaledi, base.thandi, ids.naledi, { lastFromMe: true });
const zola = threadChat(ids.linkZolaSipho, base.sipho, ids.zola, { lastFromMe: false });

// A hundred messages from Nandi this morning, none read yet.
const NANDI = ['Morning!', 'Are you free on Saturday?', 'I can do 7 or 8.', 'My knee feels better.', 'See you soon.'];
const nandi = Array.from({ length: 100 }, (_, i) => ({
  id: rowId(),
  chat_id: ids.linkNandi,
  sender_id: ids.nandi,
  kind: 'text',
  body: NANDI[i % NANDI.length],
  created_at: new Date(Date.parse(at(16, '06:00:00')) + i * 30_000).toISOString(),
}));

const ayesha = [
  { id: rowId(), chat_id: ids.linkAyesha, sender_id: base.ayesha, kind: 'text', body: 'Thanks for today!', created_at: at(13, '10:00:00'), read_at: at(13, '10:30:00') },
  { id: rowId(), chat_id: ids.linkAyesha, sender_id: base.thandi, kind: 'text', body: '🎬 Reel', post_id: base.reel, shared_reel: true, created_at: at(13, '11:00:00') },
  // Not the shared reel last: in ar-XB the bidi check (e2e/checks/bidi.mjs) would read the list's own words for it,
  // shared.chat.preview.reel ("🎬 Reel"), as this row's body, a typed value outside an isolate. The words are
  // checked against the database's in tests/stand-ins.test.ts.
  { id: rowId(), chat_id: ids.linkAyesha, sender_id: base.ayesha, kind: 'text', body: 'Love this one!', created_at: at(13, '11:20:00'), read_at: at(13, '11:30:00') },
];

const mphoPhoto = rowId();
const mpho = [
  { id: mphoPhoto, chat_id: ids.linkMphoSipho, sender_id: base.sipho, kind: 'image', body: 'Here is my form', media_path: photoPath(ids.linkMphoSipho, mphoPhoto), created_at: at(14, '09:00:00') },
];

const trainerProfile = (key, fields) => ({
  id: ids[key],
  role: 'trainer',
  created_at: '2026-10-28T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  country: 'ZA',
  currency: 'ZAR',
  session_price_cents: 40000,
  time_zone: 'Africa/Johannesburg',
  trial_ends_at: '2026-11-11T08:00:00.000Z',
  subscription_status: 'active',
  subscription_expires_at: '2026-12-28T08:00:00.000Z',
  terms_version: '2026-10-11',
  terms_accepted_at: '2026-10-28T08:00:00.000Z',
  ...fields,
});

export const tables = {
  'auth.users': [
    user('andile', 'andile@example.com', { full_name: 'Andile Nkosi', role: 'client' }),
    user('naledi', 'naledi@example.com', { full_name: 'Naledi Dube', role: 'client' }),
    user('nandi', 'nandi@example.com', { full_name: 'Nandi Mahlangu', role: 'client' }),
    user('noName', 'coach.nn@example.com', { role: 'trainer' }),
    user('zola', 'zola@example.com', { full_name: 'Zola Dube', role: 'trainer' }),
    user('mpho', 'mpho@example.com', { full_name: 'Mpho Sono', role: 'trainer' }),
  ],
  profiles: [
    clientProfile('andile', 'Andile Nkosi'),
    clientProfile('naledi', 'Naledi Dube'),
    clientProfile('nandi', 'Nandi Mahlangu'),
    trainerProfile('noName', { full_name: null, business_name: null }),
    trainerProfile('zola', { full_name: 'Zola Dube', business_name: 'Zola Runs' }),
    trainerProfile('mpho', { full_name: 'Mpho Sono', business_name: 'Mpho PT' }),
  ],
  clients: [
    link('linkAndile', { first_name: 'Andile', last_name: 'Nkosi', email: 'andile@example.com', user_id: ids.andile, last_user_id: ids.andile }),
    link('linkNaledi', { first_name: 'Naledi', last_name: 'Dube', email: 'naledi@example.com', user_id: ids.naledi, last_user_id: ids.naledi }),
    link('linkNandi', { first_name: 'Nandi', last_name: 'Mahlangu', email: 'nandi@example.com', user_id: ids.nandi, last_user_id: ids.nandi }),
    link('linkAyesha', { first_name: 'Ayesha', last_name: null, email: people.ayesha, user_id: base.ayesha, last_user_id: base.ayesha }),
    link('linkMphoSipho', { trainer_id: ids.mpho, first_name: 'Sipho', last_name: 'Ndlovu', email: people.sipho, user_id: base.sipho, last_user_id: base.sipho }),
    link('linkNoNameSipho', { trainer_id: ids.noName, first_name: 'Sipho', last_name: 'Ndlovu', email: people.sipho, user_id: base.sipho, last_user_id: base.sipho }),
    link('linkZolaSipho', { trainer_id: ids.zola, first_name: 'Sipho', last_name: 'Ndlovu', email: people.sipho, user_id: base.sipho, last_user_id: base.sipho }),
  ],
  calls: [...andile.calls, ...sipho.calls],
  messages: [...andile.messages, ...sipho.messages, ...naledi, ...zola, ...nandi, ...ayesha, ...mpho],
  // Mpho is suspended for a week, as Ruan is in the base fixtures.
  'private.account_bans': [
    { id: ids.ban, person_id: ids.mpho, until: '2026-11-21T10:00:00.000Z', reason_code: 'harassment', reason: 'Repeated rude messages to other people.', created_at: '2026-11-14T10:00:00.000Z' },
  ],
};

// The photos sent in the chats (the chat bucket, lib/chat.ts BUCKET).
export const storage = Object.fromEntries(
  [...naledi, ...zola, ...mpho].filter((m) => m.media_path).map((m) => [`chat/${m.media_path}`, { file: 'story.png' }]),
);

// ---------- The two sides ----------

// Who the person is in each app, the chats each state opens, and who is on the other end of each.
const SIDES = {
  coach: {
    as: people.thandi,
    me: base.thandi,
    role: 'trainer',
    list: { route: '(app)/(tabs)/messages.tsx', path: '/messages' },
    calls: { chat: ids.linkAndile, them: ids.andile },
    thread: { chat: ids.linkNaledi, ownText: 'Love them! Wear them on Saturday.', photoCaption: 'My new running shoes' },
    empty: { chat: base.linkLayla, as: people.thandi },
    paused: ids.linkAyesha,
    search: 'nal',
  },
  client: {
    as: people.sipho,
    me: base.sipho,
    role: 'client',
    list: { route: '(app)/(tabs)/chats.tsx', path: '/chats' },
    calls: { chat: base.linkSipho, them: base.thandi },
    thread: { chat: ids.linkZolaSipho, ownText: 'Love them! Wear them on Saturday.', photoCaption: 'My new running shoes' },
    empty: { chat: base.linkLayla, as: people.layla },
    paused: ids.linkMphoSipho,
    search: 'zo',
  },
};

// ---------- The server answering calls ----------

// What call_payload() adds to a call row: each person's name as the other sees it, and the role of the person called.
function payload(db, row) {
  const link = db.rows('clients').find((c) => c.id === row.chat_id);
  const profile = (who) => db.rows('profiles').find((p) => p.id === who) ?? {};
  const nameOf = (who) => {
    if (who === link.trainer_id) {
      const p = profile(who);
      return (p.full_name ?? '').trim() || p.business_name || 'Your trainer';
    }
    return [link.first_name, link.last_name].filter(Boolean).join(' ').trim() || profile(who).full_name || 'Client';
  };
  return {
    ...row,
    callee_role: row.callee_id === link.trainer_id ? 'trainer' : 'client',
    caller_name: nameOf(row.caller_id),
    caller_avatar: profile(row.caller_id).avatar_url ?? null,
    callee_name: nameOf(row.callee_id),
    callee_avatar: profile(row.callee_id).avatar_url ?? null,
  };
}

// The id of the call a state starts or rings.
export const CALL = id(0x700);
// A call from the other person that crosses it (older: a smaller id), and the id of a call that is gone.
const CROSSING = id(0x6ff);

// start_call and update_call as the database answers them, before the base fixtures' handlers (which answer an older
// shape, e2e/tools/contract.mjs KNOWN): a hook throws a Refusal with status 200 to answer with its body
// (fake/postgrest.mjs runs `hooks.rpc` first). `start`: 'ringing' (the person called is free), 'busy' (they are on
// another call), or 'yourself' (the database refuses: a chat with oneself).
export function callAnswers({ start = 'ringing' } = {}) {
  return {
    rpc(fn, args, req) {
      const { db, uid } = req.ctx;
      if (fn === 'start_call') {
        if (start === 'yourself') req.ctx.refuse('cantCallYourself', { code: '22023' });
        const link = db.rows('clients').find((c) => c.id === args.p_chat);
        const row = {
          id: CALL,
          chat_id: args.p_chat,
          caller_id: uid,
          callee_id: link.trainer_id === uid ? link.user_id : link.trainer_id,
          video: Boolean(args.p_video),
          status: start === 'busy' ? 'busy' : 'ringing',
          created_at: new Date().toISOString(),
          answered_at: null,
          ended_at: start === 'busy' ? new Date().toISOString() : null,
        };
        db.rows('calls').push(row);
        throw new Refusal(200, payload(db, row));
      }
      if (fn === 'update_call') {
        const row = db.rows('calls').find((c) => c.id === args.p_call && (c.caller_id === uid || c.callee_id === uid));
        if (!row) req.ctx.refuse('generic', { code: '42501', sentence: 'Call not found' });
        const now = new Date().toISOString();
        const finish = (status) => Object.assign(row, { status, ended_at: now });
        const action = args.p_action;
        let answeredHere = false;
        if (action === 'accept' && row.callee_id === uid && row.status === 'ringing') {
          Object.assign(row, { status: 'accepted', answered_at: now });
          answeredHere = true;
        } else if (action === 'decline' && row.callee_id === uid && row.status === 'ringing') finish('declined');
        else if ((action === 'cancel' || action === 'missed') && row.caller_id === uid && row.status === 'ringing') {
          finish(action === 'missed' ? 'missed' : 'cancelled');
        } else if (action === 'cancel' && row.caller_id === uid && row.status === 'accepted') finish('ended');
        else if (action === 'end' && row.status === 'accepted') finish('ended');
        else if (action === 'end' && row.status === 'ringing') finish(row.caller_id === uid ? 'cancelled' : 'declined');
        throw new Refusal(200, action === 'accept' ? { ...payload(db, row), answered_here: answeredHere } : payload(db, row));
      }
    },
  };
}

// The tone a ringing call plays (lib/ring.ts, expo-audio) warns on a phone-sized browser that it cannot set the
// volume there, and a tone stopped before the browser started it rejects its play() (a call that ends as it rings).
const TONE = /expo-audio: Programmatic volume control|The play\(\) request was interrupted by a call to pause\(\)/;
const callHooks = (more = {}) => ({ ...callAnswers(more), expectConsole: [TONE] });
const FAILED = /Failed to load resource: net::ERR_FAILED/;
// A message's delete that never reaches the server.
const noDelete = unreachable((method, path) => method === 'DELETE' && path === '/rest/v1/messages');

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

// The page's clock, held at `ms` after the fixtures' clock: no timer runs until the recording moment, when the
// harness runs the clock on to it (lib/harness.mjs). A page already past that moment is reported.
async function holdAt(page, ms) {
  const target = new Date(CLOCK).getTime() + ms;
  const now = await page.evaluate(() => Date.now());
  if (now >= target) return complain(page, `chat: the page's clock is ${now - target} ms past ${ms} ms`);
  await page.clock.pauseAt(new Date(target));
}

// Runs a held clock on in small steps until `done()` says so, for steps that wait on a timer (a screen that opens
// with setTimeout 0, an animation frame): at most `most` ms of page time.
async function stepUntil(page, done, most = 600) {
  for (let ran = 0; ran <= most; ran += 50) {
    if (await done()) return true;
    await page.clock.runFor(50);
    await page.waitForTimeout(50);
  }
  return done();
}

// Waits until the fake's live connection has `topic` joined (the app subscribes once its screen is up).
async function joined(page, s, topic) {
  for (let i = 0; i < 100; i += 1) {
    if (s.fake.realtime.joined().some((j) => j.topic === topic)) return true;
    await page.waitForTimeout(100);
  }
  await complain(page, `chat: nobody joined ${topic}`);
  return false;
}

// The chat screen's header (app/(app)/chat/[id].tsx): Back, then the video and voice call buttons, then More.
function headerButton(page, n) {
  return byId(page, 'chat-more').locator('xpath=..').locator(':scope > [role="button"]').nth(n);
}

// The message box and the photo button before it.
const messageBox = (page) => page.locator('textarea').first();

// The call screen's round buttons (app/(app)/call.tsx RoundButton), in order, without the More button at the top.
function callButtons(page) {
  return byId(page, 'call-more').locator('xpath=../..').locator('[role="button"]:not([data-testid="call-more"])');
}

async function callButtonsAre(page, count) {
  for (let i = 0; i < 100; i += 1) {
    if ((await callButtons(page).count().catch(() => -1)) === count) return true;
    await page.waitForTimeout(100);
  }
  return false;
}

async function pressCallButton(page, n, what) {
  const button = callButtons(page).nth(n);
  if (await shows(button)) await button.click();
  else await complain(page, `chat: no ${what} button on the call screen`);
}

// ---------- Calls ringing here ----------

// A call to the signed-in person rings: its row, and the database's broadcast to their inbox (chat-live opens the
// call screen over the chat).
async function ringHere(page, s, side, { video = false } = {}) {
  const row = {
    id: CALL,
    chat_id: side.calls.chat,
    caller_id: side.calls.them,
    callee_id: side.me,
    video,
    status: 'ringing',
    created_at: new Date(await page.evaluate(() => Date.now())).toISOString(),
    answered_at: null,
    ended_at: null,
  };
  s.fake.db.rows('calls').push(row);
  if (!(await joined(page, s, `inbox:${side.me}`))) return null;
  s.fake.realtime.broadcast(`inbox:${side.me}`, 'call', payload(s.fake.db, row));
  if (!(await shows(byId(page, 'call-more'))) || !(await callButtonsAre(page, 2))) await complain(page, 'chat: the call never rang');
  return row;
}

// The call changed in the database (answered on another device, cancelled by the caller...): its broadcast.
function callChanged(s, side, row, fields) {
  Object.assign(row, fields);
  s.fake.realtime.broadcast(`inbox:${side.me}`, 'call', payload(s.fake.db, row));
}

// ---------- Calls from here ----------

// The page the call runs in never gets an answer from the camera or microphone, so it waits as a phone does while
// the person decides; the states send the page's events themselves (`fromPage`).
async function quietMedia(s) {
  await s.context.addInitScript(() => {
    try {
      if (window.top !== window && navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    } catch {
      // No media devices here.
    }
  });
}

// An event from the call page to the app (lib/call-page.ts post()), sent from inside the page's frame.
async function fromPage(page, event) {
  const frame = page.frames().find((f) => f.url() === 'about:srcdoc');
  if (!frame) return complain(page, 'chat: no call page');
  await frame.evaluate((text) => window.parent.postMessage({ voltrixCall: text }, '*'), JSON.stringify(event));
}

// From the chat with the person in the calls chat: the voice (or video) button in the header, until the call rings
// out (the call page is open). `wait: false` for a call that never gets that far.
async function callFromChat(page, s, { video = false, wait = true } = {}) {
  await quietMedia(s);
  const button = headerButton(page, video ? 1 : 2);
  if (!(await shows(button))) return complain(page, 'chat: no call button in the header');
  await button.click();
  if (wait && !(await shows(page.locator('iframe').first()))) await complain(page, 'chat: the call never rang out');
}

// The call connected, at 15 s after the fixtures' clock, so the call's timer reads 0:05 when it is recorded.
async function connect(page, s, options) {
  await callFromChat(page, s, options);
  await holdAt(page, 15000);
  await fromPage(page, { type: 'media', ok: true });
  await fromPage(page, { type: 'state', state: 'connected' });
  if (!(await callButtonsAre(page, options?.video ? 3 : 2))) await complain(page, 'chat: the call never connected');
}

// Ends a call just before the recording moment and waits for the screen to say how it ended (its Close button).
async function endsWith(page, trigger, at = 19500) {
  await holdAt(page, at);
  await trigger();
  if (!(await callButtonsAre(page, 1))) await complain(page, 'chat: the call never ended');
}

// Sets the page's clock to just before the recording moment without running its timers (a timer keeps the time it
// had left), for a screen whose words come from a timer longer than the time left before that moment (a dropped
// call's 30 s) or that closes itself soon after it opens.
async function backTo(page, ms = 19500) {
  await page.clock.setSystemTime(new Date(new Date(CLOCK).getTime() + ms));
}

// ---------- Chat steps ----------

// A typed message sent with Enter, as on a computer.
async function sendText(page, text) {
  const box = messageBox(page);
  if (!(await shows(box))) return complain(page, 'chat: no message box');
  await box.fill(text);
  await box.press('Enter');
}

// A photo chosen from the computer (the web's file picker) for the message box; by default the fixtures' picture.
async function choosePhoto(page, file = new URL('./files/story.png', import.meta.url).pathname) {
  const box = messageBox(page);
  if (!(await shows(box))) return complain(page, 'chat: no message box');
  const chooser = page.waitForEvent('filechooser', { timeout: 10000 }).catch(() => null);
  await box.locator('xpath=preceding-sibling::*[1]').click();
  const picker = await chooser;
  if (!picker) return complain(page, 'chat: no file picker');
  await picker.setFiles(file);
}

// A file that says it is a picture and is not one: the app cannot read it (lib/chat-photo.ts).
const NOT_A_PICTURE = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') };

// A long press on a message of one's own (its text is the fixture's, the same in every language).
async function longPress(page, text) {
  const message = page.getByText(text, { exact: true }).first();
  if (!(await shows(message))) return complain(page, `chat: no message "${text}"`);
  const box = await message.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records it).
async function dialogShown(page, s, what) {
  for (let i = 0; i < 100; i += 1) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `chat: no dialog ${what}`);
}

// The bar over the message box that says what went wrong (app/(app)/chat/[id].tsx; a tap on it loads the messages
// again): the button just before the box's own row, found by its place, so the same in every language and build.
const errorBar = (page) => messageBox(page).locator('xpath=../../preceding-sibling::*[1][@role="button"]');

// Deletes a message of one's own and the delete never reaches the server: Yes to "Delete message?" (the harness
// answers No to every dialog, so the page's confirm answers Yes here without one).
async function deleteFails(page, text) {
  await page.evaluate(() => {
    window.confirm = () => true;
  });
  await longPress(page, text);
  if (!(await shows(errorBar(page)))) await complain(page, 'chat: the delete never failed');
}

// ---------- The states ----------

export function chatStates(app) {
  const side = SIDES[app];
  const chatRoute = '(app)/chat/[id].tsx';
  const callRoute = '(app)/call.tsx';
  const fixtures = ['shared-chat'];
  const chat = (chatId, more = {}) => ({ route: chatRoute, path: `/chat/${chatId}`, as: side.as, fixtures, ...more });
  // A call state opens from the chat of calls; its screen is the call screen on top of it.
  const onCall = (more) => ({ route: callRoute, path: `/chat/${side.calls.chat}`, as: side.as, fixtures, hooks: callHooks(), ...more });

  const states = [
    // The chat list (components/chat-list.tsx): every kind of preview, read and sent marks, unread counts and "99+",
    // the day or time of each chat's last message; a search, a search with nothing found, and a list that could not
    // load.
    { name: 'chat-list', ...side.list, as: side.as, fixtures },
    {
      name: 'chat-list-search',
      ...side.list,
      as: side.as,
      fixtures,
      act: async (page) => {
        const field = page.locator('input').first();
        if (await shows(field)) await field.fill(side.search);
        else await complain(page, 'chat: no search box');
      },
    },
    {
      name: 'chat-list-no-match',
      ...side.list,
      as: side.as,
      fixtures,
      act: async (page) => {
        const field = page.locator('input').first();
        if (await shows(field)) await field.fill('zzz');
        else await complain(page, 'chat: no search box');
      },
    },
    {
      name: 'chat-list-failed',
      ...side.list,
      as: side.as,
      fixtures,
      hooks: { ...unreachable((method, path) => path === '/rest/v1/rpc/my_chats'), expectConsole: [FAILED] },
    },

    // A chat (app/(app)/chat/[id].tsx): every kind of call line under its day; everything else a chat shows; a chat
    // with no messages yet; a chat with someone Voltrix has suspended.
    { name: 'chat-calls', ...chat(side.calls.chat) },
    { name: 'chat-thread', ...chat(side.thread.chat) },
    { name: 'chat-empty', ...chat(side.empty.chat, { as: side.empty.as }) },
    { name: 'chat-paused', ...chat(side.paused) },
    {
      name: 'chat-load-failed',
      ...chat(side.thread.chat, {
        hooks: { ...unreachable((method, path) => method === 'GET' && path === '/rest/v1/messages'), expectConsole: [FAILED] },
      }),
      act: async (page) => {
        if (!(await shows(byId(page, 'chat-load-failed'), 'visible', 15000))) await complain(page, 'chat: the messages never failed');
      },
    },
    {
      name: 'chat-unsent',
      ...chat(side.thread.chat, {
        hooks: { ...unreachable((method, path) => method === 'POST' && path === '/rest/v1/messages'), expectConsole: [FAILED] },
      }),
      act: (page) => sendText(page, 'See you at 10.'),
    },
    {
      name: 'chat-typing',
      ...chat(side.calls.chat),
      act: async (page, s) => {
        if (!(await joined(page, s, `chat:${side.calls.chat}`))) return;
        await holdAt(page, 17000);
        s.fake.realtime.broadcast(`chat:${side.calls.chat}`, 'typing', { user_id: side.calls.them });
        await page.waitForTimeout(500);
      },
    },
    { name: 'chat-photo-ready', ...chat(side.thread.chat), act: (page) => choosePhoto(page) },
    // The bar over the message box when the photo chosen could not be read.
    {
      name: 'chat-photo-failed',
      ...chat(side.thread.chat),
      act: async (page) => {
        await choosePhoto(page, NOT_A_PICTURE);
        if (!(await shows(errorBar(page)))) await complain(page, 'chat: the photo never failed');
      },
    },
    {
      name: 'chat-photo',
      ...chat(side.thread.chat),
      act: async (page) => {
        const caption = page.getByText(side.thread.photoCaption, { exact: true }).first();
        if (!(await shows(caption))) return complain(page, 'chat: no photo with a caption');
        await caption.click();
        if (!(await shows(page.locator('[aria-modal="true"]').first()))) await complain(page, 'chat: the photo never opened');
      },
    },
    {
      name: 'chat-delete',
      ...chat(side.thread.chat),
      act: async (page, s) => {
        await longPress(page, side.thread.ownText);
        await dialogShown(page, s, 'asking to delete the message');
      },
    },
    // The bar over the message box: a message that could not be deleted, and the messages that could not load again
    // after a tap on that bar.
    {
      name: 'chat-delete-failed',
      ...chat(side.thread.chat, { hooks: { ...noDelete, expectConsole: [FAILED] } }),
      act: (page) => deleteFails(page, side.thread.ownText),
    },
    {
      name: 'chat-reload-failed',
      ...chat(side.thread.chat, { hooks: { ...noDelete, expectConsole: [FAILED] } }),
      act: async (page, s) => {
        await deleteFails(page, side.thread.ownText);
        // From here the messages can't load either: this run's fake only, so every run starts as the first.
        s.fake.hooks = { ...s.fake.hooks, ...unreachable((method, path) => path === '/rest/v1/messages') };
        const bar = errorBar(page);
        if (!(await shows(bar))) return;
        await bar.click();
        const failed = () => s.fake.requests.some((r) => r.status === 'aborted' && r.method === 'GET' && r.path === '/rest/v1/messages');
        for (let i = 0; i < 100 && !failed(); i += 1) await page.waitForTimeout(100);
        await page.waitForTimeout(300);
        if (!failed() || !(await shows(errorBar(page)))) await complain(page, 'chat: the messages never failed to load again');
      },
    },

    // A call ringing here (app/(app)/call.tsx), voice and video, and how it can end before it is answered: the caller
    // gave up, it was answered on another device, it was declined here, and answering failed.
    { name: 'chat-call-incoming', ...onCall({ act: (page, s) => ringHere(page, s, side) }) },
    { name: 'chat-call-incoming-video', ...onCall({ act: (page, s) => ringHere(page, s, side, { video: true }) }) },
    {
      name: 'chat-call-missed',
      ...onCall({
        act: async (page, s) => {
          const row = await ringHere(page, s, side);
          if (row) await endsWith(page, () => callChanged(s, side, row, { status: 'cancelled', ended_at: new Date().toISOString() }));
        },
      }),
    },
    {
      name: 'chat-call-answered-elsewhere',
      ...onCall({
        act: async (page, s) => {
          const row = await ringHere(page, s, side);
          if (row) await endsWith(page, () => callChanged(s, side, row, { status: 'accepted', answered_at: new Date().toISOString() }));
        },
      }),
    },
    {
      name: 'chat-call-declined-here',
      ...onCall({
        act: async (page, s) => {
          if (await ringHere(page, s, side)) await endsWith(page, () => pressCallButton(page, 0, 'Decline'));
        },
      }),
    },
    {
      name: 'chat-call-answer-failed',
      ...onCall({
        hooks: {
          ...callAnswers(),
          ...unreachable((method, path) => path === '/rest/v1/rpc/update_call'),
          expectConsole: [TONE, FAILED],
        },
        act: async (page, s) => {
          if (await ringHere(page, s, side)) await endsWith(page, () => pressCallButton(page, 1, 'Answer'));
        },
      }),
    },

    // A call from here: ringing out (voice, and video with its camera button); connected (its timer; muted with the
    // camera off); the line dropped; and how it can end: no answer, declined, busy, a chat with oneself, no
    // connection to start it, hung up while ringing or while connected, the camera or microphone not allowed or not
    // found, and a connection that could not be made.
    { name: 'chat-call-ringing', ...onCall({ act: (page, s) => callFromChat(page, s) }) },
    { name: 'chat-call-ringing-video', ...onCall({ act: (page, s) => callFromChat(page, s, { video: true }) }) },
    { name: 'chat-call-connected', ...onCall({ act: (page, s) => connect(page, s) }) },
    {
      name: 'chat-call-connected-video',
      ...onCall({
        act: async (page, s) => {
          await connect(page, s, { video: true });
          await pressCallButton(page, 0, 'Mute');
          await pressCallButton(page, 1, 'Camera off');
        },
      }),
    },
    {
      name: 'chat-call-reconnecting',
      ...onCall({
        act: async (page, s) => {
          await connect(page, s);
          await fromPage(page, { type: 'state', state: 'disconnected' });
          await page.waitForTimeout(500);
        },
      }),
    },
    {
      name: 'chat-call-dropped',
      ...onCall({
        act: async (page, s) => {
          await connect(page, s);
          await fromPage(page, { type: 'state', state: 'disconnected' });
          // The line never comes back: the 30 s the call waits for it (call.tsx RECONNECT_SECONDS) run on the page's
          // timers, short of the screen closing (1.8 s later), and its clock goes back to the recording moment.
          await page.clock.runFor(30_500);
          if (!(await callButtonsAre(page, 1))) await complain(page, 'chat: the dropped call never ended');
          await backTo(page);
        },
      }),
    },
    {
      name: 'chat-call-flip-failed',
      ...onCall({
        act: async (page, s) => {
          await connect(page, s, { video: true });
          // The camera could not turn round: a few words for 3 s, still on screen at the recording moment.
          await holdAt(page, 18500);
          await fromPage(page, { type: 'flip', ok: false });
          await page.waitForTimeout(300);
        },
      }),
    },
    {
      name: 'chat-call-no-answer',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          const row = s.fake.db.rows('calls').find((c) => c.id === CALL);
          if (row) await endsWith(page, () => callChanged(s, side, row, { status: 'missed', ended_at: new Date().toISOString() }));
        },
      }),
    },
    {
      name: 'chat-call-declined',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          const row = s.fake.db.rows('calls').find((c) => c.id === CALL);
          if (row) await endsWith(page, () => callChanged(s, side, row, { status: 'declined', ended_at: new Date().toISOString() }));
        },
      }),
    },
    {
      name: 'chat-call-busy',
      ...onCall({
        hooks: callHooks({ start: 'busy' }),
        act: async (page, s) => {
          await holdAt(page, 17500);
          await callFromChat(page, s, { wait: false });
          if (!(await stepUntil(page, async () => (await callButtons(page).count().catch(() => 0)) === 1))) await complain(page, 'chat: the busy call never ended');
        },
      }),
    },
    {
      name: 'chat-call-yourself',
      ...onCall({
        hooks: { ...callAnswers({ start: 'yourself' }), expectConsole: [TONE, /status of 400/] },
        act: async (page, s) => {
          await holdAt(page, 17500);
          await callFromChat(page, s, { wait: false });
          if (!(await stepUntil(page, async () => (await callButtons(page).count().catch(() => 0)) === 1))) await complain(page, 'chat: the call never stopped');
        },
      }),
    },
    {
      name: 'chat-call-start-failed',
      ...onCall({
        hooks: { ...callAnswers(), ...unreachable((method, path) => path === '/rest/v1/rpc/start_call'), expectConsole: [TONE, FAILED] },
        act: async (page, s) => {
          await holdAt(page, 17500);
          await callFromChat(page, s, { wait: false });
          if (!(await stepUntil(page, async () => (await callButtons(page).count().catch(() => 0)) === 1))) await complain(page, 'chat: the call never stopped');
        },
      }),
    },
    {
      name: 'chat-call-cancelled',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          await endsWith(page, () => pressCallButton(page, 1, 'End call'));
        },
      }),
    },
    {
      name: 'chat-call-ended',
      ...onCall({
        act: async (page, s) => {
          await connect(page, s);
          await endsWith(page, () => pressCallButton(page, 1, 'End call'));
        },
      }),
    },
    {
      name: 'chat-call-not-allowed',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          await endsWith(page, () => fromPage(page, { type: 'media', ok: false, error: 'NotAllowedError' }));
        },
      }),
    },
    {
      name: 'chat-call-no-camera',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s, { video: true });
          await endsWith(page, () => fromPage(page, { type: 'media', ok: false, error: 'NotFoundError' }));
        },
      }),
    },
    {
      name: 'chat-call-camera-in-use',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s, { video: true });
          await endsWith(page, () => fromPage(page, { type: 'media', ok: false, error: 'NotReadableError' }));
        },
      }),
    },
    {
      name: 'chat-call-no-microphone',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          await endsWith(page, () => fromPage(page, { type: 'media', ok: false, error: 'TypeError' }));
        },
      }),
    },
    {
      name: 'chat-call-failed',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          await endsWith(page, () => fromPage(page, { type: 'state', state: 'failed' }));
        },
      }),
    },
    {
      // They called at the same moment (call.tsx crossed()): their call is the older one (a smaller id), so this
      // one gives way and says so. The app then opens their call on top at once (lib/chat-live.tsx onFree), which
      // would hide these words: the broadcast names the other app's side of the chat as the one called (callee_role),
      // so this app's chat-live does not ring it, and only the call screen hears of it.
      name: 'chat-call-calling-you',
      ...onCall({
        act: async (page, s) => {
          await callFromChat(page, s);
          await endsWith(page, async () => {
            const theirs = {
              id: CROSSING,
              chat_id: side.calls.chat,
              caller_id: side.calls.them,
              callee_id: side.me,
              video: false,
              status: 'ringing',
              created_at: new Date(await page.evaluate(() => Date.now())).toISOString(),
              answered_at: null,
              ended_at: null,
            };
            s.fake.db.rows('calls').push(theirs);
            const other = side.role === 'trainer' ? 'client' : 'trainer';
            s.fake.realtime.broadcast(`inbox:${side.me}`, 'call', { ...payload(s.fake.db, theirs), callee_role: other });
          });
        },
      }),
    },
    {
      // A call screen opened for a call that is gone (a reload of the page of a call that rang here, the call since
      // deleted): it says the call is over and closes 1.8 s later, so the page's clock stops at once and goes on to
      // the recording moment without running that timer.
      name: 'chat-call-over',
      route: callRoute,
      path: `/call?id=${CROSSING}&incoming=1`,
      as: side.as,
      fixtures,
      hooks: callHooks(),
      act: async (page) => {
        // A moment ahead, as the page's clock runs on while this step reaches it.
        const stopped = await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100)).then(
          () => true,
          () => false,
        );
        if (!stopped) return complain(page, 'chat: the page clock could not stop');
        await backTo(page);
        // Its one button, Close (no More button: nobody is on the other end).
        const shown = () =>
          page.evaluate(() => [...document.querySelectorAll('[role="button"]')].filter((b) => b.checkVisibility()).length);
        let count = await shown();
        for (let i = 0; i < 50 && count !== 1; i += 1) {
          await page.waitForTimeout(100);
          count = await shown();
        }
        if (count !== 1) await complain(page, `chat: the call screen never said the call is over (${count} buttons)`);
      },
    },
  ];

  // Voltrix only: a trainer who never gave a name, whom the server calls "Your trainer" (design-worldwide 7.8), in
  // the chat and calling Sipho.
  if (app === 'client') {
    states.push({ name: 'chat-no-name', ...chat(ids.linkNoNameSipho) });
    states.push({
      name: 'chat-call-incoming-no-name',
      ...onCall({
        path: `/chat/${ids.linkNoNameSipho}`,
        act: (page, s) => ringHere(page, s, { ...side, calls: { ...side.calls, chat: ids.linkNoNameSipho, them: ids.noName } }),
      }),
    });
  }
  return states;
}
