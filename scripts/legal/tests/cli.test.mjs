// node scripts/legal/build.mjs and --check, run as a developer or CI would run them.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { APP_FILES, LEGAL_DIR, OUT_DIR, REPO_ROOT } from '../lib/generate.mjs';

const build = (...args) => spawnSync(process.execPath, [join(LEGAL_DIR, 'build.mjs'), ...args], { encoding: 'utf8' });
const outFiles = readdirSync(join(REPO_ROOT, OUT_DIR)).map((name) => `${OUT_DIR}/${name}`);

test('--check passes on the repository as committed', () => {
  const r = build('--check');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /all 7 files match a fresh build/);
});

test('--check finds a hand edit and a missing file; a build puts both right', () => {
  const root = mkdtempSync(join(tmpdir(), 'voltrix-legal-cli-'));
  try {
    for (const path of [...APP_FILES, ...outFiles]) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      copyFileSync(join(REPO_ROOT, path), join(root, path));
    }
    const client = join(root, APP_FILES[1]);
    writeFileSync(client, readFileSync(client, 'utf8').replace("button: 'Agree and continue'", "button: 'Agree'"));
    // A change near the end of a long paragraph: the message shows the words that differ, not just the start.
    const coach = join(root, APP_FILES[0]);
    const tail = 'whether another account uses the same phone, never the ids)';
    assert.ok(readFileSync(coach, 'utf8').includes(tail));
    writeFileSync(coach, readFileSync(coach, 'utf8').replace(tail, tail.replace('never the ids', 'never the codes')));
    rmSync(join(root, OUT_DIR, 'community-rules.md'));

    const check = build('--check', '--root', root);
    assert.equal(check.status, 1, check.stdout + check.stderr);
    assert.match(check.stdout, /3 of 7 files differ/);
    assert.match(
      check.stdout,
      /apps\/client\/src\/components\/legal\/legal-content\.ts: first difference at line \d+, character \d+/,
    );
    assert.match(check.stdout, /file: {2}"\.\.\.[^\n]*never the codes\)/);
    assert.match(check.stdout, /build: "\.\.\.[^\n]*never the ids\)/);
    assert.match(check.stdout, /scripts\/legal\/out\/community-rules\.md: missing/);
    assert.match(check.stdout, /run node scripts\/legal\/build\.mjs/);
    // A file changed on purpose (in a merge, say) must go into the content first, or a build undoes it.
    assert.match(check.stdout, /changed on purpose \(by hand, or in a merge\), first make the same change/);

    const write = build('--root', root);
    assert.equal(write.status, 0, write.stdout + write.stderr);
    assert.match(write.stdout, /updated {4}apps\/client\/src\/components\/legal\/legal-content\.ts/);
    assert.match(write.stdout, /written {4}scripts\/legal\/out\/community-rules\.md/);
    assert.match(write.stdout, /updated {4}apps\/coach\/src\/components\/legal\/legal-content\.ts/);
    assert.match(write.stdout, /unchanged {2}scripts\/legal\/out\/terms-of-service\.md/);
    assert.match(write.stdout, /TERMS_VERSION is still/);

    const again = build('--check', '--root', root);
    assert.equal(again.status, 0, again.stdout + again.stderr);
    for (const path of [...APP_FILES, ...outFiles]) {
      assert.ok(readFileSync(join(root, path)).equals(readFileSync(join(REPO_ROOT, path))), path);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a build into an empty folder writes every file, and says nothing about the version', () => {
  const root = mkdtempSync(join(tmpdir(), 'voltrix-legal-empty-'));
  try {
    const write = build('--root', root);
    assert.equal(write.status, 0, write.stdout + write.stderr);
    assert.equal(write.stdout.match(/^ {2}written {4}/gm)?.length, 7, write.stdout);
    assert.doesNotMatch(write.stdout, /TERMS_VERSION is still/);
    for (const path of [...APP_FILES, ...outFiles]) {
      assert.ok(readFileSync(join(root, path)).equals(readFileSync(join(REPO_ROOT, path))), path);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an unknown option says how to use the build', () => {
  const r = build('--chek');
  assert.equal(r.status, 2);
  assert.match(r.stdout, /unknown option --chek\nusage: node scripts\/legal\/build\.mjs \[--check\]/);
  const noFolder = build('--check', '--root');
  assert.equal(noFolder.status, 2);
  assert.match(noFolder.stdout, /--root needs a folder/);
});
