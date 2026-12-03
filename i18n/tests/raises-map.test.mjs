// tools/raises.mjs, building the error map and the server catalogue (DESIGN 7.9, 7.10, 4.4) from a small tree of
// migrations: exact sentences, the % patterns, the two-key patterns, the generic key, numbers as arguments, vt:
// hints, stable keys, the lookup, and the command line.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  CATALOG_FILE, GENERIC, GENERIC_TEXT, MAP_FILE, STAND_INS, build, checkMap, lookup, main, renderEnglish, sqlFormat,
} from '../tools/raises.mjs';

const TABLES = {
  developer: ['Not signed in', 'Unknown thing %'],
  valuePatterns: {
    'You have % bookings. Pick % or more.': {
      groups: ['count', null],
      numbers: ['count'],
      text: 'You have {count, plural, one {# booking} other {# bookings}}. Pick {count, number} or more.',
      note: '{count} is how many bookings there are.',
    },
    'Message % first.': {
      groups: ['name'],
      name: 'name',
      text: 'Message {name} first.',
      noName: 'Message your trainer first.',
      note: '{name} is the trainer\'s first name.',
    },
  },
  numberTexts: {
    'Keep it under 500 words.': { text: 'Keep it under {max, plural, one {# word} other {# words}}.', args: { max: 500 } },
  },
  ownerOnly: ['public.owner_thing'],
  serviceOnly: ['public.push_claim'],
};

const BASE = `-- A fixture: functions that refuse.
create or replace function public.save_thing(p_name text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  /* a /* nested */ comment: raise exception 'not this'; */
  -- raise exception 'nor this';
  if p_name is null then
    raise exception 'That name isn''t valid.' using errcode = '22023';
  end if;
  if length(p_note) > 500 then
    raise exception 'Keep it under 500 words.' using errcode = '22023';
  end if;
  raise notice 'saved %', p_name;
end;
$$;

create function book(p_trainer uuid) returns void language plpgsql as $f$
declare who text; n int;
begin
  if n > 3 then raise exception 'You have % bookings. Pick % or more.', n, n using errcode = '22023'; end if;
  if who is null then raise exception 'Message % first.', who using errcode = '22023'; end if;
  raise exception '%', case n when 1 then 'That time was taken.' when 2 then 'That name isn''t valid.' else 'Pick another time.' end
    using errcode = '22023';
  perform $q$ raise exception 'inside a string'; $q$;
  raise exception 'Unknown thing %', n;
exception when others then
  raise;
end $f$;

create or replace function public.owner_thing() returns void language plpgsql as $$
begin raise exception 'Only the owner.'; end $$;

create or replace function public.owner_helper() returns void language plpgsql as $$
begin perform private.assert_owner(); raise exception 'Owners only, by the call.'; end $$;

create or replace function public.push_claim() returns void language plpgsql as $$
begin raise exception 'For the push sender.'; end $$;

create or replace function public.replaced() returns void language plpgsql as $$
begin raise exception 'Old words.'; end $$;

do $$ begin if false then raise exception 'A migration check.'; end if; end $$;
`;

const MORE = `create or replace function public.replaced() returns void language plpgsql as $$
begin raise exception 'New words.'; end $$;
create or replace function public.gone() returns void language plpgsql as $$ begin raise exception 'Gone words.'; end $$;
drop function public.gone();
`;

const RELEASE_C = `create or replace function public.set_thing(p_who text) returns void language plpgsql as $$
begin
  if p_who is null then
    raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}';
  end if;
  raise exception 'Ask % first.', p_who
    using errcode = '22023', hint = 'vt:errors.server.thing.askFirst', detail = jsonb_build_object('name', p_who)::text;
end $$;
`;

const MIGRATIONS = [
  { name: '20261001000000_base.sql', text: BASE },
  { name: '20261002000000_more.sql', text: MORE },
  { name: '20261203100000_release_c.sql', text: RELEASE_C },
];

