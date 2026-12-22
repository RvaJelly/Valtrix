/// <reference types="node" />
// The trainer's name on a nutrition plan (PLAN K4, extraction step 4; design-worldwide 7.8): my_nutrition_plans writes
// the stand-in "Your trainer" in trainer_name when the trainer has no name, and the food diary compares that field with
// whoIs() (src/lib/stand-ins.ts) to choose the plan title's branch (client.food.plan.title, `(tabs)/nutrition.tsx`).
// This reads the stand-in from the migrations themselves, through error-map.json's stand-in list, and asserts the
// branch the screen gives it; so a reworded stand-in fails here instead of landing inside "Plan from …".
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

// The last string of each coalesce(...) that writes trainer_name: what the database writes for a trainer with no name.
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
    if (!/full_name|business_name/.test(call)) continue;
    const strings = [...call.matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
    if (strings.length) out.push(strings[strings.length - 1]);
  }
  return out;
}

// The stand-ins error-map.json knows, whatever shape the generated list has.
function knownStandIns(): string[] {
  const found: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') found.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => (found.push(k), walk(x)));
  };
  walk(errorMap);
  return found;
}

test('my_nutrition_plans writes "Your trainer" for a trainer with no name, a stand-in the app knows', () => {
  const defaults = nameDefaults(lastBody('my_nutrition_plans'));
  assert.deepEqual([...new Set(defaults)], ['Your trainer']);
  const known = knownStandIns();
  for (const word of defaults) {
    assert.ok(known.includes(word), `error-map.json lists the stand-in ${JSON.stringify(word)}`);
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
