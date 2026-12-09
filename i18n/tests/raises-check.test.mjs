// tools/raises.mjs --check (DESIGN 7.9: from Release C on, every people-facing raise carries a vt: hint), and the
// tool on the repository's own migrations: the counts of server-texts.md, every refusal it lists mapped to a key,
// the committed files as the migrations make them.

import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CATALOG_FILE, DEVELOPER, GENERIC, MAP_FILE, OWNER_ONLY, SERVICE_ONLY, STAND_INS, TABLES, build, checkMap,
  checkReleaseC, exemption, liveFunctions, lookup, readCommitted, readMigrations, renderEnglish, RELEASE_C, scan,
  sqlFormat,
} from '../tools/raises.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const fn = (name, body) => `create or replace function ${name}() returns void language plpgsql as $$\nbegin\n${body}\nend $$;\n`;
const check = (text, name = '20261203100000_c.sql') =>
  checkReleaseC([{ name: '20261001000000_old.sql', text: fn('public.old', "  raise exception 'Old, no hint.';") }, { name, text }]);

test('--check: a Release C raise without a vt: hint fails, with its file, line, function and sentence', () => {
  const r = check(fn('public.f', "  raise exception 'No hint here.' using errcode = '22023';\n  raise exception 'Nor here: %.', 1;"));
  assert.deepEqual(r.problems, [
    'supabase/migrations/20261203100000_c.sql:3 public.f: "No hint here." reaches people without a vt: hint; add hint = \'vt:errors.server.<key>\', detail = \'<json arguments>\' (DESIGN 7.9)',
    'supabase/migrations/20261203100000_c.sql:4 public.f: "Nor here: %." reaches people without a vt: hint; add hint = \'vt:errors.server.<key>\', detail = \'<json arguments>\' (DESIGN 7.9)',
  ]);
  assert.equal(r.checked, 2);
  assert.match(check(fn('public.f', "  raise exception using message = 'In using.';")).problems[0], /"'In using\.'" reaches people without a vt: hint/);
});

test('--check: raise sqlstate and raise <condition> send their USING message, so they need a hint too', () => {
  const r = check(fn('public.f', [
    "  raise sqlstate '22023' using message = 'Pick a phone.';",
    "  raise invalid_parameter_value using message = 'No such phone.';",
    "  raise sqlstate '22023';",
    '  raise unique_violation;',
  ].join('\n')));
  assert.deepEqual(r.problems.map((m) => m.replace(/; add hint = .*$/, '')), [
    'supabase/migrations/20261203100000_c.sql:3 public.f: "\'Pick a phone.\'" reaches people without a vt: hint',
    'supabase/migrations/20261203100000_c.sql:4 public.f: "\'No such phone.\'" reaches people without a vt: hint',
    'supabase/migrations/20261203100000_c.sql:5 public.f: "sqlstate \'22023\'" reaches people without a vt: hint',
    'supabase/migrations/20261203100000_c.sql:6 public.f: "unique_violation" reaches people without a vt: hint',
  ]);
  assert.equal(r.checked, 4);
  const hinted = check(fn('public.f', [
    "  raise sqlstate '22023' using message = 'Pick a phone.', hint = 'vt:errors.server.push.pickPhone', detail = '{}';",
    "  raise invalid_parameter_value using message = 'No such phone.', hint = 'vt:errors.server.push.noPhone', detail = '{}';",
  ].join('\n')));
  assert.deepEqual([hinted.problems, hinted.checked, hinted.hinted], [[], 2, 2]);
  // A hint on a raise with no sentence would name a key with no English.
  assert.deepEqual(check(fn('public.f', "  raise unique_violation using hint = 'vt:errors.server.push.taken';")).problems, [
    "supabase/migrations/20261203100000_c.sql:3 public.f: raise unique_violation has no sentence (people would read \"unique_violation\"); write raise exception '<sentence>' using errcode = ..., hint = 'vt:<key>'",
  ]);
});

