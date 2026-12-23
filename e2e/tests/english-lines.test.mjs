// The English diff's whole-line entries (english.mjs `lines: true`): a short line's entry changes that line only,
// never a longer line that holds the same words.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applied, compareEnglish, explained, replaceLines } from '../lib/english.mjs';

// The rest timer's button (K2): its text line changes its space; the accessibility tree's line keeps the plain one.
const was = { text: 'Rest\n+15 s\nSkip', dialogs: [], aria: '- text: Rest\n- button "+15 s"\n- button "Skip"' };
const now = { app: 'client', name: 'workouts-live-rest', text: 'Rest\n+15\u00a0s\nSkip', dialogs: [], aria: '- text: Rest\n- button "+15 s"\n- button "Skip"' };
const entry = (more) => ({ app: 'client', screen: 'workouts-live-rest', key: '', before: '+15 s', after: '+15\u00a0s', kind: 'change', ...more });

test('an entry matches anywhere, unless it is for whole lines', () => {
  assert.equal(applied(was.aria, [entry()]), '- text: Rest\n- button "+15\u00a0s"\n- button "Skip"');
  assert.equal(applied(was.aria, [entry({ lines: true })]), was.aria);
  assert.equal(applied(was.text, [entry({ lines: true })]), now.text);
});

test('a whole-line entry explains the text and leaves the line of the accessibility tree as it is', () => {
  // The tree changes too, on another line (its own entry), so the entries are applied to it.
  const skip = { app: 'client', screen: 'workouts-live-rest', key: '', before: '- button "Skip"', after: '- button "Skip rest"', kind: 'change' };
  const after = { ...now, aria: now.aria.replace('"Skip"', '"Skip rest"') };
  assert.deepEqual(compareEnglish(was, after, [entry({ lines: true }), skip], { pixels: false }), []);
  // Matched anywhere, the entry also rewrites the tree's button, which did not change.
  const anywhere = compareEnglish(was, after, [entry(), skip], { pixels: false });
  assert.deepEqual(anywhere.map((f) => f.check), ['english-accessibility']);
});

test('a whole-line entry needs the whole line', () => {
  assert.ok(!explained('Rest +15 s', 'Rest +15\u00a0s', [entry({ lines: true })]));
  assert.ok(!explained('+15 s more', '+15\u00a0s more', [entry({ lines: true })]));
  assert.ok(explained('+15 s', '+15\u00a0s', [entry({ lines: true })]));
});

test('whole lines: several lines, each run of them, the first and last line, and nothing else', () => {
  assert.equal(replaceLines('a\nb\nc\nb\nc', 'b\nc', 'X'), 'a\nX\nX');
  assert.equal(replaceLines('b\na\nb', 'b', 'Y'), 'Y\na\nY');
  assert.equal(replaceLines('ab\nb c\nb', 'b', 'Y'), 'ab\nb c\nY');
  assert.equal(replaceLines('a\nb', 'b\nc', 'X'), 'a\nb');
  // A line can become two, or none.
  assert.equal(replaceLines('a\nb\nc', 'b', 'b1\nb2'), 'a\nb1\nb2\nc');
  assert.equal(replaceLines('a\nb\nc', 'b', ''), 'a\n\nc');
});
