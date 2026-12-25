/// <reference types="node" />
// Reels, stories, comments, sharing and reports by key (PLAN X4): lib/social.ts in English.
//   - compactCount is fmt().number(n, 'compact') and gives the golden table's rows for today's compactCount
//     (i18n/tests/fixtures/cldr/golden.json, design-worldwide 4.4);
//   - every report reason of REPORT_REASONS (lib/owner-rules.ts) has its key, whose catalogue entry stores the reason's
//     code and whose English is the reason's label (design-worldwide 7.7); an unknown code shows its label;
//   - the share sheet finds the database's refusal by its key: the sentence the migration raises, read from the
//     migration, goes through the error map (i18n/data/error-map.json) to errors.server.reelCantShared, and any other
//     failure is the general sentence;
//   - a shared reel is recognised by shared_reel, not by the "🎬 Reel" the database writes;
//   - who a name stands for, and the counts and whole sentences that replace assembled English.
// The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import errorMap from '@/i18n/generated/data/error-map.json';
import { applyFormats, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { REPORT_REASONS } from '@/lib/owner-rules';

// lib/social.ts makes the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const social = await import('@/lib/social');

// Today's look: English, region ZA (design-worldwide 2.8).
applyFormats({ ...KEPT });

const REPO = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, REPO), 'utf8');

test('compactCount gives the golden table’s English for today’s compactCount', () => {
  type Golden = { id: string; prefs: string; from: string; call: string; args: [number, string]; expected: string };
  const rows = (JSON.parse(read('i18n/tests/fixtures/cldr/golden.json')) as { vectors: Golden[] }).vectors.filter(
    (r) => r.from === 'lib/social.ts compactCount',
  );
  assert.ok(rows.length >= 16, 'the golden table has its compactCount rows');
  for (const row of rows) {
    assert.equal(row.prefs, 'ZA');
    assert.deepEqual([row.call, row.args[1]], ['number', 'compact']);
    assert.equal(social.compactCount(row.args[0]), row.expected, `${row.id}: compactCount(${row.args[0]})`);
  }
  // Two more of today's outputs: toward zero, never up.
  assert.equal(social.compactCount(1299), '1.2K');
  assert.equal(social.compactCount(999_999), '999K');
});

test('every report reason shows its own key, stored as its code, in today’s English', () => {
  type Entry = { text: string; stored?: string };
  const catalogue = JSON.parse(read('i18n/en/content/reportReasons.json')) as Record<string, Entry>;
  const codes = REPORT_REASONS.map((r) => r.code);
  assert.deepEqual(Object.keys(social.REPORT_REASON_KEYS).sort(), [...codes].sort());
  assert.equal(Object.keys(catalogue).length, codes.length, 'one catalogue entry per reason');
  for (const reason of REPORT_REASONS) {
    const key = social.REPORT_REASON_KEYS[reason.code];
    const rel = key.replace(/^content\.reportReasons\./, '');
    assert.equal(catalogue[rel]?.stored, reason.code, `${key} stores ${reason.code}`);
    assert.equal(social.reasonLabel(reason), reason.label, `${reason.code} in English`);
  }
  assert.equal(social.reasonLabel({ code: 'from_a_newer_server', label: 'Something new' }), 'Something new');
  assert.equal(social.reasonLabel({ code: 'constructor', label: 'Not a reason' }), 'Not a reason');
});