function tree(t, migrations = MIGRATIONS) {
  const root = mkdtempSync(join(tmpdir(), 'raises-map-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'supabase', 'migrations'), { recursive: true });
  for (const m of migrations) writeFileSync(join(root, 'supabase', 'migrations', m.name), m.text);
  return root;
}

function put(root, rel, text) {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
}

function capture() {
  const out = { log: [], error: [] };
  return { out, io: { log: (s) => out.log.push(s), error: (s) => out.error.push(s), tables: TABLES } };
}

test('exact sentences: one key each, curled apostrophes, a note naming the functions, fit body', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  assert.deepEqual(b.problems, []);
  assert.deepEqual(b.stats, { statements: 8, functions: 3, strings: 9, developer: 2, developerStatements: 2, patterns: 3, keys: 10, vt: 2 });
  assert.deepEqual(b.map.exact, {
    'Keep it under 500 words.': 'errors.server.keepUnderWords',
    'New words.': 'errors.server.newWords',
    'Not signed in': GENERIC,
    'Pick another time.': 'errors.server.pickAnotherTime',
    'That name isn\'t valid.': 'errors.server.nameIsntValid',
    'That time was taken.': 'errors.server.timeTaken',
  });
  assert.deepEqual(b.catalog.nameIsntValid, {
    text: 'That name isn’t valid.',
    note: 'A refusal from the database, shown when a change could not be made. Raised by public.book, public.save_thing.',
    fit: 'body',
  });
  assert.ok(!('oldWords' in b.catalog) && !('goneWords' in b.catalog), 'replaced and dropped bodies reach no one');
  for (const w of ['Only the owner.', 'Owners only, by the call.', 'For the push sender.', 'A migration check.', 'inside a string', 'not this', 'nor this', 'saved %']) {
    assert.ok(!JSON.stringify(b.map).includes(w) && !b.catalogText.includes(w), `${w} is not in the map`);
  }
  assert.equal(b.catalogText.split('\n').length, Object.keys(b.catalog).length + 3, 'one entry per line');
  assert.equal(b.mapText, JSON.stringify(b.map, null, 2) + '\n');
});

test('the generic key: developer wording, with or without a value, maps to it; its English is fixed', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  assert.equal(b.map.generic, GENERIC);
  assert.equal(b.catalog.generic.text, GENERIC_TEXT, 'the vt:errors.server.generic raise says "Not signed in", which does not change it');
  assert.match(b.catalog.generic.note, /Raised by public\.book, public\.save_thing, public\.set_thing\.$/);
  assert.deepEqual(lookup(b.map, 'Not signed in'), { key: GENERIC, args: {} });
  for (const v of [42, 'x y', '', null, 'two\nlines']) {
    assert.deepEqual(lookup(b.map, sqlFormat('Unknown thing %', [v])), { key: GENERIC, args: {} }, String(v));
  }
});

test('the % patterns: counts captured as numbers, a repeated value captured once, English with a real plural', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  const p = b.map.patterns.find((x) => x.format === 'You have % bookings. Pick % or more.');
  assert.deepEqual(p, {
    format: 'You have % bookings. Pick % or more.',
    re: '^You have (?<count>-?[0-9]+) bookings\\. Pick (?:-?[0-9]+) or more\\.$',
    key: 'errors.server.bookingsPickOrMore',
    numbers: ['count'],
  });
  for (const n of [0, 1, 2, 7, 21]) {
    const msg = sqlFormat(p.format, [n, n]);
    const hit = lookup(b.map, msg);
    assert.deepEqual(hit, { key: p.key, args: { count: n } });
    const english = renderEnglish(b.catalog.bookingsPickOrMore, hit.args);
    assert.equal(english, n === 1 ? 'You have 1 booking. Pick 1 or more.' : msg);
  }
  assert.equal(lookup(b.map, 'You have many bookings. Pick 3 or more.'), null, 'a count is digits');
  assert.match(b.catalog.bookingsPickOrMore.note, /\{count\} is how many bookings there are\.$/);
});

