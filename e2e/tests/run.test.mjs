// run.mjs's options, state selection and shards, coverage, known.json matching and the English comparison.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { PNG } from 'pngjs';

import { applied, compareEnglish, diffEvidence, english, explained, isBlank, packageId, readChanges, timeoutFailures } from '../lib/english.mjs';
import { coverage, routeFiles } from '../lib/coverage.mjs';
import { inputFiles, inputHash } from '../lib/export.mjs';
import { globMatcher, isKnown, loadStates, shard, stateUrl } from '../lib/harness.mjs';
import { E2E } from '../lib/paths.mjs';
import { parseArgs } from '../run.mjs';

test('options', () => {
  const o = parseArgs(['sweep', '--app', 'coach', '--locale', 'en', '--locale=ar-XB', '--width', '360', '--screens', 'settings*', '--shard', '2/4', '--workers', '1', '--twice']);
  assert.deepEqual(o._, ['sweep']);
  assert.deepEqual(o.app, ['coach']);
  assert.deepEqual(o.locale, ['en', 'ar-XB']);
  assert.deepEqual(o.width, [360]);
  assert.equal(o.screens, 'settings*');
  assert.equal(o.shard, '2/4');
  assert.equal(o.workers, 1);
  assert.equal(o.twice, true);
  assert.deepEqual(parseArgs(['english', '--train', 'f1a', 'f2a', '--app', 'client']).train, ['f1a', 'f2a']);
  assert.deepEqual(parseArgs(['english', '--train', '--app', 'client']).train, []);
  assert.throws(() => parseArgs(['sweep', '--app', 'site']), /coach or client/);
  assert.throws(() => parseArgs(['sweep', '--nope']), /Unknown option/);
});

test('screens, shards and addresses', async () => {
  const pick = globMatcher('settings*,home');
  assert.ok(pick('settings-units') && pick('home') && !pick('homes'));
  const states = await loadStates('coach', { screens: 'settings-*' });
  assert.equal(states.length, 13);
  assert.ok(states.every((s) => s.app === 'coach' && s.file === 'routes.mjs'));
  const all = [1, 2, 3, 4, 5, 6, 7];
  assert.deepEqual([...shard(all, '1/3'), ...shard(all, '2/3'), ...shard(all, '3/3')].sort(), all);
  assert.deepEqual(shard(all, '2/3'), [2, 5]);
  assert.throws(() => shard(all, '4/3'), /--shard/);
  assert.equal(stateUrl('http://127.0.0.1:9', '/calendar', 'en'), 'http://127.0.0.1:9/calendar');
  assert.equal(stateUrl('http://127.0.0.1:9', '/call?id=1', 'ar-XB'), 'http://127.0.0.1:9/call?id=1&locale=ar-XB');
});

test('coverage counts today’s routes: 66 coach and 55 client, with +not-found, F4’s language routes, F5’s check page and F7’s scripts-check', () => {
  assert.equal(routeFiles('coach').length, 66);
  assert.equal(routeFiles('client').length, 55);
  assert.ok(['language.tsx', '(app)/settings/language.tsx', 'i18n-check.tsx', 'scripts-check.tsx'].every((r) => routeFiles('coach').includes(r) && routeFiles('client').includes(r)));
  assert.ok(routeFiles('coach').includes('+not-found.tsx'));
  assert.ok(!routeFiles('client').some((r) => r.startsWith('(app)/owner/') || r.endsWith('_layout.tsx')));
  assert.equal(coverage(['coach', 'client']).ok, true);
});

test('known.json matches by app, check and element', () => {
  const known = [{ app: 'coach', check: 'clipped', element: 'div "Pieter Botha"' }];
  assert.ok(isKnown(known, 'coach', { check: 'clipped', element: 'div "Pieter Botha"' }));
  assert.ok(!isKnown(known, 'client', { check: 'clipped', element: 'div "Pieter Botha"' }));
  assert.ok(!isKnown(known, 'coach', { check: 'outside', element: 'div "Pieter Botha"' }));
});

