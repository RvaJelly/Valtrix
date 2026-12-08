/// <reference types="node" />
// Messages from Voltrix in the language on screen (PLAN X5; design-worldwide 7.5): lib/news.ts noticeWords
// takes the title and the standard sentence of each kind from shared.notices keys when the stored English is exactly
// what the database writes for it, and keeps the owner's own words (a reason, a warning) in English below. The
// database's words are read from supabase/migrations/20261015090000_owner_centre.sql (private.send_notice and the
// functions that call it), so a change there that the catalogue doesn't follow fails here. Anything else shows the
// stored English as it is. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import type { NoticeFacts, NoticeWords } from '@/lib/news';
import { REASONS } from '@/lib/owner-rules';

process.env.TZ = 'Africa/Johannesburg';
// lib/news.ts makes the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { noticeWords, REASON_CODES } = await import('@/lib/news');
const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

function english() {
  activate('en', en, { formats: { ...KEPT }, device: NO_DEVICE });
}
english();
afterEach(english);

// A test language: the English messages but for the arg-free shared.notices keys, which take a marker in front, as a
// translation would give other words. Keys with arguments keep the English (their choice is checked by comparing with
// t() for the same key and arguments).
const keys = en.keys as readonly string[];
const MARK = '[xx] ';
const XX = {
  ...en,
  locale: 'de',
  messages: en.messages.map((m, i) =>
    keys[i].startsWith('shared.notices.') && typeof m === 'string' ? MARK + m : m,
  ),
} as unknown as typeof en;
function another() {
  activate('de', XX, { formats: { ...KEPT }, device: NO_DEVICE });
}

// ---------------------------------------------------------------------------------------------------------------
// The database's words.

const SQL = readFileSync(new URL('../../../supabase/migrations/20261015090000_owner_centre.sql', import.meta.url), 'utf8');
const LIT = "'((?:[^']|'')*)'";
const unquote = (s: string) => s.replace(/''/g, "'");

// The calls with a literal title and body: kind -> [title, body][].
function literalNotices(): Map<string, [string, string][]> {
  const found = new Map<string, [string, string][]>();
  const call = new RegExp(`send_notice\\([\\w.]+, '(\\w+)', ${LIT},\\s*${LIT}`, 'g');
  for (const m of SQL.matchAll(call)) {
    const list = found.get(m[1]) ?? [];
    list.push([unquote(m[2]), unquote(m[3])]);
    found.set(m[1], list);
  }
  return found;
}
const LITERAL = literalNotices();
const one = (kind: string, index = 0) => {
  const pair = LITERAL.get(kind)?.[index];
  assert.ok(pair, `owner_centre.sql has no literal ${kind} notice #${index}`);
  return pair;
};

// A call of private.send_notice for that kind (the kinds are listed once before, in the table's check).
const CALL = (kind: string) => `send_notice\\([\\w.]+, '${kind}',\\s*`;

function sqlMatch(pattern: RegExp): string[] {
  const m = pattern.exec(SQL);
  assert.ok(m, `owner_centre.sql: ${pattern}`);
  return m.slice(1).map(unquote);
}

// report_answered: 'We removed the ' || v_what || ' you reported. Thanks…' and so on (the else spans two lines).
const [REMOVED_START, REMOVED_END] = sqlMatch(new RegExp(`when 'removed' then ${LIT} \\|\\| v_what \\|\\| ${LIT}`));
const [BANNED_START, BANNED_END] = sqlMatch(new RegExp(`when 'banned' then ${LIT} \\|\\| v_what \\|\\| ${LIT}`));
const [KEPT_START, KEPT_END, KEPT_MORE] = sqlMatch(
  new RegExp(`else ${LIT} \\|\\| v_what \\|\\| ${LIT}\\s*\\|\\| ${LIT} end;`),
);
const reportWords = (decision: string, what: string) =>
  decision === 'removed'
    ? REMOVED_START + what + REMOVED_END
    : decision === 'banned'
      ? BANNED_START + what + BANNED_END
      : KEPT_START + what + KEPT_END + KEPT_MORE;
const [REPORT_TITLE] = sqlMatch(new RegExp(`${CALL('report_answered')}${LIT}`));