test('numbers in a sentence become arguments whose values the map gives', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  assert.deepEqual(b.map.args, { 'errors.server.keepUnderWords': { max: 500 } });
  const hit = lookup(b.map, 'Keep it under 500 words.');
  assert.deepEqual(hit, { key: 'errors.server.keepUnderWords', args: { max: 500 } });
  assert.equal(renderEnglish(b.catalog.keepUnderWords, hit.args), 'Keep it under 500 words.');
  assert.match(b.catalog.keepUnderWords.note, /The numbers are fixed by the database: \{max\} is 500\.$/);
  const missing = build(MIGRATIONS, {}, { ...TABLES, numberTexts: {} });
  assert.ok(missing.problems.some((m) => m.includes('"Keep it under 500 words." has digits in it') && m.includes('NUMBER_TEXTS')));
});

test('two-key patterns: a name goes to the key with it; an empty capture, <NULL> or a stand-in to the one without', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  const p = b.map.patterns.find((x) => x.format === 'Message % first.');
  assert.deepEqual(p, {
    format: 'Message % first.',
    re: '^Message (?<name>[\\s\\S]*) first\\.$',
    key: 'errors.server.messageFirst',
    name: 'name',
    noName: 'errors.server.messageFirstNoName',
  });
  assert.deepEqual(b.catalog.messageFirst.args, { name: 'name' });
  assert.equal(b.catalog.messageFirstNoName.text, 'Message your trainer first.');
  assert.equal(b.catalog.messageFirstNoName.args, undefined);
  // A business name is any text, so a line break in one is captured too.
  for (const who of ['Thabo', 'FitLife Studio', 'Zoë', "O'Brien", 'FitLife\nStudio', 'FitLife\r\nStudio']) {
    const hit = lookup(b.map, sqlFormat(p.format, [who]));
    assert.deepEqual(hit, { key: p.key, args: { name: who } });
    assert.equal(renderEnglish(b.catalog.messageFirst, hit.args), `Message ${who} first.`);
  }
  for (const who of ['', '  ', '\n', null, '<NULL>', ...STAND_INS, 'your trainer', 'YOUR TRAINER', 'someone', '🎬 reel']) {
    assert.deepEqual(lookup(b.map, sqlFormat(p.format, [who])), { key: p.noName, args: {} }, JSON.stringify(who));
  }
  assert.deepEqual(b.map.standIns, STAND_INS);
});

test('the lookup: exact first, straight and curly apostrophes alike, nothing for other words', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  assert.deepEqual(lookup(b.map, 'That name isn’t valid.'), { key: 'errors.server.nameIsntValid', args: {} });
  assert.deepEqual(lookup(b.map, '  That time was taken. '), { key: 'errors.server.timeTaken', args: {} });
  assert.equal(lookup(b.map, 'Something the map has never seen.'), null);
  assert.equal(lookup(b.map, undefined), null);
  assert.equal(lookup(null, 'Not signed in'), null);
});

test('vt: hints: the sentence under its key, a % as the detail argument; a name argument declared as one', () => {
  const b = build(MIGRATIONS, {}, TABLES);
  assert.deepEqual(b.catalog['thing.askFirst'], {
    text: 'Ask {name} first.',
    note: 'A refusal from the database, shown when a change could not be made. Raised by public.set_thing.',
    fit: 'body',
    args: { name: 'name' },
  });
  assert.ok(!Object.keys(b.map.exact).includes('Ask % first.'), 'a vt: raise needs no map entry: the hint names its key');
  // raise sqlstate and raise <condition> with a message in USING send that message, so their hint gets its English.
  const named = build([MIGRATIONS[0], {
    name: '20261203100000_c.sql',
    text: "create function public.v() returns void language plpgsql as $$ begin\n" +
      "  raise sqlstate '22023' using message = 'Pick a phone.', hint = 'vt:errors.server.push.pickPhone', detail = '{}';\n" +
      "  raise invalid_parameter_value using message = 'That isn''t a phone.', hint = 'vt:errors.server.push.notPhone';\n" +
      "end $$;\n",
  }], {}, TABLES);
  assert.deepEqual(named.problems, []);
  assert.equal(named.catalog['push.pickPhone'].text, 'Pick a phone.');
  assert.equal(named.catalog['push.notPhone'].text, 'That isn’t a phone.');
  const bare = build([MIGRATIONS[0], {
    name: '20261203100000_c.sql',
    text: "create function public.v() returns void language plpgsql as $$ begin raise sqlstate '22023' using hint = 'vt:errors.server.push.bare'; end $$;\n",
  }], {}, TABLES);
  assert.deepEqual(bare.problems, [
    "supabase/migrations/20261203100000_c.sql:1 public.v: raise sqlstate '22023' has no sentence (people would read \"22023\"); write raise exception '<sentence>' using errcode = ..., hint = 'vt:<key>'",
  ]);
  assert.ok(!('push.bare' in bare.catalog), 'a key with no English is never written');
});

