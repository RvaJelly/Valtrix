// The fake's refusals against the database's (DESIGN 7.9, 12.1): a fixture names a server error key (`ctx.refuse`)
// and the fake answers with the sentence, hint and details the database sends, so the apps' lookup of the map
// (i18n/tools/raises.mjs `lookup`, the reference reading X1 ports) finds the same key in either answer. Checked
// against i18n/data/error-map.json (every sentence the migrations write out, every pattern and its no-name key), and
// against the real set_my_language on the database harness.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { createFake, FAKE_KEY, FAKE_ORIGIN, serverKey, serverSentence } from '../fake/server.mjs';
import * as baseModule from '../fixtures/base.mjs';
import * as languageModule from '../fixtures/shared-language.mjs';
import { REPO } from '../lib/paths.mjs';
import { lookup, sqlFormat, VALUE_PATTERNS } from '../../i18n/tools/raises.mjs';
import { findPostgres } from '../../supabase/tests/run.mjs';

const map = JSON.parse(readFileSync(join(REPO, 'i18n', 'data', 'error-map.json'), 'utf8'));
const catalog = JSON.parse(readFileSync(join(REPO, 'i18n', 'en', 'errors', 'server.json'), 'utf8'));

test('serverKey takes a key with or without errors.server.', () => {
  assert.equal(serverKey('language.invalid'), 'errors.server.language.invalid');
  assert.equal(serverKey('errors.server.language.invalid'), 'errors.server.language.invalid');
  assert.equal(serverSentence('language.invalid'), serverSentence('errors.server.language.invalid'));
  assert.throws(() => serverSentence('errors.server.noSuchKey'), /No sentence for errors\.server\.noSuchKey/);
});

test('each sentence the migrations write out is the fake\'s sentence for its key, numbers and apostrophes as written', () => {
  const byKey = new Map();
  for (const [sentence, key] of Object.entries(map.exact)) {
    if (key === map.generic) continue;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(sentence);
  }
  assert.ok(byKey.size > 100, `${byKey.size} keys`);
  for (const [key, sentences] of byKey) {
    const said = serverSentence(key);
    assert.ok(sentences.includes(said), `${key}: ${JSON.stringify(said)} is not one of ${JSON.stringify(sentences)}`);
    assert.deepEqual(lookup(map, said), { key, args: { ...(map.args[key] ?? {}) } }, key);
  }
  // The ones the old fake garbled or curled.
  assert.equal(serverSentence('sentRequestsTodayTry'), "You've sent 3 requests today. Try again tomorrow.");
  assert.equal(serverSentence('enterPriceUp'), 'Enter a price up to 100 000.');
  assert.equal(serverSentence('writeReplyUpCharacters'), 'Write a reply of up to 2000 characters.');
  assert.equal(serverSentence('pickStartTimeLength'), 'Pick a start time and a length from 5 minutes to 10 hours.');
  assert.equal(serverSentence('packHoldsSessions'), 'A pack holds 1 to 200 sessions.');
});

test('a sentence with values is its format filled in as PL/pgSQL fills it: the number before a fixed plural word', () => {
  const patterns = map.patterns.filter((p) => p.key !== map.generic);
  assert.equal(patterns.length, 5);
  for (const p of patterns) {
    const spec = VALUE_PATTERNS[p.format];
    assert.ok(spec, p.format);
    const named = spec.groups.find(Boolean);
    const samples = p.name ? ['Thandi', 'FitLife Studio', 'O’Brien', "O'Brien", 'Zoë', 'Lindiwe\nMokoena'] : [0, 1, 2, 3, 5, 11, 21, 100, 1000];
    for (const v of samples) {
      const args = { [named]: v };
      const said = serverSentence(p.key, args);
      assert.equal(said, sqlFormat(p.format, spec.groups.map((g) => args[g ?? named])), `${p.key} with ${JSON.stringify(v)}`);
      assert.deepEqual(lookup(map, said), { key: p.key, args }, `${p.key} with ${JSON.stringify(v)} looks up to its key`);
    }
  }
  assert.equal(serverSentence('packSessionsBookedOr', { count: 1 }), 'This pack has 1 sessions booked or done. Pick 1 or more.');
  assert.equal(serverSentence('sessionsBookedAlreadyBook', { count: 2 }), 'You have 2 sessions booked already. Book more after the next one.');
  assert.equal(serverSentence('tooLateCancelIn', { name: 'Thandi' }), "It's too late to cancel in the app. Message Thandi instead.");
});

