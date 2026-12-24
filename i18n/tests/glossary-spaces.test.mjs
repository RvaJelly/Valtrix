// The glossary checker reads a no-break space as a space (PLAN M4c): "Sign in" is the same term whether its line may
// break or not, in the English, in the term and in the translation.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasWord, missingTerms } from '../tools/lib/glossary.mjs';
import { computeTextTables } from '../tools/lib/text-tables.mjs';

const TABLES = computeTextTables();

test('hasWord matches across a no-break space, in the text or in the term', () => {
  assert.ok(hasWord('Tap Sign\u00a0in to go on', 'Sign in'));
  assert.ok(hasWord('Tap Sign in to go on', 'Sign\u00a0in'));
  assert.ok(hasWord('Tap sign\u00a0in', 'Sign\u00a0in'));
  // Still whole words only, beside a no-break space too.
  assert.ok(hasWord('5\u00a0sets', 'sets'));
  assert.ok(!hasWord('Resign\u00a0in protest', 'Sign in'));
  assert.ok(!hasWord('Sign\u00a0into it', 'Sign in'));
  assert.ok(!hasWord('Signin', 'Sign in'));
});

test('a translation of a message with a no-break space is checked for the chosen term', () => {
  const english = { terms: new Map([['signIn', { id: 'signIn', word: 'Sign in', forms: [] }]]) };
  const glossary = { terms: new Map([['signIn', { id: 'signIn', term: 'Meld aan', forms: [] }]]) };
  const missing = (en, tr) => missingTerms(en, tr, english, glossary, 'af', TABLES).map((m) => m.id);
  assert.deepEqual(missing('Sign\u00a0in', 'Teken in'), ['signIn']);
  assert.deepEqual(missing('Sign\u00a0in', 'Meld aan'), []);
  assert.deepEqual(missing('Sign\u00a0in', 'Meld\u00a0aan'), []);
  assert.deepEqual(missing('Sign in', 'Tik Meld\u00a0aan'), []);
});