test('vt: problems: values not in the detail, a key outside errors.server, two English sentences for one key', () => {
  const vt = (body) => ({ name: '20261203100000_c.sql', text: `create function public.v(p text) returns void language plpgsql as $$ begin ${body} end $$;\n` });
  const run = (...bodies) => build([MIGRATIONS[0], ...bodies.map((x, i) => ({ ...vt(x), name: `2026120310000${i}_c.sql`, text: vt(x).text.replace('public.v(', `public.v${i}(`) }))], {}, TABLES).problems;
  assert.match(run("raise exception 'Ask % first.', p using hint = 'vt:errors.server.a', detail = '{}';")[0], /needs detail = jsonb_build_object/);
  assert.match(run("raise exception 'Ask % first.', p using hint = 'vt:errors.server.a', detail = jsonb_build_object('who', upper(p))::text;")[0], /the value p is not in its detail/);
  assert.match(run("raise exception 'Ask.' using hint = 'vt:thing.ask';")[0], /must name a key under errors\.server\./);
  const two = run("raise exception 'One.' using hint = 'vt:errors.server.same';", "raise exception 'Two.' using hint = 'vt:errors.server.same';");
  assert.equal(two.length, 1);
  assert.match(two[0], /errors\.server\.same is raised with different English: "One\." .*"Two\."/);
  // Reworded in a later migration: the replaced body no longer counts.
  const later = build([
    MIGRATIONS[0],
    { name: '20261203100000_c.sql', text: "create function public.v() returns void language plpgsql as $$ begin raise exception 'One.' using hint = 'vt:errors.server.same'; end $$;\n" },
    { name: '20261204100000_d.sql', text: "create or replace function public.v() returns void language plpgsql as $$ begin raise exception 'One, reworded.' using hint = 'vt:errors.server.same'; end $$;\n" },
  ], {}, TABLES);
  assert.deepEqual(later.problems, []);
  assert.equal(later.catalog.same.text, 'One, reworded.');
  // A generated key a vt: raise reuses must keep its English.
  const committed = build([MIGRATIONS[0]], {}, TABLES);
  const reuse = build([MIGRATIONS[0], vt("raise exception 'Other words.' using hint = 'vt:errors.server.nameIsntValid';")], committed, TABLES);
  assert.ok(reuse.problems.some((m) => m.startsWith('errors.server.nameIsntValid has two English sentences')), reuse.problems.join('\n'));
  const same = build([MIGRATIONS[0], vt("raise exception 'That name isn''t valid.' using hint = 'vt:errors.server.nameIsntValid';")], committed, TABLES);
  assert.deepEqual(same.problems, []);
  assert.match(same.catalog.nameIsntValid.note, /Raised by public\.book, public\.save_thing, public\.v\.$/);
});