test('an English change passes only when listed', () => {
  const changes = [{ app: 'coach', screen: 'home', key: 'home.greeting', before: 'Good morning, Thandi', after: 'Morning, Thandi', kind: 'change' }];
  assert.ok(explained('Good morning, Thandi\nUp next', 'Morning, Thandi\nUp next', changes));
  assert.ok(!explained('Good morning, Thandi\nUp next', 'Morning, Thandi\nComing up', changes));
  const was = { text: 'Good morning, Thandi', dialogs: [], aria: '- heading "Good morning, Thandi"' };
  const now = { app: 'coach', name: 'home', text: 'Morning, Thandi', dialogs: [], aria: '- heading "Morning, Thandi"' };
  assert.deepEqual(compareEnglish(was, now, changes, { pixels: false }), []);
  const other = compareEnglish(was, { ...now, name: 'calendar' }, changes, { pixels: false });
  assert.deepEqual(other.map((f) => f.check), ['english-text', 'english-accessibility']);
  const dialog = compareEnglish({ ...was, dialogs: [{ type: 'confirm', message: 'Delete?' }] }, { ...now, dialogs: [{ type: 'confirm', message: 'Remove?' }] }, changes, { pixels: false });
  assert.deepEqual(dialog.map((f) => f.check), ['english-dialogs']);
});

test('a failure names the first line the listed changes do not explain, not a listed change before it', () => {
  const changes = [{ app: 'coach', screen: 'home', key: 'home.greeting', before: 'Good morning, Thandi', after: 'Morning, Thandi', kind: 'change' }];
  assert.equal(applied('Good morning, Thandi\nUp next', changes), 'Morning, Thandi\nUp next');
  const was = { text: 'Good morning, Thandi\nUp next', dialogs: [], aria: '- heading "Good morning, Thandi"\n- text: Up next' };
  const now = { app: 'coach', name: 'home', text: 'Morning, Thandi\nComing up', dialogs: [], aria: '- heading "Morning, Thandi"\n- text: Coming up' };
  const failures = compareEnglish(was, now, changes, { pixels: false });
  assert.deepEqual(failures.map((f) => f.check), ['english-text', 'english-accessibility']);
  assert.equal(failures[0].detail, 'line 2: "Up next" became "Coming up"');
  assert.equal(failures[1].detail, 'line 2: "- text: Up next" became "- text: Coming up"');
});

// A 4 x 4 screenshot, white, with the pixels listed black.
function png(...black) {
  const p = new PNG({ width: 4, height: 4 });
  p.data.fill(255);
  for (const i of black) p.data.fill(0, i * 4, i * 4 + 3);
  return PNG.sync.write(p);
}

