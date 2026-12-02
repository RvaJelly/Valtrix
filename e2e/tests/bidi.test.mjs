// checks/bidi.mjs: in ar-XB a fixture value inside overridden text must be isolated.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { bidiCheck, fixtureValues, unisolated } from '../checks/bidi.mjs';
import { pages } from './helpers.mjs';

const RLM = '‏';
const RLO = '‮';
const PDF = '‬';
const FSI = '⁨';
const LRI = '⁦';
const PDI = '⁩';

const values = fixtureValues({
  clients: [{ first_name: 'Sipho', last_name: 'Ndlovu', status: 'active', email: 'sipho@example.com' }],
  profiles: [{ full_name: 'Sipho Ndlovu', business_name: 'Thandi Fitness', role: 'trainer' }],
});

test('the values are the typed text of the fixtures, longest first', () => {
  assert.deepEqual(values, ['Thandi Fitness', 'Sipho Ndlovu', 'Ndlovu', 'Sipho']);
});

test('a value between FSI or LRI and PDI passes', () => {
  assert.deepEqual(unisolated(`${RLM}${RLO}htiw noisses${PDF} ${FSI}Sipho Ndlovu${PDI}`, values), []);
  assert.deepEqual(unisolated(`${RLM}${RLO}yb tnes${PDF} ${LRI}Thandi Fitness${PDI}`, values), []);
});

test('a value outside an isolate fails', () => {
  assert.deepEqual(unisolated(`${RLM}${RLO}htiw noisses Sipho${PDF}`, values), ['Sipho']);
  assert.deepEqual(unisolated(`${RLM}${RLO}htiw noisses${PDF} Sipho Ndlovu`, values), ['Sipho Ndlovu']);
  // An isolate closed before the value ends does not hold it.
  assert.deepEqual(unisolated(`${RLO}x${PDF} ${FSI}Sipho${PDI} Ndlovu`, values), ['Ndlovu']);
});

test('text without U+202E is not checked', () => {
  assert.deepEqual(unisolated('Session with Sipho Ndlovu', values), []);
});

let site;
before(async () => {
  site = await pages({
    'isolated.html': `<p>${RLM}${RLO}htiw noisses${PDF} ${FSI}Sipho Ndlovu${PDI}</p>`,
    'planted.html': `<p>${RLM}${RLO}htiw noisses${PDF} Sipho Ndlovu</p><div aria-label="${RLO}ot klaT${PDF} Thandi Fitness"></div>`,
  });
});
after(() => site.close());

test('on a page: an isolated value passes, a planted one fails, in text and in labels', async () => {
  const ok = await site.open('isolated.html');
  assert.deepEqual(await bidiCheck(ok.page, values), []);
  await ok.context.close();
  const bad = await site.open('planted.html');
  const f = await bidiCheck(bad.page, values);
  await bad.context.close();
  assert.deepEqual(f.map((x) => [x.check, x.element]), [
    ['bidi', 'Sipho Ndlovu'],
    ['bidi', 'Thandi Fitness'],
  ]);
});
