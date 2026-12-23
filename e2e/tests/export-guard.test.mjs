// The export's guard against an `npm run i18n` of the same app (export.mjs i18nBuildRunning, generatedPrint): Metro
// must not build while the generated bundles are being rewritten.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { generatedPrint, i18nBuildRunning } from '../lib/export.mjs';
import { appDir } from '../lib/paths.mjs';

test('an npm run i18n of the app in this checkout is found, not one of the other app or another checkout', { skip: !existsSync('/proc/self/cmdline') }, async () => {
  // A process that looks like `npm run i18n` in apps/client: `node ../../i18n/tools/build.mjs --app client`, run there.
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)', '../../i18n/tools/build.mjs', '--app', 'client'], {
    cwd: appDir('client'),
    stdio: 'ignore',
  });
  try {
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(i18nBuildRunning('client'), child.pid);
    assert.equal(i18nBuildRunning('coach'), null);
    const other = mkdtempSync(join(tmpdir(), 'e2e-guard-'));
    try {
      assert.equal(i18nBuildRunning('client', { repo: other }), null);
    } finally {
      rmSync(other, { recursive: true, force: true });
    }
  } finally {
    child.kill();
  }
});

test('the print of the generated catalogue changes when a file there is rewritten', () => {
  const app = mkdtempSync(join(tmpdir(), 'e2e-generated-'));
  try {
    const empty = generatedPrint(app);
    const dir = join(app, 'src', 'i18n', 'generated', 'bundles');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'en.json'), '{}');
    const one = generatedPrint(app);
    assert.notEqual(one, empty);
    assert.equal(generatedPrint(app), one);
    // Rewritten with the same contents: its time of change moves on.
    const later = new Date(Date.now() + 5000);
    utimesSync(join(dir, 'en.json'), later, later);
    assert.notEqual(generatedPrint(app), one);
  } finally {
    rmSync(app, { recursive: true, force: true });
  }
});