// content_removed: 'We removed your ' || p.kind, and two literal titles.
const [REMOVED_TITLE_START] = sqlMatch(new RegExp(`${CALL('content_removed')}${LIT} \\|\\| p\\.kind`));
const [PROFILE_TITLE] = sqlMatch(new RegExp(`${CALL('profile_changed')}${LIT}`));

// warning: 'A warning from Voltrix', v_words || ' If this continues, … from ' || to_char(…, 'FMDD FMMonth YYYY') || '.'
const [WARNING_TITLE] = sqlMatch(new RegExp(`${CALL('warning')}${LIT},`));
const [UNTIL_START, UNTIL_END] = sqlMatch(
  new RegExp(`else ${LIT}\\s*\\|\\| to_char\\(p_notice_until, 'FMDD FMMonth YYYY'\\) \\|\\| ${LIT} end`),
);

// listing_hidden: coalesce(v_reason, '<the standard words>').
const [HIDDEN_TITLE, HIDDEN_BODY] = sqlMatch(new RegExp(`${CALL('listing_hidden')}${LIT},\\s*coalesce\\(v_reason, ${LIT}\\)`));

// trial_ended: v_reason || ' Subscribe to keep adding clients, workouts and sessions.'
const [TRIAL_TITLE, TRIAL_END] = sqlMatch(new RegExp(`${CALL('trial_ended')}${LIT},\\s*v_reason \\|\\| ${LIT}`));

// free_access with a day: 'Your free access ends on ' || to_char(p_on, …), coalesce(v_reason || ' ', '') || '…' || '…'
const [ENDS_TITLE_START, ENDS_BODY_START, ENDS_BODY_END] = sqlMatch(
  new RegExp(
    `${CALL('free_access')}${LIT} \\|\\| to_char\\(p_on, 'FMDD FMMonth YYYY'\\),\\s*coalesce\\(v_reason \\|\\| ' ', ''\\) \\|\\| ${LIT}\\s*\\|\\| ${LIT}`,
  ),
);
const ENDS_BODY = ENDS_BODY_START + ENDS_BODY_END;

// The day as the database writes it, 'FMDD FMMonth YYYY'.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function sqlDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const notice = (kind: string, title: string, body: string, ref: Record<string, unknown> | null = {}): NoticeFacts => ({
  kind,
  title,
  body,
  ref,
});

// Straight and curly apostrophes read the same; isolation marks are invisible.
const plain = (s: string | null) => (s === null ? null : s.replace(/[‘’]/g, "'").replace(/[⁦-⁩]/g, ''));

function asStored(n: NoticeFacts): NoticeWords {
  return { title: n.title, ownTitle: true, standard: null, own: n.body.trim() || null, note: false };
}

// ---------------------------------------------------------------------------------------------------------------