test('table problems: a % sentence not described, a listed sentence nobody raises, a count that does not fit', () => {
  const noPattern = build(MIGRATIONS, {}, { ...TABLES, valuePatterns: { 'Message % first.': TABLES.valuePatterns['Message % first.'] } });
  assert.ok(noPattern.problems.some((m) => m.includes('"You have % bookings. Pick % or more." has values inside; describe it in VALUE_PATTERNS')));
  const extra = build(MIGRATIONS, {}, { ...TABLES, developer: [...TABLES.developer, 'Never said.'] });
  assert.deepEqual(extra.problems, ['"Never said." is listed in DEVELOPER but no live people-facing raise says it']);
  const wrong = build(MIGRATIONS, {}, { ...TABLES, valuePatterns: { ...TABLES.valuePatterns, 'Message % first.': { ...TABLES.valuePatterns['Message % first.'], groups: ['a', 'b'] } } });
  assert.ok(wrong.problems.includes('VALUE_PATTERNS "Message % first.": 2 groups for 1 values'));
  const bad = build([{ name: '20261001000000_a.sql', text: "create function public.f(n int) returns void language plpgsql as $$ begin raise exception 'Two % and %.', n; end $$;\n" }], {}, TABLES);
  assert.ok(bad.problems.some((m) => m.includes('the format has 2 % but the raise gives 1 values')));
});

test('stable keys: a sentence keeps its key, a retired key is never reused, a second run changes nothing', () => {
  const first = build(MIGRATIONS, {}, TABLES);
  const again = build(MIGRATIONS, { map: first.map, catalog: first.catalog }, TABLES);
  assert.equal(again.mapText, first.mapText);
  assert.equal(again.catalogText, first.catalogText);

  // Keys someone chose (or an older run made) stay, for exact sentences and for both keys of a pattern.
  const map = JSON.parse(first.mapText);
  map.exact['That time was taken.'] = 'errors.server.slotGone';
  delete map.exact['Pick another time.'];
  const p = map.patterns.find((x) => x.format === 'Message % first.');
  p.key = 'errors.server.askTrainer';
  p.noName = 'errors.server.askYourTrainer';
  const catalog = { ...first.catalog, slotGone: first.catalog.timeTaken, retiredKey: { text: 'Gone.' } };
  const kept = build(MIGRATIONS, { map, catalog }, TABLES);
  assert.deepEqual(kept.problems, []);
  assert.equal(kept.map.exact['That time was taken.'], 'errors.server.slotGone');
  assert.equal(kept.map.exact['Pick another time.'], 'errors.server.pickAnotherTime2', 'pickAnotherTime was in the committed catalogue for something else');
  const kp = kept.map.patterns.find((x) => x.format === 'Message % first.');
  assert.equal(kp.key, 'errors.server.askTrainer');
  assert.equal(kp.noName, 'errors.server.askYourTrainer');
  assert.ok(!('timeTaken' in kept.catalog) && !('retiredKey' in kept.catalog), 'what no sentence uses leaves the catalogue');

  // A sentence added by a later migration gets a new key; every other key stays.
  const added = build([...MIGRATIONS, { name: '20261003000000_new.sql', text: "create function public.n() returns void language plpgsql as $$ begin raise exception 'That name is taken.'; end $$;\n" }], { map: first.map, catalog: first.catalog }, TABLES);
  for (const [s, k] of Object.entries(first.map.exact)) assert.equal(added.map.exact[s], k);
  assert.equal(added.map.exact['That name is taken.'], 'errors.server.nameTaken');
});

