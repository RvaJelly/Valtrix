// The shape of docs/worldwide/english-changes/*.json (DESIGN 12.1): check.mjs refuses an entry that is not in shape,
// naming the file and the entry's index, and provenance.mjs stops on one whose text is not a string.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

import { main } from '../tools/lib/check-main.mjs';
import { Problems } from '../tools/lib/catalog.mjs';
import { changeEntryProblems, checkEnglishChanges } from '../tools/lib/checks.mjs';
import { main as provenance } from '../tools/provenance.mjs';
import { output, put as putFile, tmpRepo } from './fixtures/engine/helpers.mjs';

const EN = { 'coach/x.json': { ok: { text: 'Settings', note: 'A title.', fit: 'header' } } };
const good = { app: 'coach', screen: 'settings', key: 'coach.x.ok', before: 'Setting', after: 'Settings', why: 'Plural.', kind: 'change' };
const put = (root, name, value) => putFile(root, `docs/worldwide/english-changes/${name}`, typeof value === 'string' ? value : JSON.stringify(value, null, 2));
const check = async (root) => {
  const o = output();
  const code = await main(['--root', root], o);
  return { code, text: [...o.out.log, ...o.out.error].join('\n') };
};

test('entries in shape pass: every kind, whole lines, and pixels or blank with or without their texts', () => {
  for (const e of [
    good,
    { ...good, kind: 'assembled', lines: true },
    { ...good, lines: false, before: '' },
    { ...good, kind: 'pixels', key: '', before: '', after: '' },
    { ...good, kind: 'pixels', before: undefined, after: undefined },
    { ...good, kind: 'blank', before: undefined, after: undefined },
  ]) assert.deepEqual(changeEntryProblems(e), [], JSON.stringify(e));
});

test('each field out of shape is named', () => {
  const bad = (more) => changeEntryProblems({ ...good, ...more });
  assert.deepEqual(bad({ after: { text: 'Settings', fit: 'header' } }), ['"after" is an object, not a string']);
  assert.deepEqual(bad({ before: null }), ['"before" is null, not a string']);
  assert.deepEqual(bad({ before: undefined }), ['"before" is missing, not a string']);
  assert.deepEqual(bad({ kind: 'pixels', after: 3 }), ['"after" is a number, not a string']);
  for (const field of ['app', 'screen', 'key', 'why']) assert.deepEqual(bad({ [field]: undefined }), [`"${field}" is missing, not a string`]);
  assert.deepEqual(bad({ kind: 'wording' }), ['"kind" is "wording", not one of change, pixels, assembled, blank']);
  assert.deepEqual(bad({ kind: undefined }), ['"kind" is missing, not a string']);
  assert.deepEqual(bad({ lines: 'true' }), ['"lines" is a string, not true or false']);
  for (const e of [null, 'text', ['a']]) assert.match(changeEntryProblems(e)[0], /not an entry \{ "app"/);
});

test('check.mjs refuses a planted entry whose after is a catalogue object, by file and index', async () => {
  const r = tmpRepo({ en: EN });
  try {
    put(r.root, 'k5.json', [good, good]);
    const fine = await check(r.root);
    assert.doesNotMatch(fine.text, /english-changes/);
    put(r.root, 'k5.json', [good, { ...good, after: { text: 'Settings', fit: 'header' } }]);
    const planted = await check(r.root);
    assert.equal(planted.code, 1);
    assert.match(planted.text, /error {3}\[english-changes\] docs\/worldwide\/english-changes\/k5\.json \[1\]: "after" is an object, not a string \(coach\.x\.ok\)/);
    put(r.root, 'k5.json', { entries: [] });
    assert.match((await check(r.root)).text, /k5\.json: an object, not a list of entries/);
    put(r.root, 'k5.json', '[{');
    assert.match((await check(r.root)).text, /k5\.json: not valid JSON/);
  } finally {
    r.done();
  }
});

test('today’s files are all in shape', () => {
  const P = new Problems();
  checkEnglishChanges(join(import.meta.dirname, '..', '..'), P);
  assert.deepEqual(P.list, []);
});

test('provenance.mjs stops on an entry whose before or after is not a string', () => {
  const r = tmpRepo({ en: EN });
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: r.root, stdio: 'pipe' });
  try {
    git('init', '-q');
    git('add', '-A');
    git('commit', '-q', '-m', 'start');
    const run = () => {
      const lines = [];
      const code = provenance(['--root', r.root, '--base', 'HEAD', '--files', 'i18n/en/coach/x.json'], (s) => lines.push(s), (s) => lines.push(s));
      return { code, text: lines.join('\n') };
    };
    put(r.root, 'k5.json', [good, { ...good, kind: 'pixels', before: undefined, after: undefined }]);
    assert.equal(run().code, 0, run().text);
    put(r.root, 'k5.json', [good, { ...good, after: { text: 'Settings' } }]);
    const stopped = run();
    assert.equal(stopped.code, 2);
    assert.match(stopped.text, /k5\.json\[1\]: "after" is an object, not a string/);
  } finally {
    r.done();
  }
});