test('the database still writes the notices these tests read', () => {
  for (const kind of ['ban_lifted', 'listing_restored', 'verified', 'unverified', 'free_access']) assert.ok(LITERAL.has(kind), kind);
  assert.equal(LITERAL.get('free_access')?.length, 2);
  // Titles and sentences, not other words of the file.
  const words = [REPORT_TITLE, REMOVED_TITLE_START, PROFILE_TITLE, WARNING_TITLE, HIDDEN_TITLE, HIDDEN_BODY, TRIAL_TITLE];
  for (const w of [...words, TRIAL_END, ENDS_TITLE_START, ENDS_BODY, UNTIL_START]) assert.match(w, /^ ?[A-Z][a-z’']* [a-z]/, w);
  assert.deepEqual(
    [REPORT_TITLE, PROFILE_TITLE, WARNING_TITLE, TRIAL_TITLE],
    ['About your report', 'We changed your profile', 'A warning from Voltrix', 'Your free trial has ended'],
  );
});

// A key with no arguments, as these tests name them.
type Fixed = 'shared.notices.banLifted.title';
const FIXED: [kind: string, index: number, titleKey: string, bodyKey: string][] = [
  ['ban_lifted', 0, 'shared.notices.banLifted.title', 'shared.notices.banLifted.body'],
  ['listing_restored', 0, 'shared.notices.listingRestored.title', 'shared.notices.listingRestored.body'],
  ['verified', 0, 'shared.notices.verified.title', 'shared.notices.verified.body'],
  ['unverified', 0, 'shared.notices.unverified.title', 'shared.notices.unverified.body'],
  ['free_access', 0, 'shared.notices.freeAccess.carriesOn.title', 'shared.notices.freeAccess.carriesOn.body'],
];

for (const [kind, index, titleKey, bodyKey] of FIXED) {
  test(`${kind}: the title and sentence from ${titleKey.replace(/\.title$/, '')}, in English the database’s words`, () => {
    const [title, body] = one(kind, index);
    const n = notice(kind, title, body);
    const words = noticeWords(n);
    assert.equal(plain(words.title), title);
    assert.equal(plain(words.standard), body);
    assert.equal(words.own, null);
    assert.equal(words.ownTitle, false);
    another();
    const there = noticeWords(n);
    assert.deepEqual(there, { title: t(titleKey as Fixed), ownTitle: false, standard: t(bodyKey as Fixed), own: null, note: false });
    assert.ok(there.title.startsWith(MARK) && there.standard?.startsWith(MARK));
    // Words the database wrote another way stay as they are.
    assert.deepEqual(noticeWords(notice(kind, title, `${body} Something more.`)), asStored(notice(kind, title, `${body} Something more.`)));
  });
}

test('free_access that has ended: the title from a key; a store build names no subscription', () => {
  const [title, body] = one('free_access', 1);
  const n = notice('free_access', title, body);
  const words = noticeWords(n);
  assert.equal(plain(words.title), title);
  assert.equal(plain(words.standard), body);
  const store = noticeWords(n, true);
  assert.equal(store.standard, t('shared.notices.recordsStay'));
  another();
  assert.ok(noticeWords(n).title.startsWith(MARK));
  assert.equal(noticeWords(n, true).standard, t('shared.notices.recordsStay'));
  assert.ok(t('shared.notices.recordsStay').startsWith(MARK));
});

test('report_answered: the sentence for each decision and what was reported', () => {
  for (const decision of ['removed', 'banned', 'kept']) {
    for (const what of ['account', 'comment', 'reel', 'story', 'post', 'profile']) {
      const body = reportWords(decision, what);
      const words = noticeWords(notice('report_answered', REPORT_TITLE, body, { report_id: 'r1', decision }));
      assert.equal(plain(words.title), REPORT_TITLE);
      assert.equal(plain(words.standard), body, `${decision} ${what}`);
      assert.equal(words.own, null);
    }
  }
  // Something the catalogue doesn't name: the title from its key, the stored sentence as it is.
  const odd = reportWords('removed', 'event');
  const words = noticeWords(notice('report_answered', REPORT_TITLE, odd, { decision: 'removed' }));
  assert.deepEqual([plain(words.title), words.standard, words.own], [REPORT_TITLE, null, odd]);
  another();
  assert.ok(noticeWords(notice('report_answered', REPORT_TITLE, reportWords('kept', 'reel'), { decision: 'kept' })).title.startsWith(MARK));
});

// The reason codes the database takes (private.reason_ok) and the Owner centre's suggested words for a removal.
const [REASON_LIST] = sqlMatch(/function private\.reason_ok[\s\S]*?p_code in \(([^)]*)\)/);
const SQL_CODES = [...REASON_LIST.matchAll(/'(\w+)'/g)].map((m) => m[1]);
const SUGGESTED = new Map(REASONS.map((r) => [r.code as string, r.removed]));

test('the database’s reason codes each have a sentence; its English is the Owner centre’s suggestion', () => {
  assert.equal(SQL_CODES.length, 17);
  assert.deepEqual([...REASON_CODES].sort(), [...SQL_CODES].sort());
  for (const code of SQL_CODES) {
    const ref = { kind: 'reel', reason_code: code };
    const words = noticeWords(notice('content_removed', `${REMOVED_TITLE_START}reel`, 'Words of the owner’s own.', ref));
    assert.ok(words.standard, code);
    const suggested = SUGGESTED.get(code);
    if (suggested) assert.equal(plain(words.standard), suggested, code);
  }
  const underage = noticeWords(notice('profile_changed', PROFILE_TITLE, 'Words.', { reason_code: 'underage' }));
  assert.equal(underage.standard, 'Voltrix accounts are for people 18 and older.');
});

test('content_removed and profile_changed: the title from a key, why from the reason code, the owner’s note below', () => {
  const reason = 'Your video showed a client’s face without asking them.';
  for (const kind of ['reel', 'story']) {
    const ref = { kind, post_id: 'p1', reason_code: 'privacy' };
    const words = noticeWords(notice('content_removed', REMOVED_TITLE_START + kind, reason, ref));
    assert.deepEqual(
      [plain(words.title), plain(words.standard), words.own, words.ownTitle, words.note],
      [REMOVED_TITLE_START + kind, SUGGESTED.get('privacy'), reason, false, true],
    );
  }
  const comment = noticeWords(
    notice('content_removed', `${REMOVED_TITLE_START}comment`, reason, { kind: 'comment', reason_code: 'bullying' }),
  );
  assert.equal(plain(comment.title), `${REMOVED_TITLE_START}comment`);
  assert.equal(plain(comment.standard), SUGGESTED.get('bullying'));
  const photo = noticeWords(
    notice('content_removed', `${REMOVED_TITLE_START}profile photo`, reason, { kind: 'photo', reason_code: 'other' }),
  );
  assert.equal(plain(photo.title), `${REMOVED_TITLE_START}profile photo`);
  assert.deepEqual([photo.standard, photo.own, photo.note], ['The reason is in the note below.', reason, true]);
  // A kind the catalogue doesn't name: as stored.
  const post = notice('content_removed', `${REMOVED_TITLE_START}post`, reason, { kind: 'post', reason_code: 'spam' });
  assert.deepEqual(noticeWords(post), asStored(post));

  const changed = noticeWords(notice('profile_changed', PROFILE_TITLE, reason, { fields: ['bio'], reason_code: 'spam' }));
  assert.deepEqual(
    [plain(changed.title), changed.standard, changed.own, changed.note],
    [PROFILE_TITLE, 'It was spam.', reason, true],
  );
  another();
  const there = noticeWords(notice('profile_changed', PROFILE_TITLE, reason, { reason_code: 'spam' }));
  assert.ok(there.title.startsWith(MARK));
  assert.equal(there.standard, `${MARK}It was spam.`);
  assert.deepEqual([there.own, there.note], [reason, true]);
});

test('a removal whose owner sent the code’s own words: that sentence alone, in the language on screen', () => {
  // The Remove sheet suggests these words, with curly apostrophes (components/owner/remove-sheet.tsx).
  const sent = 'It shared someone’s personal information without their permission.';
  const n = notice('content_removed', `${REMOVED_TITLE_START}reel`, sent, { kind: 'reel', reason_code: 'privacy' });
  const words = noticeWords(n);
  assert.deepEqual([plain(words.standard), words.own, words.note], [plain(sent), null, false]);
  const straight = noticeWords(
    notice('content_removed', `${REMOVED_TITLE_START}reel`, plain(sent) ?? '', { kind: 'reel', reason_code: 'privacy' }),
  );
  assert.deepEqual([straight.own, straight.note], [null, false]);
  another();
  const there = noticeWords(n);
  assert.deepEqual([there.standard, there.own, there.note], [`${MARK}${sent}`, null, false]);
});

test('a removal with no reason code, or one this build doesn’t know: the owner’s words as before', () => {
  const reason = 'Please post only your own videos.';
  for (const ref of [{ kind: 'reel' }, { kind: 'reel', reason_code: 'new_code' }, { kind: 'reel', reason_code: 7 }]) {
    const words = noticeWords(notice('content_removed', `${REMOVED_TITLE_START}reel`, reason, ref));
    assert.deepEqual([words.standard, words.own, words.note], [null, reason, false], JSON.stringify(ref));
  }
  const changed = noticeWords(notice('profile_changed', PROFILE_TITLE, reason, { fields: ['bio'] }));
  assert.deepEqual(
    [plain(changed.title), changed.standard, changed.own, changed.note],
    [PROFILE_TITLE, null, reason, false],
  );
  // Not a code: the name of a property every object has.
  const odd = noticeWords(notice('profile_changed', PROFILE_TITLE, reason, { reason_code: 'toString' }));
  assert.deepEqual([odd.standard, odd.own], [null, reason]);
});

test('warning: the owner’s words below; with a day, the sentence about it from a key, the day in full', () => {
  const said = 'Please stop sending clients links to other apps.';
  const plainWarning = noticeWords(notice('warning', WARNING_TITLE, said));
  assert.deepEqual([plain(plainWarning.title), plainWarning.standard, plainWarning.own], [WARNING_TITLE, null, said]);

  const until = '2026-10-25';
  const body = said + UNTIL_START + sqlDay(until) + UNTIL_END;
  assert.equal(body, `${said} If this continues, your account will be suspended from 25 October 2026.`);
  const dated = noticeWords(notice('warning', WARNING_TITLE, body, { notice_until: until }));
  assert.equal(plain(dated.title), WARNING_TITLE);
  assert.equal(dated.own, said);
  assert.equal(plain(dated.standard), 'If this continues, your account will be suspended from Sunday 25\u00a0October\u00a02026.');
  assert.equal(dated.standard, t('shared.notices.warning.until', { until }));

  // A message the owner titled themselves (owner_send_notice): as written.
  const own = notice('warning', 'About your listing', 'Please add a photo.');
  assert.deepEqual(noticeWords(own), asStored(own));
  // A day in ref but words that don't end with the sentence: the words as they are.
  const odd = noticeWords(notice('warning', WARNING_TITLE, said, { notice_until: until }));
  assert.deepEqual([odd.standard, odd.own], [null, said]);
});

test('listing_hidden: the standard sentence from a key, or the owner’s reason', () => {
  const standard = noticeWords(notice('listing_hidden', HIDDEN_TITLE, HIDDEN_BODY));
  assert.deepEqual([plain(standard.title), plain(standard.standard), standard.own], [HIDDEN_TITLE, HIDDEN_BODY, null]);
  const reason = 'Your profile photo shows another person.';
  const own = noticeWords(notice('listing_hidden', HIDDEN_TITLE, reason));
  assert.deepEqual([plain(own.title), own.standard, own.own], [HIDDEN_TITLE, null, reason]);
});

test('trial_ended: the reason below, the standard sentence from a key; a store build’s own words', () => {
  const reason = 'Your account was set up to try out Voltrix Coach.';
  const n = notice('trial_ended', TRIAL_TITLE, reason + TRIAL_END);
  const words = noticeWords(n);
  assert.deepEqual([plain(words.title), plain(words.standard), words.own], [TRIAL_TITLE, TRIAL_END.trim(), reason]);
  const store = noticeWords(n, true);
  assert.equal(store.title, t('shared.notices.trialEnded.titleStore'));
  assert.equal(store.standard, t('shared.notices.recordsStay'));
  assert.equal(store.own, reason);
});

test('free_access with a day: the title with the day in full, the reason below, the standard sentence', () => {
  const ends = '2027-01-15';
  const reason = 'Voltrix Coach is now a paid app.';
  const title = ENDS_TITLE_START + sqlDay(ends);
  assert.equal(title, 'Your free access ends on 15 January 2027');
  const withReason = noticeWords(notice('free_access', title, `${reason} ${ENDS_BODY}`, { ends_on: ends }));
  assert.equal(plain(withReason.title), 'Your free access ends on Friday 15\u00a0January\u00a02027');
  assert.equal(plain(withReason.standard), ENDS_BODY);
  assert.equal(withReason.own, reason);
  const without = noticeWords(notice('free_access', title, ENDS_BODY, { ends_on: ends }));
  assert.deepEqual([plain(without.standard), without.own], [ENDS_BODY, null]);
  assert.equal(noticeWords(notice('free_access', title, ENDS_BODY, { ends_on: ends }), true).standard, t('shared.notices.recordsStay'));
  // Without the day in ref: as stored.
  const old = notice('free_access', title, ENDS_BODY, {});
  assert.deepEqual(noticeWords(old), asStored(old));
});

test('a kind this build doesn’t know, or no ref: the stored English as it is', () => {
  const unknown = notice('new_kind', 'Something new', 'Words from a newer database.', null);
  assert.deepEqual(noticeWords(unknown), asStored(unknown));
  const empty = notice('warning', 'Hello', '   ', null);
  assert.deepEqual(noticeWords(empty), { title: 'Hello', ownTitle: true, standard: null, own: null, note: false });
});