test('pixels are compared unless the words changed or a pixels entry names the screen', () => {
  const FSI = '⁨';
  const PDI = '⁩';
  const checks = (r) => r.map((f) => f.check);
  const screen = (text, shot, extra = {}) => ({ app: 'coach', name: 'session', text, dialogs: [], aria: `- text: ${text}`, png: shot, ...extra });
  const was = screen('Booked by Sipho, in Voltrix', png());
  const moved = png(5);

  // No change listed: a pixel difference fails, the same pixels pass.
  assert.deepEqual(checks(compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), [])), ['english-pixels']);
  assert.deepEqual(compareEnglish(was, screen('Booked by Sipho, in Voltrix', png()), []), []);

  // A listed `assembled` change (the same words, now one message) no longer hides a pixel difference.
  const assembled = [{ app: 'coach', screen: 'session', key: 'session.bookedBy', before: 'Booked by Sipho, in Voltrix', after: 'Booked by Sipho, in Voltrix', kind: 'assembled' }];
  const r1 = compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), assembled);
  assert.deepEqual(checks(r1), ['english-pixels']);
  assert.equal(r1[0].detail, '1 pixels differ');
  assert.deepEqual(compareEnglish(was, screen('Booked by Sipho, in Voltrix', png()), assembled), []);

  // A listed change of marks only (bidi marks are no words): the text is explained, the pixels are still compared.
  const marks = [
    { app: 'coach', screen: 'session', key: 'booked-by', before: 'Booked by Sipho', after: `Booked by ${FSI}Sipho${PDI}`, kind: 'change' },
  ];
  const marked = `Booked by ${FSI}Sipho${PDI}, in Voltrix`;
  assert.deepEqual(checks(compareEnglish(was, screen(marked, moved), marks)), ['english-pixels']);
  assert.deepEqual(compareEnglish(was, screen(marked, png()), marks), []);
  // Every mark the rule names counts as no word: LRM, RLM, ALM, U+202A to U+202E and U+2066 to U+2069.
  const all = '‎‏؜‪‫‬‭‮⁦⁧⁨⁩';
  const everyMark = [{ app: 'coach', screen: 'session', key: 'k', before: 'Sipho', after: `${all}Sipho`, kind: 'change' }];
  assert.deepEqual(checks(compareEnglish(was, screen(`Booked by ${all}Sipho, in Voltrix`, moved), everyMark)), ['english-pixels']);
  // An unlisted mark fails as text and, with the words the same, as pixels too.
  assert.deepEqual(checks(compareEnglish(was, screen(marked, moved), [])), ['english-text', 'english-accessibility', 'english-pixels']);

  // A `pixels` entry for the screen lets its pixel difference through, beside a words-keeping change or alone.
  const pixelsEntry = { app: 'coach', screen: 'session', key: '', before: '', after: '', why: 'The row is 2 px taller.', kind: 'pixels' };
  assert.deepEqual(compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), [...assembled, pixelsEntry]), []);
  assert.deepEqual(compareEnglish(was, screen(marked, moved), [...marks, pixelsEntry]), []);
  assert.deepEqual(compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), [pixelsEntry]), []);
  // A `pixels` entry names one screen of one app: another screen, or the same screen of the other app, still fails.
  assert.deepEqual(checks(compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), [{ ...pixelsEntry, screen: 'calendar' }])), ['english-pixels']);
  assert.deepEqual(checks(compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), [{ ...pixelsEntry, app: 'client' }])), ['english-pixels']);
  // A size change is a pixel difference too.
  const tall = new PNG({ width: 4, height: 5 });
  tall.data.fill(255);
  assert.deepEqual(checks(compareEnglish(was, screen('Booked by Sipho, in Voltrix', PNG.sync.write(tall)), assembled)), ['english-pixels']);

  // A listed change of visible words skips the pixels, as before: new words move pixels.
  const words = [{ app: 'coach', screen: 'session', key: 'session.bookedBy', before: 'Booked by Sipho', after: 'Booked by Sipho Dlamini', kind: 'change' }];
  assert.deepEqual(compareEnglish(was, screen('Booked by Sipho Dlamini, in Voltrix', moved), words), []);
  // Words changed in a dialog only, or in the accessibility tree only, skip them too.
  const dialogWords = [{ app: 'coach', screen: 'session', key: 'k', before: 'Delete?', after: 'Delete it?', kind: 'change' }];
  assert.deepEqual(
    compareEnglish({ ...was, dialogs: [{ type: 'confirm', message: 'Delete?' }] }, screen('Booked by Sipho, in Voltrix', moved, { dialogs: [{ type: 'confirm', message: 'Delete it?' }] }), dialogWords),
    [],
  );
  const labelWords = [{ app: 'coach', screen: 'session', key: 'k', before: 'button "Done"', after: 'button "Mark as done"', kind: 'change' }];
  assert.deepEqual(
    compareEnglish({ ...was, aria: 'button "Done"' }, screen('Booked by Sipho, in Voltrix', moved, { aria: 'button "Mark as done"' }), labelWords),
    [],
  );
  // An unlisted change of words fails as words; its pixels are not compared on top.
  assert.deepEqual(checks(compareEnglish(was, screen('Booked by Thandi, in Voltrix', moved), [])), ['english-text', 'english-accessibility']);

  // --train compares no pixels.
  assert.deepEqual(compareEnglish(was, screen('Booked by Sipho, in Voltrix', moved), assembled, { pixels: false }), []);
});

