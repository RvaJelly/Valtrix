// The files both apps share byte for byte (i18n/twins.json): --twins fails on a listed file that differs,
// --twins --write adds new identical files and drops a listed one only with --allow.

import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { main } from '../tools/lib/check-main.mjs';
import { checkTwins, identicalFiles, readTwins, same } from '../tools/lib/twins.mjs';
import { I18N_DIR, ROOT } from '../tools/lib/util.mjs';
import { ENGINE, REPO, output } from './fixtures/engine/helpers.mjs';

function copy() {
  const root = mkdtempSync(join(tmpdir(), 'i18n-twins-'));
  cpSync(join(REPO, 'apps'), join(root, 'apps'), { recursive: true });
  cpSync(join(REPO, 'i18n'), join(root, 'i18n'), { recursive: true });
  return root;
}

// The list's first version (wave 0.1): the 133 files of coach-texts.md "Files shared byte-for-byte". The list grows
// at every train merge (--twins --write) and loses a file only through --allow, once that file differs or is gone.
const FIRST = JSON.parse(readFileSync(join(ENGINE, 'twins-0.1.json'), 'utf8'));

test('the first list: the 133 files of coach-texts.md, sorted', () => {
  assert.equal(FIRST.length, 133);
  assert.deepEqual(FIRST, [...new Set(FIRST)].sort());
  assert.ok(FIRST.includes('src/components/legal/legal-content.ts'));
  assert.ok(FIRST.includes('src/lib/format.ts'));
});

test('the repository\'s list: sorted, every listed file identical in both apps, and no file of the first list dropped while still identical', () => {
  const list = readTwins(I18N_DIR);
  assert.deepEqual(list, [...new Set(list)].sort(), 'sorted, no path twice');
  const r = checkTwins(ROOT, I18N_DIR);
  assert.deepEqual(r.differ, []);
  const listed = new Set(list);
  const dropped = FIRST.filter((p) => !listed.has(p) && same(ROOT, p));
  assert.deepEqual(dropped, [], 'identical in both apps but no longer in i18n/twins.json');
});

test('--twins passes when every listed file is identical, and fails when one differs or is missing', async () => {
  const root = copy();
  try {
    const o = output();
    assert.equal(await main(['--twins', '--root', root], o), 0);
    assert.match(o.out.log.at(-1), /twins: 1 listed, 0 differ/);
    writeFileSync(join(root, 'apps/client/src/lib/same.ts'), 'export const same = 2;\n');
    const p = output();
    assert.equal(await main(['--twins', '--root', root], p), 1);
    assert.match(p.out.error[0], /src\/lib\/same\.ts: differs between the apps/);
    rmSync(join(root, 'apps/client/src/lib/same.ts'));
    const q = output();
    assert.equal(await main(['--twins', '--root', root], q), 1);
    assert.match(q.out.error[0], /missing from apps\/client/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--twins --write adds new identical files and drops a listed one only with --allow', async () => {
  const root = copy();
  try {
    writeFileSync(join(root, 'apps/coach/src/lib/new.ts'), 'export const n = 1;\n');
    writeFileSync(join(root, 'apps/client/src/lib/new.ts'), 'export const n = 1;\n');
    assert.deepEqual(identicalFiles(root), ['src/lib/new.ts', 'src/lib/same.ts']);
    const o = output();
    assert.equal(await main(['--twins', '--root', root], o), 0);
    assert.match(o.out.log[0], /1 more file is identical in both apps and not listed/);
    assert.equal(await main(['--twins', '--write', '--root', root], output()), 0);
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'i18n/twins.json'), 'utf8')), ['src/lib/new.ts', 'src/lib/same.ts']);

    writeFileSync(join(root, 'apps/client/src/lib/same.ts'), 'export const same = 2;\n');
    const p = output();
    assert.equal(await main(['--twins', '--write', '--root', root], p), 1);
    assert.match(p.out.error.at(-1), /not written: 1 listed file no longer identical/);
    assert.deepEqual(readTwins(join(root, 'i18n')), ['src/lib/new.ts', 'src/lib/same.ts'], 'nothing written');
    const q = output();
    assert.equal(await main(['--twins', '--write', '--allow', 'src/lib/same.ts', '--root', root], q), 0);
    assert.deepEqual(readTwins(join(root, 'i18n')), ['src/lib/new.ts']);
    assert.match(q.out.log[0], /^removed src\/lib\/same\.ts/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('generated folders are not twins', async () => {
  const root = copy();
  try {
    for (const app of ['coach', 'client']) {
      const g = join(root, 'apps', app, 'src/i18n/generated');
      cpSync(join(root, 'apps/coach/src/lib'), g, { recursive: true });
      writeFileSync(join(g, '.gitignore'), '*\n');
    }
    assert.deepEqual(identicalFiles(root), ['src/lib/same.ts']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