test('--check: hinted raises, legacy hints and codes, and what reaches no person pass', () => {
  const body = [
    "  raise exception 'Hinted.' using errcode = '22023', hint = 'vt:errors.server.hinted', detail = '{}';",
    "  raise exception 'Ask % first.', w using hint = 'vt:errors.server.askFirst', detail = jsonb_build_object('name', w)::text;",
    "  raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}';",
    "  raise exception 'Busy.' using hint = 'busy';",
    "  raise exception 'Terms first.' using errcode = 'VT001';",
    "  raise warning 'Logged %', 1;",
    "  raise notice 'Noted.';",
    "  raise sqlstate 'PGRST' using message = 'gate';",
    '  raise;',
  ].join('\n');
  const text = [
    fn('public.f', body),
    fn('public.owner_thing', "  raise exception 'Owner words.';"),
    fn('public.owner_new', "  perform private.assert_owner();\n  raise exception 'Owner words too.';"),
    fn('public.push_claim', "  raise exception 'For the push sender.';"),
    "do $$ begin raise exception 'This migration met an unexpected database.'; end $$;",
  ].join('');
  const r = checkReleaseC([{ name: '20261203100000_c.sql', text }], { ...TABLES, ownerOnly: ['public.owner_thing'] });
  assert.deepEqual(r.problems, []);
  assert.equal(r.checked, 5);
  assert.equal(r.hinted, 5);
  assert.deepEqual(check('select 1;').problems, [], 'migrations before Release C are not checked');
  assert.deepEqual(check(fn('public.f', "  raise exception 'x';"), '20261202235959_late.sql').problems, []);
});

test('--check: a hint must be a literal naming a key under errors.server, and a value must reach the apps', () => {
  const one = (line) => check(fn('public.f', `  ${line}`)).problems;
  assert.match(one("raise exception 'x' using hint = 'vt:' || k;")[0], /its hint is an expression \('vt:' \|\| k\); write hint = 'vt:<key>' as a literal/);
  assert.match(one("raise exception 'x' using hint = 'vt:language.invalid';")[0], /the hint vt:language\.invalid must name a key under errors\.server\./);
  assert.match(one("raise exception 'x' using hint = 'vt:errors.server.Bad-key';")[0], /must name a key under errors\.server\./);
  assert.match(one("raise exception 'Ask % first.', w using hint = 'vt:errors.server.a';")[0], /needs detail = jsonb_build_object/);
  assert.match(one("raise exception 'Two % %.', a using hint = 'vt:errors.server.a';")[0], /the format has 2 % but the raise gives 1 values/);
  assert.match(one("raise exception '%', msg using hint = 'vt:errors.server.a';")[0], /a raise whose sentence is not in its format string/);
  assert.deepEqual(one("raise exception 'Ask % first.', w using hint = 'vt:errors.server.a', detail = json_build_object('who', w);"), []);
});

// ---------- The repository's migrations ----------

const migrations = readMigrations(ROOT);
const committed = readCommitted(ROOT);

test('the repository: 201 statements in 66 live functions, 146 sentences, 15 in developer wording (server-texts.md)', () => {
  const b = build(migrations, committed);
  assert.deepEqual(b.problems, []);
  assert.equal(b.stats.statements, 201);
  assert.equal(b.stats.functions, 66);
  assert.equal(b.stats.strings, 146);
  assert.equal(b.stats.developer, 15);
  assert.equal(b.stats.developerStatements, 58);
  assert.equal(DEVELOPER.length, 15);
  // Five patterns with values, and the developer one.
  assert.equal(b.map.patterns.length, 6);
  assert.equal(b.map.patterns.filter((p) => p.name).length, 3);
});