test('m03d.json still passes on its screen, whose pixels are the same, and no longer hides a pixel difference', () => {
  const changes = readChanges(['m03d']);
  assert.equal(changes.length, 2);
  assert.ok(changes.every((c) => c.app === 'coach' && c.screen === 'session' && c.kind === 'change'));
  const [text, aria] = changes;
  const was = { text: `Session\n${text.before}\nPrice`, dialogs: [], aria: `- heading "Session"\n- text: ${aria.before}`, png: png() };
  const now = { app: 'coach', name: 'session', text: `Session\n${text.after}\nPrice`, dialogs: [], aria: `- heading "Session"\n- text: ${aria.after}`, png: png() };
  assert.deepEqual(compareEnglish(was, now, changes), []);
  assert.deepEqual(compareEnglish(was, { ...now, png: png(0) }, changes).map((f) => f.check), ['english-pixels']);
});

test('english: the package id from the branch, hyphenated ids too, and --id on a detached checkout', () => {
  assert.equal(packageId(null, 'worldwide-f2a'), 'f2a');
  assert.equal(packageId(null, 'worldwide-fz-lock'), 'fz-lock');
  assert.equal(packageId(null, 'worldwide-rel-1'), 'rel-1');
  assert.equal(packageId('f2a', 'HEAD'), 'f2a');
  assert.throws(() => packageId(null, 'HEAD'), /detached; pass --id/);
  assert.throws(() => packageId(null, 'main'), /pass --id <package>; the branch main/);
});

test('english --train with no snapshots for an app says so once and compares nothing', async (t) => {
  if (existsSync(join(E2E, 'snapshots', 'en', 'coach'))) return t.skip('snapshots/en/coach exists');
  const lines = [];
  const r = await english({ apps: ['coach'], train: [], log: (s) => lines.push(s) });
  assert.equal(r.ok, true);
  assert.deepEqual(r.failures, []);
  assert.ok(lines.some((l) => /no package ids given; the english-changes files changed since/.test(l)), lines.join('\n'));
  assert.deepEqual(lines.filter((l) => l.startsWith('coach')), ['coach: no snapshots yet: run english --write (nothing to compare with)']);
});