test('a reel the database refuses to share is found by its key, not its English', () => {
  // The sentence as the migration raises it, its doubled apostrophe undone.
  const migration = read('supabase/migrations/20261008190000_comments_shares_story_likes.sql');
  const raised = /raise exception '((?:[^']|'')*can''t be shared(?:[^']|'')*)' using errcode = '42501'/.exec(migration);
  assert.ok(raised, 'the migration raises the refusal');
  const sentence = raised[1].replace(/''/g, "'");
  assert.equal(errorMap.exact[sentence as keyof typeof errorMap.exact], 'errors.server.reelCantShared');

  // What PostgREST hands supabase-js: a plain object, not an Error.
  const refusal = { code: '42501', message: sentence, details: null, hint: null };
  assert.equal(social.sendFailedKey(refusal, errorMap), 'shared.social.share.refused');
  const curly = { ...refusal, message: sentence.replace(/'/g, '’') };
  assert.equal(social.sendFailedKey(curly, errorMap), 'shared.social.share.refused');
  assert.equal(social.sendFailedKey(new Error(sentence), errorMap), 'shared.social.share.refused');
  assert.equal(
    social.sendFailedKey({ code: '42501', message: 'x', hint: 'vt:errors.server.reelCantShared' }, errorMap),
    'shared.social.share.refused',
  );

  for (const other of [
    null,
    undefined,
    'This reel can’t be shared',
    new TypeError('Failed to fetch'),
    { code: '42501', message: 'new row violates row-level security policy for table "messages"' },
    { code: '22023', message: 'A reel can only be sent as a text message' },
    { code: '42501', message: 'This reel can’t be shared any more' },
  ]) {
    assert.equal(social.sendFailedKey(other, errorMap), 'shared.social.share.sendFailed', String(other));
  }
  assert.equal(t('shared.social.share.refused'), 'This reel can’t be shared.');
  assert.equal(t('shared.social.share.sendFailed'), 'Couldn’t send it. Check your connection and try again.');
});

test('a shared reel is recognised by shared_reel, never by its text', () => {
  const { isReelMessage, REEL_MESSAGE } = social;
  assert.equal(isReelMessage({ kind: 'text', post_id: null, shared_reel: false }), false);
  assert.equal(isReelMessage({ kind: 'text', post_id: 'a-reel', shared_reel: true }), true);
  // The reel was deleted: post_id is cleared, shared_reel stays.
  assert.equal(isReelMessage({ kind: 'text', post_id: null, shared_reel: true }), true);
  // Someone typed the same text.
  assert.equal(isReelMessage({ kind: 'text', post_id: null, shared_reel: false, body: REEL_MESSAGE } as never), false);
});

// The body of `create function public.<name>` in a migration, up to its closing `$$;` (as tests/stand-ins.test.ts).
function functionBody(sql: string, name: string): string {
  const start = sql.indexOf(`create function public.${name}(`);
  assert.ok(start >= 0, `public.${name} is in the migration`);
  const open = sql.indexOf('$$', start);
  const close = sql.indexOf('$$;', open + 2);
  return sql.slice(open + 2, close);
}

// The last string of every coalesce(...) in a body: what the database writes when every name before it is empty.
function coalesceDefaults(body: string): string[] {
  const out: string[] = [];
  for (let at = body.indexOf('coalesce('); at >= 0; at = body.indexOf('coalesce(', at + 1)) {
    let depth = 0;
    let end = at + 'coalesce'.length;
    for (; end < body.length; end++) {
      if (body[end] === '(') depth++;
      else if (body[end] === ')' && --depth === 0) break;
    }
    const strings = [...body.slice(at, end + 1).matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
    if (strings.length) out.push(strings[strings.length - 1]);
  }
  return out;
}

test('who a name stands for: stand-ins only in a chat’s or a call’s name field', () => {
  const { whoOf } = social;
  assert.equal(whoOf('Thandi Mokoena'), 'named');
  assert.equal(whoOf(null), 'unnamed');
  assert.equal(whoOf('  '), 'unnamed');
  assert.equal(whoOf('Your trainer'), 'named');
  assert.equal(whoOf('Your trainer', true), 'trainer');
  assert.equal(whoOf('Client', true), 'client');
  assert.equal(whoOf('', true), 'unnamed');
  assert.equal(whoOf('Clientele', true), 'named');

  // The words the server writes in the name fields of design-worldwide 7.8 (my_chats.other_name, call_payload's
  // caller_name and callee_name), read from the migration.
  const sql = read('supabase/migrations/20261008150000_chat_and_calls.sql');
  const words = new Set([
    ...coalesceDefaults(functionBody(sql, 'my_chats')),
    ...coalesceDefaults(functionBody(sql, 'call_payload')),
  ]);
  assert.ok(words.size >= 2, `the migration writes stand-ins: ${[...words].join(', ')}`);
  // The share sheet's and the … menu's words for each.
  const keys: Record<string, string> = {
    trainer: 'shared.social.person.yourTrainer',
    client: 'shared.social.person.client',
  };
  const say = t.plain as unknown as (key: string) => string;
  for (const word of words) {
    assert.ok(errorMap.standIns.includes(word), `${word} is one of the error map's stand-ins`);
    // A post's or a comment's author is named whatever the name reads.
    assert.equal(whoOf(word), 'named', word);
    const who = whoOf(word, true);
    assert.notEqual(who, 'named', word);
    assert.ok(keys[who], `${word}: ${who} has a shared.social.person key`);
    assert.equal(say(keys[who]), word, word);
  }
});

test('counts and whole sentences give today’s English', () => {
  assert.equal(t.plain('shared.social.comments.lettersLeft', { count: 1 }), '1 character left');
  assert.equal(t.plain('shared.social.comments.lettersLeft', { count: 0 }), '0 characters left');
  assert.equal(t.plain('shared.social.comments.lettersLeft', { count: 50 }), '50 characters left');
  assert.equal(t.plain('shared.social.report.titleContent', { kind: 'comment' }), 'Report this comment');
  assert.equal(t.plain('shared.social.report.titlePerson', { who: 'named', name: 'Johan' }), 'Report Johan');
  assert.equal(t.plain('shared.social.block.row', { who: 'unnamed', name: '' }), 'Block Voltrix member');
  assert.equal(
    t.plain('shared.social.report.thanks.message', { kind: 'story' }),
    'We look first at reports about children, self-harm, intimate images and threats. ' +
      'You won’t see this story again.',
  );
  assert.equal(
    t.plain('shared.social.report.emergency', { place: 'southAfrica', police: '10111', emergency: '112' }),
    'If someone is in danger right now, call your local emergency number. In South Africa, call 10111 or 112.',
  );
  assert.equal(
    t.plain('shared.social.report.helpline', { place: 'elsewhere', site: 'findahelpline.com', phone: '0800 567 567' }),
    'If it’s you, or you’re worried about someone, you can find a free, confidential helpline in your country ' +
      'at findahelpline.com.',
  );
  assert.equal(
    t.plain('shared.social.stories.storyNew', { who: 'named', name: 'Layla Haddad' }),
    'Layla Haddad’s story, new',
  );
  assert.equal(t.plain('shared.social.share.sendTo', { who: 'trainer', name: '' }), 'Send to your trainer');
});