test('--write, --check-map and --check on a tree; a hand edit or a changed migration fails --check-map', async (t) => {
  const root = tree(t);
  let c = capture();
  assert.equal(await main(['--check-map', '--root', root], c.io), 1);
  assert.match(c.out.error.join('\n'), /i18n\/data\/error-map\.json is missing/);

  c = capture();
  assert.equal(await main(['--write', '--root', root], c.io), 0);
  assert.deepEqual(c.out.log.slice(0, 2), [`${MAP_FILE}: written`, `${CATALOG_FILE}: written`]);
  assert.match(c.out.log[2], /^8 people-facing statements in 3 live functions before Release C, 9 distinct sentences/);
  const mapText = readFileSync(join(root, MAP_FILE), 'utf8');
  const catText = readFileSync(join(root, CATALOG_FILE), 'utf8');
  assert.equal(mapText, build(MIGRATIONS, {}, TABLES).mapText);

  c = capture();
  assert.equal(await main(['--write', '--root', root], c.io), 0);
  assert.deepEqual(c.out.log.slice(0, 2), [`${MAP_FILE}: unchanged`, `${CATALOG_FILE}: unchanged`]);

  c = capture();
  assert.equal(await main(['--check-map', '--root', root], c.io), 0, c.out.error.join('\n'));
  assert.match(c.out.log[0], /^raises --check-map: ok, both files are what the migrations make; \d+ lookups/);

  c = capture();
  assert.equal(await main(['--check', '--root', root], c.io), 0);
  assert.equal(c.out.log[0], 'raises --check: ok, 2 people-facing raises in 1 migration from Release C on, each with a vt: hint');

  // A hand edit to the English.
  put(root, CATALOG_FILE, catText.replace('That name isn’t valid.', 'That name is not valid.'));
  c = capture();
  assert.equal(await main(['--check-map', '--root', root], c.io), 1);
  const err = c.out.error.join('\n');
  assert.match(err, /i18n\/en\/errors\/server\.json is not what the migrations make .*nameIsntValid differs/);
  assert.match(err, /errors\.server\.nameIsntValid rendered: got "That name is not valid\.", want "That name isn’t valid\."/);
  put(root, CATALOG_FILE, catText);

  // A map whose stand-ins went missing sends a stand-in into the sentence with the name.
  const map = JSON.parse(mapText);
  map.standIns = [];
  put(root, MAP_FILE, JSON.stringify(map, null, 2) + '\n');
  c = capture();
  assert.equal(await main(['--check-map', '--root', root], c.io), 1);
  assert.match(c.out.error.join('\n'), /lookup of "Message Your trainer first\.": got "errors\.server\.messageFirst", want "errors\.server\.messageFirstNoName"/);
  put(root, MAP_FILE, mapText);

  // A new sentence in a migration, not yet written.
  put(root, 'supabase/migrations/20261003000000_new.sql', "create function public.n() returns void language plpgsql as $$ begin raise exception 'Brand new.'; end $$;\n");
  c = capture();
  assert.equal(await main(['--check-map', '--root', root], c.io), 1);
  assert.match(c.out.error.join('\n'), /error-map\.json exact: Brand new\. is missing/);
});

test('checkMap renders every key against the database: a wrong plural or a wrong fixed number fails', (t) => {
  const root = tree(t);
  const b = build(MIGRATIONS, {}, TABLES);
  put(root, MAP_FILE, b.mapText);
  put(root, CATALOG_FILE, b.catalogText);
  assert.deepEqual(checkMap(root, TABLES).problems, []);
  const wrongPlural = { ...TABLES.valuePatterns['You have % bookings. Pick % or more.'], text: 'You have {count, plural, one {# bookings} other {# booking}}. Pick {count, number} or more.' };
  const tables = { ...TABLES, valuePatterns: { ...TABLES.valuePatterns, 'You have % bookings. Pick % or more.': wrongPlural } };
  const w = build(MIGRATIONS, {}, tables);
  put(root, CATALOG_FILE, w.catalogText);
  const problems = checkMap(root, tables).problems;
  assert.ok(problems.some((m) => m.startsWith('errors.server.bookingsPickOrMore rendered for 2: got "You have 2 booking.')), problems.join('\n'));
  const wrongNumber = { ...TABLES, numberTexts: { 'Keep it under 500 words.': { ...TABLES.numberTexts['Keep it under 500 words.'], args: { max: 50 } } } };
  const n = build(MIGRATIONS, {}, wrongNumber);
  put(root, MAP_FILE, n.mapText);
  put(root, CATALOG_FILE, n.catalogText);
  assert.ok(checkMap(root, wrongNumber).problems.includes('errors.server.keepUnderWords rendered: got "Keep it under 50 words.", want "Keep it under 500 words."'));
});