test('a build is keyed by its real inputs: generated output, ignored and linked folders and .env leave the hash alone', () => {
  const root = mkdtempSync(join(tmpdir(), 'e2e-hash-'));
  const repo = join(root, 'repo');
  const put = (file, text) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), text);
  };
  const git = (...args) => assert.equal(spawnSync('git', args, { cwd: repo }).status, 0, `git ${args.join(' ')}`);
  try {
    put('apps/coach/.gitignore', 'node_modules/\ndist/\n');
    put('apps/coach/package.json', '{}\n');
    put('apps/coach/src/app/index.tsx', 'export default 1;\n');
    put('i18n/en/common.json', '{}\n');
    put('site/index.html', 'not an input\n');
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'start');
    const first = inputHash('coach', repo);
    put('apps/coach/src/i18n/generated/en.ts', 'export default {};\n');
    put('apps/coach/dist/index.html', 'built\n');
    put('apps/coach/.env', 'EXPO_PUBLIC_SUPABASE_URL=https://example.invalid\n');
    put('site/other.html', 'not an input\n');
    mkdirSync(join(root, 'modules', 'x'), { recursive: true });
    symlinkSync(join(root, 'modules'), join(repo, 'apps', 'coach', 'node_modules'));
    assert.equal(inputHash('coach', repo), first);
    assert.deepEqual(inputFiles('coach', repo), ['apps/coach/.gitignore', 'apps/coach/package.json', 'apps/coach/src/app/index.tsx', 'i18n/en/common.json']);
    put('apps/coach/src/app/new.tsx', 'export default 2;\n');
    const second = inputHash('coach', repo);
    assert.notEqual(second, first, 'an untracked file that is not ignored is an input');
    put('i18n/en/common.json', '{"a":"b"}\n');
    assert.notEqual(inputHash('coach', repo), second, 'a catalogue is an input');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a screen blank on the base is listed with a `blank` entry, which explains nothing once the base shows it', () => {
  const checks = (r) => r.map((f) => f.check);
  const shown = { app: 'coach', name: 'calendar-book-12-hour', text: 'Start time\n8:00 am', dialogs: [], aria: '- text: Start time', png: png() };
  const crashed = { app: 'coach', name: 'calendar-book-12-hour', text: '', dialogs: [], aria: '', png: png(3) };
  assert.equal(isBlank(crashed), true);
  assert.equal(isBlank(shown), false);
  assert.equal(isBlank({ text: '  \n', dialogs: [{ type: 'alert', message: 'Oops' }] }), false);
  // Unlisted, the screen that now draws fails; a change entry cannot turn "" into it.
  assert.deepEqual(checks(compareEnglish(crashed, shown, [])), ['english-text', 'english-accessibility']);
  const asChange = [{ app: 'coach', screen: 'calendar-book-12-hour', key: '', before: '', after: shown.text, kind: 'change' }];
  assert.equal(applied('', asChange), '');
  assert.deepEqual(checks(compareEnglish(crashed, shown, asChange)), ['english-text', 'english-accessibility']);
  // Listed as blank on the base: whatever it shows now is taken, pixels too.
  const blank = [{ app: 'coach', screen: 'calendar-book-12-hour', key: '', before: '', after: '', why: 'The base crashes on a 12-hour clock.', kind: 'blank' }];
  assert.deepEqual(compareEnglish(crashed, shown, blank), []);
  // Another screen, or the other app, is not listed by it.
  assert.deepEqual(checks(compareEnglish(crashed, { ...shown, name: 'calendar-book' }, blank)), ['english-text', 'english-accessibility']);
  assert.deepEqual(checks(compareEnglish(crashed, { ...shown, app: 'client' }, blank)), ['english-text', 'english-accessibility']);
  // Once the base draws the screen, the entry explains no difference, and changes no text.
  assert.deepEqual(checks(compareEnglish(shown, { ...shown, text: 'Start time\n08:00' }, blank)), ['english-text']);
  assert.equal(applied(shown.text, blank), shown.text);
});

test('english: a screen past its time limit fails as english-timeout; a DIFF keeps the base screenshot and the differing pixels', () => {
  const ok = { failures: [] };
  const hung = { timedOut: true, failures: [{ check: 'timeout', detail: 'no result after 180 s, while recording it' }] };
  assert.deepEqual(timeoutFailures('social-menu-block', [['this checkout', ok], ['the base', ok]]), []);
  assert.deepEqual(timeoutFailures('social-menu-block', [['this checkout', ok], ['the base', hung]]), [
    { check: 'english-timeout', element: 'social-menu-block', detail: 'the base: no result after 180 s, while recording it' },
  ]);
  const threw = { timedOut: false, error: true, failures: [{ check: 'error', detail: 'locator.click: Timeout 30000ms exceeded., while opening the screen and waiting for it to be ready' }] };
  assert.deepEqual(timeoutFailures('programs-program-given', [['this checkout', threw], ['the base', ok]]), [
    { check: 'english-error', element: 'programs-program-given', detail: 'this checkout: locator.click: Timeout 30000ms exceeded., while opening the screen and waiting for it to be ready' },
  ]);
  const evidence = diffEvidence({ png: png() }, { png: png(2, 5) });
  assert.ok(evidence.base?.length);
  const diff = PNG.sync.read(evidence.diff);
  assert.equal(diff.width, 4);
  // The same pixels, or another size, give the base's screenshot and no difference image; a hung screen gives none.
  assert.equal(diffEvidence({ png: png() }, { png: png() }).diff, null);
  const tall = new PNG({ width: 4, height: 5 });
  tall.data.fill(255);
  assert.deepEqual(diffEvidence({ png: png() }, { png: PNG.sync.write(tall) }).diff, null);
  assert.deepEqual(diffEvidence({ png: null }, { png: png() }), { base: null, diff: null });
});