test('a no-name key is the sentence the database writes with no name: its stand-in, or <NULL>', () => {
  const named = map.patterns.filter((p) => p.noName);
  assert.equal(named.length, 3);
  for (const p of named) {
    const said = serverSentence(p.noName);
    assert.match(said, new RegExp(p.re), p.noName);
    assert.deepEqual(lookup(map, said), { key: p.noName, args: {} }, p.noName);
  }
  assert.equal(serverSentence('messageCancelNoName'), 'Message your trainer to cancel.');
  assert.equal(serverSentence('tooLateCancelInNoName'), "It's too late to cancel in the app. Message your trainer instead.");
  // "this trainer" is not a stand-in the database writes: with no name it prints <NULL> (round3.sql:2399-2402).
  assert.equal(serverSentence('agreeSeeFirstNoName'), 'Agree to what <NULL> will see first.');
});

test('every key of the catalogue renders: no ICU syntax left, no curly apostrophe the database does not write', () => {
  const written = new Set(Object.keys(map.exact));
  for (const [short, entry] of Object.entries(catalog)) {
    const args = {};
    for (const [name] of entry.text.matchAll(/\{(\w+)/g)) args[name.slice(1)] = /name/i.test(name) ? 'Thandi' : 3;
    for (const k of Object.keys(map.args[`errors.server.${short}`] ?? {})) delete args[k];
    const said = serverSentence(short, args);
    assert.doesNotMatch(said, /[{}#]/, `${short}: ${said}`);
    if (!written.has(said)) assert.doesNotMatch(said, /’/, `${short}: ${said}`);
  }
  // Round 4 writes this one with curly apostrophes (20261012090000_round4_notifications.sql), and so does the fake.
  assert.equal(serverSentence('phonesNotificationAddressIsnt'), 'This phone’s notification address isn’t valid.');
  assert.equal(serverSentence('generic'), catalog.generic.text);
  assert.equal(serverSentence('language.invalid'), "That language code isn't valid.");
});

// A fake answering one planted function with ctx.refuse, as a fixture would.
function refusing() {
  const fixture = {
    name: 'planted-refusals',
    rpc: {
      refuse_me: ({ key, hint, args, code, sentence }, ctx) =>
        ctx.refuse(key, { hint, args: args ?? {}, ...(code && { code }), ...(sentence !== undefined && { sentence }) }),
    },
  };
  return createFake({ fixtures: [fixture], strict: false });
}
function call(fake, fn, body, token) {
  const headers = new Headers({ apikey: FAKE_KEY, 'content-type': 'application/json' });
  if (token) headers.set('authorization', `Bearer ${token}`);
  const res = fake.handle({ method: 'POST', url: `${FAKE_ORIGIN}/rest/v1/rpc/${fn}`, headers, body: JSON.stringify(body) });
  const text = Buffer.isBuffer(res.body) ? res.body.toString('utf8') : typeof res.body === 'string' ? res.body : JSON.stringify(res.body);
  return { status: res.status, body: JSON.parse(text) };
}

test('ctx.refuse with hint: true sends vt:errors.server.<key> and the arguments as JSON details, as Release C raises do', () => {
  const fake = refusing();
  const invalid = { code: '22023', message: "That language code isn't valid.", details: '{}', hint: 'vt:errors.server.language.invalid' };
  assert.deepEqual(call(fake, 'refuse_me', { key: 'errors.server.language.invalid', hint: true }), { status: 400, body: invalid });
  assert.deepEqual(call(fake, 'refuse_me', { key: 'language.invalid', hint: true }), { status: 400, body: invalid });
  assert.deepEqual(call(fake, 'refuse_me', { key: 'language.invalid', hint: false }), {
    status: 400,
    body: { ...invalid, details: null, hint: null },
  });
  assert.deepEqual(call(fake, 'refuse_me', { key: 'packSessionsBookedOr', hint: true, args: { count: 1 } }), {
    status: 400,
    body: {
      code: '22023',
      message: 'This pack has 1 sessions booked or done. Pick 1 or more.',
      details: '{"count":1}',
      hint: 'vt:errors.server.packSessionsBookedOr',
    },
  });
});

test("ctx.refuse('generic', { sentence }) sends the database's own words, only words it writes under errors.server.generic", () => {
  const fake = refusing();
  // set_my_language's hinted raise (20261203100000_release_c_language.sql), also a sentence of the map.
  assert.deepEqual(call(fake, 'refuse_me', { key: 'generic', hint: true, code: '42501', sentence: 'Not signed in' }), {
    status: 400,
    body: { code: '42501', message: 'Not signed in', details: '{}', hint: 'vt:errors.server.generic' },
  });
  // An older raise in developer wording (base/functions.mjs answers it with ctx.fail today), and one of the map's
  // generic patterns ("Unknown call action %").
  assert.equal(call(fake, 'refuse_me', { key: 'errors.server.generic', sentence: 'Unknown app.' }).body.message, 'Unknown app.');
  assert.equal(call(fake, 'refuse_me', { key: 'generic', sentence: 'Unknown call action wave' }).body.message, 'Unknown call action wave');
  // Without a sentence, the catalogue's (what the apps show).
  assert.equal(call(fake, 'refuse_me', { key: 'generic' }).body.message, catalog.generic.text);
  // Words the database does not write, and a sentence for another key, are the fixture's mistake.
  const wrong = call(fake, 'refuse_me', { key: 'generic', hint: true, sentence: 'Not signed in.' });
  assert.equal(wrong.status, 500);
  assert.match(wrong.body.message, /the database writes no such sentence under errors\.server\.generic/);
  const other = call(fake, 'refuse_me', { key: 'language.invalid', hint: true, sentence: "That language code isn't valid." });
  assert.equal(other.status, 500);
  assert.match(other.body.message, /only errors\.server\.generic takes a sentence/);
});

let postgres = null;
try {
  postgres = findPostgres();
} catch {
  // skipped below
}

test('set_my_language refuses a malformed tag in the fake exactly as in the database', { skip: !postgres && 'needs PostgreSQL 16 (supabase/tests/run.mjs)', timeout: 120_000 }, async () => {
  const { withDatabase } = await import('../../supabase/tests/run.mjs');
  const sql = `
begin;
select tests.new_user('m02-refusal@example.test', '{"full_name": "Zola Dlamini", "role": "client"}') as who \\gset
select tests.act_as(:'who');
do $$
declare
  v_code text;
  v_message text;
  v_details text;
  v_hint text;
begin
  perform public.set_my_language('not a tag', null, null);
  raise notice 'ANSWERED';
exception when others then
  get stacked diagnostics v_code = returned_sqlstate, v_message = message_text, v_details = pg_exception_detail, v_hint = pg_exception_hint;
  raise notice 'REFUSAL %', json_build_object('code', v_code, 'message', v_message, 'details', nullif(v_details, ''), 'hint', nullif(v_hint, ''));
end
$$;
rollback;
`;
  const out = await withDatabase(async (db) => db.psql(sql, { args: ['-A', '-t', '-f', '-'] }));
  const line = out.stderr.split('\n').find((l) => l.includes('REFUSAL '));
  assert.ok(line, `${out.stdout}\n${out.stderr}`);
  const real = JSON.parse(line.slice(line.indexOf('REFUSAL ') + 'REFUSAL '.length));

  const fake = createFake({ fixtures: [{ ...baseModule, name: 'base' }, { ...languageModule }], strict: false });
  const token = fake.auth.savedLogin(baseModule.ids.thandi).access_token;
  const answer = call(fake, 'set_my_language', { p_locale: 'not a tag', p_formats: null, p_chosen_at: null }, token);
  assert.equal(answer.status, 400);
  assert.deepEqual(answer.body, real);
  assert.deepEqual(real, { code: '22023', message: "That language code isn't valid.", details: '{}', hint: 'vt:errors.server.language.invalid' });
});

test("a refusal hinted vt:errors.server.generic: the fake's ctx.refuse with the database's sentence is the database's", { skip: !postgres && 'needs PostgreSQL 16 (supabase/tests/run.mjs)', timeout: 120_000 }, async () => {
  const { withDatabase } = await import('../../supabase/tests/run.mjs');
  // Signed in as a person with no profile (an account deleted while its sign-in is still valid).
  const sql = `
begin;
select tests.act_as('c11e0000-0000-4000-8000-00000000dead');
do $$
declare
  v_code text;
  v_message text;
  v_details text;
  v_hint text;
begin
  perform public.set_my_language('zu', null, null);
  raise notice 'ANSWERED';
exception when others then
  get stacked diagnostics v_code = returned_sqlstate, v_message = message_text, v_details = pg_exception_detail, v_hint = pg_exception_hint;
  raise notice 'REFUSAL %', json_build_object('code', v_code, 'message', v_message, 'details', nullif(v_details, ''), 'hint', nullif(v_hint, ''));
end
$$;
rollback;
`;
  const out = await withDatabase(async (db) => db.psql(sql, { args: ['-A', '-t', '-f', '-'] }));
  const line = out.stderr.split('\n').find((l) => l.includes('REFUSAL '));
  assert.ok(line, `${out.stdout}\n${out.stderr}`);
  const real = JSON.parse(line.slice(line.indexOf('REFUSAL ') + 'REFUSAL '.length));
  assert.deepEqual(real, { code: '42501', message: 'Not signed in', details: '{}', hint: 'vt:errors.server.generic' });
  const answer = call(refusing(), 'refuse_me', { key: 'generic', hint: true, code: '42501', sentence: 'Not signed in' });
  assert.deepEqual(answer.body, real);
});