// A migration after the committed files, as a later package adds one: it cannot run --write (the conductor does, at
// the next train merge), so what its hinted raises add is pending, not a failure.
const LATER = `create or replace function public.set_formats(p jsonb) returns void language plpgsql as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}';
  end if;
  raise exception 'Those formats aren''t valid.' using errcode = '22023', hint = 'vt:errors.server.push.formatsInvalid', detail = '{}';
end $$;
`;
const LATER_FILE = 'supabase/migrations/20261204100000_later.sql';

test('a later Release C migration: --check-map lists what its hinted raises add as pending; --write then adds it', async (t) => {
  const root = tree(t);
  let c = capture();
  assert.equal(await main(['--write', '--root', root], c.io), 0);
  const mapText = readFileSync(join(root, MAP_FILE), 'utf8');
  put(root, LATER_FILE, LATER);

  const r = checkMap(root, TABLES);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.newer, ['20261204100000_later.sql']);
  assert.deepEqual(r.pending, [
    'errors.server.generic: its note adds public.set_formats',
    'errors.server.push.formatsInvalid: a new key, "Those formats aren’t valid." (supabase/migrations/20261204100000_later.sql:6 public.set_formats)',
  ]);
  c = capture();
  assert.equal(await main(['--check-map', '--root', root], c.io), 0, c.out.error.join('\n'));
  assert.deepEqual(c.out.error, []);
  assert.deepEqual(c.out.log, [
    `raises --check-map: ok, both files are what the migrations before 20261204100000_later.sql make; ${r.tested} lookups and renderings agree with the database's sentences`,
    'note: 2 pending from hinted raises in newer migrations (20261204100000_later.sql): --write adds them at the next train merge (the conductor)',
    ...r.pending.map((p) => `  pending ${p}`),
  ]);
  c = capture();
  assert.equal(await main(['--check', '--root', root], c.io), 0, c.out.error.join('\n'));

  // A migration with no raise after it changes nothing.
  put(root, 'supabase/migrations/20261205100000_quiet.sql', 'create table public.quiet (id int);\n');
  assert.deepEqual(checkMap(root, TABLES).newer, ['20261204100000_later.sql', '20261205100000_quiet.sql']);
  assert.equal(checkMap(root, TABLES).pending.length, 2);

  // The conductor's --write at the merge adds both; then nothing is pending and the map is as it was.
  c = capture();
  assert.equal(await main(['--write', '--root', root], c.io), 0);
  assert.deepEqual(c.out.log.slice(0, 2), [`${MAP_FILE}: unchanged`, `${CATALOG_FILE}: written`]);
  const cat = JSON.parse(readFileSync(join(root, CATALOG_FILE), 'utf8'));
  assert.equal(cat['push.formatsInvalid'].text, 'Those formats aren’t valid.');
  assert.match(cat.generic.note, /Raised by public\.book, public\.save_thing, public\.set_formats, public\.set_thing\.$/);
  const after = checkMap(root, TABLES);
  assert.deepEqual([after.problems, after.pending, after.newer], [[], [], []]);
  assert.equal(readFileSync(join(root, MAP_FILE), 'utf8'), mapText);

  // A function leaving a key's note is pending too: the later function is re-created without its generic raise.
  put(root, 'supabase/migrations/20261206100000_again.sql', LATER.replace(/  if auth\.uid\(\)[\s\S]*?end if;\n/, ''));
  assert.deepEqual(checkMap(root, TABLES), {
    problems: [], pending: ['errors.server.generic: its note drops public.set_formats'], newer: ['20261206100000_again.sql'], tested: after.tested,
  });
});

