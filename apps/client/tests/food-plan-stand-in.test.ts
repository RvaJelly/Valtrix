/// <reference types="node" />
// The trainer's name where the database writes a stand-in (PLAN K4, extraction step 4; design-worldwide 7.8):
// my_nutrition_plans and my_check_ins write the stand-in "Your trainer" in trainer_name when the trainer has no name,
// and the screens compare that field with whoIs() (src/lib/stand-ins.ts) to choose a message's branch: the plan
// title (client.food.plan.title, `(tabs)/nutrition.tsx`) and a check-in reply's sender (lib/progress.ts replyWho();
// client.progress.checkIn.reply and .replyFrom, `progress/index.tsx` and `progress/check-in.tsx`). This reads the
// stand-in from the migrations themselves, checks it against error-map.json's stand-in list, and asserts the branch the
// screens give it; so a reworded stand-in fails here instead of landing inside a sentence. lib/progress.ts imports
// Expo modules, so this checks whoIs(), which replyWho() and trainerFirstName() call, and the messages.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import errorMap from '@/i18n/generated/data/error-map.json';
import { t } from '@/i18n/runtime';
import { whoIs } from '@/lib/stand-ins';

const MIGRATIONS = new URL('../../../supabase/migrations/', import.meta.url);
// A message by its key and arguments, without isolation marks.
const say = t.plain as unknown as (key: string, args?: Record<string, unknown>) => string;

// The body of the last definition of public.<name> in the migrations, in the order they run.
function lastBody(name: string): string {
  let body = '';
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(new URL(file, MIGRATIONS), 'utf8');
    const re = new RegExp(`create (?:or replace )?function public\\.${name}\\(`, 'g');
    for (const m of sql.matchAll(re)) {
      const open = sql.indexOf('$$', m.index);
      body = sql.slice(open + 2, sql.indexOf('$$;', open + 2));
    }
  }
  assert.ok(body, `public.${name} is defined in a migration`);
  return body;
}

// The last string of each innermost coalesce(...) that writes trainer_name: what the database writes for a trainer
// with no name. (An outer coalesce, such as my_check_ins' around its jsonb_agg of replies, holds others and is skipped.)
function nameDefaults(body: string): string[] {
  const out: string[] = [];
  for (let at = body.indexOf('coalesce('); at >= 0; at = body.indexOf('coalesce(', at + 1)) {
    let depth = 0;
    let end = at + 'coalesce'.length;
    for (; end < body.length; end++) {
      if (body[end] === '(') depth++;
      else if (body[end] === ')' && --depth === 0) break;
    }
    const call = body.slice(at, end + 1);
    if (call.indexOf('coalesce(', 1) >= 0) continue;
    if (!/full_name|business_name/.test(call)) continue;
    const strings = [...call.matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
    if (strings.length) out.push(strings[strings.length - 1]);
  }
  return out;
}

// The stand-ins error-map.json lists (its top-level standIns array).
const standIns: string[] = (errorMap as { standIns: string[] }).standIns;

test('my_nutrition_plans writes "Your trainer" for a trainer with no name, a stand-in the app knows', () => {
  const defaults = nameDefaults(lastBody('my_nutrition_plans'));
  assert.deepEqual([...new Set(defaults)], ['Your trainer']);
  for (const word of defaults) {
    assert.ok(standIns.includes(word), `error-map.json lists the stand-in ${JSON.stringify(word)}`);
    assert.equal(whoIs(word), 'trainer');
  }
});

test('the plan title has its own words for the stand-in, and a real name goes in as it is', () => {
  for (const word of nameDefaults(lastBody('my_nutrition_plans'))) {
    const named = whoIs(word) === 'named';
    const title = say('client.food.plan.title', { named: named ? 'yes' : 'no', name: named ? word : '' });
    assert.equal(title, 'Plan from your trainer');
    assert.ok(!title.includes(word), 'the stand-in never lands inside the sentence');
  }
  assert.equal(whoIs('Thandi Mokoena'), 'named');
  assert.equal(say('client.food.plan.title', { named: 'yes', name: 'Thandi Mokoena' }), 'Plan from Thandi Mokoena');
});

test('my_check_ins writes "Your trainer" for a trainer with no name in a reply, a stand-in the app knows', () => {
  const defaults = nameDefaults(lastBody('my_check_ins'));
  assert.deepEqual([...new Set(defaults)], ['Your trainer']);
  for (const word of defaults) {
    assert.ok(standIns.includes(word), `error-map.json lists the stand-in ${JSON.stringify(word)}`);
    assert.equal(whoIs(word), 'trainer');
  }
});

test("a check-in reply has its own words for the stand-in, and a real name goes in as it is", () => {
  for (const word of nameDefaults(lastBody('my_check_ins'))) {
    // replyWho() (lib/progress.ts): named only when whoIs() says so; the name argument is then empty.
    const who = whoIs(word) === 'named' ? 'named' : 'trainer';
    assert.equal(who, 'trainer');
    const reply = say('client.progress.checkIn.reply', { who, name: '', body: 'x' });
    assert.equal(reply, 'Your trainer: x');
    const from = say('client.progress.checkIn.replyFrom', { dated: 'no', who, name: '' });
    assert.equal(from, 'Your trainer');
    // Neither shows a name argument: passing the stand-in as one changes nothing.
    assert.equal(say('client.progress.checkIn.reply', { who, name: word.split(' ')[0], body: 'x' }), reply);
  }
  assert.equal(say('client.progress.checkIn.reply', { who: 'named', name: 'Thandi', body: 'x' }), 'Thandi: x');
  assert.equal(say('client.progress.checkIn.replyFrom', { dated: 'no', who: 'named', name: 'Thandi' }), 'Thandi');
});