test('the repository: owner-only refusals are 87 statements in 37 functions, the push sender 2; none is in the map', () => {
  const { items } = scan(migrations);
  const live = liveFunctions(items, RELEASE_C);
  const names = new Set([...live.values()].map((d) => d.name));
  for (const n of [...OWNER_ONLY, ...SERVICE_ONLY]) assert.ok(names.has(n), `${n} is a live function before Release C`);
  const counts = { owner: [new Set(), 0], service: [new Set(), 0] };
  const words = [];
  for (const d of live.values()) {
    const why = exemption(d);
    if (!why) continue;
    for (const r of d.raises) {
      if (r.level !== 'exception' || r.kind !== 'format') continue;
      counts[why][0].add(d.name);
      counts[why][1]++;
      words.push(r.format);
    }
  }
  assert.deepEqual([counts.owner[0].size, counts.owner[1]], [37, 87]);
  assert.deepEqual([counts.service[0].size, counts.service[1]], [2, 2]);
  const map = committed.map;
  // "Choose a reason." and "Choose on or off." are raised by people-facing functions too (server-texts.md 1.4).
  const shared = ['Choose a reason.', 'Choose on or off.'];
  for (const w of words) if (!shared.includes(w)) assert.equal(map.exact[w], undefined, `"${w}" stays English (DESIGN 7.10)`);
  for (const w of shared) assert.ok(map.exact[w]);
});