test('a later Release C migration still fails --check-map for what is more than an addition', async (t) => {
  const root = tree(t);
  assert.equal(await main(['--write', '--root', root], capture().io), 0);
  const catText = readFileSync(join(root, CATALOG_FILE), 'utf8');
  const later = (body) => `create or replace function public.later(p text) returns void language plpgsql as $$ begin ${body} end $$;\n`;
  const fails = (body) => {
    put(root, LATER_FILE, later(body));
    return checkMap(root, TABLES);
  };

  // Hinted English that differs from a committed key's.
  let r = fails("raise exception 'Other words.' using hint = 'vt:errors.server.nameIsntValid', detail = '{}';");
  assert.ok(r.problems.some((m) => m.startsWith('errors.server.nameIsntValid has two English sentences: "That name isn’t valid."')), r.problems.join('\n'));
  assert.deepEqual(r.pending, []);
  // The same English under a committed key only adds the function to its note.
  r = fails("raise exception 'That name isn''t valid.' using hint = 'vt:errors.server.nameIsntValid', detail = '{}';");
  assert.deepEqual([r.problems, r.pending], [[], ['errors.server.nameIsntValid: its note adds public.later']]);

  // A committed hinted key whose English a re-created function changes: a key keeps its English once written.
  put(root, LATER_FILE, `create or replace function public.set_thing(p_who text) returns void language plpgsql as $$ begin
    raise exception 'Ask % first, please.', p_who using hint = 'vt:errors.server.thing.askFirst', detail = jsonb_build_object('name', p_who)::text;
  end $$;\n`);
  r = checkMap(root, TABLES);
  assert.deepEqual(r.problems, [
    'errors.server.thing.askFirst: supabase/migrations/20261204100000_later.sql:2 public.set_thing gives it the English "Ask {name} first, please.", but i18n/en/errors/server.json has "Ask {name} first."; a key keeps its English once written, so give the new sentence a new key',
  ]);

  // English the core cannot read.
  r = fails("raise exception 'Use {braces.' using hint = 'vt:errors.server.push.braces', detail = '{}';");
  assert.ok(r.problems.some((m) => m.startsWith('errors.server.push.braces: "Use {braces." is not a valid message')), r.problems.join('\n'));

  // A hand edit to the committed files is no build of any run of the migrations, pending or not.
  put(root, LATER_FILE, LATER);
  put(root, CATALOG_FILE, catText.replace('Pick another time.', 'Pick some other time.'));
  r = checkMap(root, TABLES);
  assert.deepEqual(r.pending, []);
  assert.ok(r.problems.some((m) => m.startsWith(`${CATALOG_FILE} is not what the migrations make`) && m.includes('pickAnotherTime differs')), r.problems.join('\n'));
  put(root, CATALOG_FILE, catText);
  assert.deepEqual(checkMap(root, TABLES).problems, []);
});

test('the command line: usage errors, help, and a tree without migrations', async (t) => {
  let c = capture();
  assert.equal(await main(['--write', '--check'], c.io), 2);
  assert.match(c.out.error[0], /^give one of --write, --check, --check-map\nusage:/);
  c = capture();
  assert.equal(await main(['--nope'], c.io), 2);
  assert.match(c.out.error[0], /^unknown option --nope/);
  c = capture();
  assert.equal(await main(['extra'], c.io), 2);
  c = capture();
  assert.equal(await main(['--help'], c.io), 0);
  assert.match(c.out.log[0], /^usage: node i18n\/tools\/raises\.mjs/);
  const empty = mkdtempSync(join(tmpdir(), 'raises-empty-'));
  t.after(() => rmSync(empty, { recursive: true, force: true }));
  c = capture();
  assert.equal(await main(['--check', '--root', empty], c.io), 2);
  assert.match(c.out.error[0], /^no supabase\/migrations under /);
  const broken = tree(t, [{ name: '20261001000000_a.sql', text: "select 'unclosed;\n" }]);
  c = capture();
  assert.equal(await main(['--write', '--root', broken], c.io), 1);
  assert.match(c.out.error.join('\n'), /nothing written[\s\S]*20261001000000_a\.sql:1: a string is not closed/);
});