test('the repository: every refusal server-texts.md section 1.3 lists has its key', () => {
  const md = readFileSync(join(ROOT, 'docs/worldwide/inventory/server-texts.md'), 'utf8');
  const sec = md.slice(md.indexOf('### 1.3 Refusals people can meet'), md.indexOf('### 1.4 Refusals only the owner meets'));
  const rows = [...sec.matchAll(/^\| (\d+) \| [^|]* \| (.*) \| ([^|]*) \|$/gm)].map((m) => ({ sentence: m[2].trim(), note: m[3] }));
  assert.equal(rows.length, 208);
  const map = committed.map;
  const cat = committed.catalog;
  for (const r of rows) {
    const developer = r.note.includes('developer wording');
    const msg = sqlFormat(r.sentence, Array((r.sentence.match(/%/g) || []).length).fill(r.sentence.includes('sessions') ? 3 : 'Thabo'));
    const hit = lookup(map, msg);
    assert.ok(hit, `"${msg}" has a key`);
    if (developer) assert.equal(hit.key, GENERIC, `"${r.sentence}" is developer wording`);
    else {
      assert.notEqual(hit.key, GENERIC, `"${r.sentence}" has its own key`);
      const e = cat[hit.key.slice('errors.server.'.length)];
      // The English renders numbers without grouping here; the database writes "100 000".
      assert.equal(renderEnglish(e, hit.args), msg.replace(/'/g, '’').replace(/(\d) (?=\d{3}\b)/g, '$1'), `${hit.key} says "${msg}"`);
    }
  }
});

test('the repository: the lookups X1 and the area packages will rely on', () => {
  const map = committed.map;
  const cat = committed.catalog;
  const key = (m) => lookup(map, m)?.key;
  assert.equal(key('Not signed in'), GENERIC);
  assert.equal(key('Unknown call action redial'), GENERIC);
  assert.deepEqual(lookup(map, 'Message Thabo to cancel.'), { key: 'errors.server.messageCancel', args: { name: 'Thabo' } });
  for (const who of ['your trainer', '', '<NULL>', ...STAND_INS]) {
    assert.deepEqual(lookup(map, sqlFormat('Message % to cancel.', [who])), { key: 'errors.server.messageCancelNoName', args: {} });
    assert.deepEqual(lookup(map, sqlFormat("It's too late to cancel in the app. Message % instead.", [who])), { key: 'errors.server.tooLateCancelInNoName', args: {} });
    assert.deepEqual(lookup(map, sqlFormat('Agree to what % will see first.', [who])), { key: 'errors.server.agreeSeeFirstNoName', args: {} });
  }
  assert.equal(renderEnglish(cat.agreeSeeFirstNoName), 'Agree to what this trainer will see first.');
  const one = lookup(map, 'This pack has 1 sessions booked or done. Pick 1 or more.');
  assert.deepEqual(one, { key: 'errors.server.packSessionsBookedOr', args: { count: 1 } });
  assert.equal(renderEnglish(cat.packSessionsBookedOr, one.args), 'This pack has 1 session booked or done. Pick 1 or more.');
  assert.deepEqual(lookup(map, 'You’ve sent 3 requests today. Try again tomorrow.'), { key: 'errors.server.sentRequestsTodayTry', args: { count: 3 } });
  assert.equal(key('You have something else at that time now.'), 'errors.server.somethingElseTime');
  // The sentences app code compares today (server-texts.md 1.2) each have their own key.
  for (const s of ['This request is no longer available.', 'This request was withdrawn.', "You've answered this request already.", 'This person has joined another trainer.', "This person's Voltrix account is no longer available.", 'This client is already connected to you.', 'Pick a day in the same week to move every session to.']) {
    const k = key(s);
    assert.ok(k && k !== GENERIC, s);
  }
  assert.equal(cat['language.invalid'].text, 'That language code isn’t valid.');
});

test('the repository: --check passes on the migrations from Release C on, and --check-map on the committed files', () => {
  const r = checkReleaseC(migrations);
  assert.deepEqual(r.problems, []);
  assert.ok(r.checked >= 3);
  assert.ok(migrations.some((m) => m.name >= RELEASE_C));
  assert.deepEqual(checkMap(ROOT).problems, []);
});

// What a later package does: a Release C migration newer than every other that creates a function no migration has
// (public.later_package_check), with a refusal hinted with the generic key and one with a new key. A function an
// earlier migration has would not do (this test once replaced V1's set_push_device_formats): the replacement drops it
// from the notes of the keys it no longer raises. The package cannot run --write, so --check-map passes with both
// pending, and the conductor's --write at the merge adds them.
test('the repository with a later Release C migration of hinted refusals: --check-map passes with them pending', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'raises-repo-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(ROOT, 'supabase', 'migrations'), join(root, 'supabase', 'migrations'), { recursive: true });
  for (const f of [MAP_FILE, CATALOG_FILE]) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), readFileSync(join(ROOT, f)));
  }
  const name = '29991231000000_later_package.sql';
  writeFileSync(join(root, 'supabase', 'migrations', name), [
    'create or replace function public.later_package_check(p_device uuid, p_formats jsonb) returns jsonb',
    "language plpgsql security definer set search_path = '' as $$",
    'begin',
    "  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}'; end if;",
    "  if jsonb_typeof(p_formats) is distinct from 'object' then",
    "    raise exception 'Those formats aren''t valid.' using errcode = '22023', hint = 'vt:errors.server.push.formatsInvalid', detail = '{}';",
    '  end if;',
    "  return '{}'::jsonb;",
    'end $$;',
    '',
  ].join('\n'));
  const later = readMigrations(root);
  assert.deepEqual(checkReleaseC(later).problems, []);
  const r = checkMap(root);
  assert.deepEqual(r.problems, []);
  assert.equal(r.newer.at(-1), name);
  assert.ok(r.pending.includes('errors.server.generic: its note adds public.later_package_check'), r.pending.join('\n'));
  assert.ok(r.pending.includes(`errors.server.push.formatsInvalid: a new key, "Those formats aren’t valid." (supabase/migrations/${name}:6 public.later_package_check)`), r.pending.join('\n'));

  // The conductor's --write: both files as the migrations make them, nothing pending, the map unchanged.
  const b = build(later, readCommitted(root));
  assert.deepEqual(b.problems, []);
  writeFileSync(join(root, MAP_FILE), b.mapText);
  writeFileSync(join(root, CATALOG_FILE), b.catalogText);
  assert.equal(b.mapText, readFileSync(join(ROOT, MAP_FILE), 'utf8'));
  assert.equal(b.catalog['push.formatsInvalid'].text, 'Those formats aren’t valid.');
  const after = checkMap(root);
  assert.deepEqual([after.problems, after.pending, after.newer], [[], [], []]);
});
