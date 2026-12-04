// The counting scanner (i18n/tools/literals.mjs, DESIGN 10.3): its counts on five sample files equal hand counts, it
// reports the same places as ESLint, and --check, --write, --init, --file and --keys behave as PLAN F1c says.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import * as literals from '../tools/literals.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const FIXTURES = path.join(HERE, 'fixtures', 'literals');
const require = createRequire(import.meta.url);
const appRequire = createRequire(path.join(ROOT, 'apps', 'coach', 'package.json'));
const plugin = require('../eslint/index.cjs');
const { RULES } = require('../eslint/walk.cjs');

// Counted by hand from the samples (each sample's head comment marks its findings).
const HAND = {
  'apps/coach/src/lib/sample-words.ts': { 'no-literal-text': 9, 'i18n-ignore': 1 },
  'apps/coach/src/components/sample-row.tsx': { 'no-literal-text': 20, 'no-plural-ternary': 5, 'no-concat-text': 4 },
  'apps/client/src/components/sample-sides.tsx': { 'no-literal-text': 1, 'no-physical-sides': 9, 'no-static-fonts': 2 },
  'apps/client/src/app/sample-ltr.tsx': { 'no-literal-text': 1, 'no-physical-sides': 1, 'eslint-disable': 1 },
  'apps/coach/src/lib/sample-t.ts': { 'no-plural-ternary': 1, 'no-concat-text': 4, 'no-top-level-t': 2 },
};
// The lines of sample 1's findings, [1] to [9].
const WORDS_LINES = [8, 9, 15, 16, 17, 24, 27, 31, 38];

function capture(args) {
  const out = [];
  const err = [];
  const code = literals.main(args, (s) => out.push(s), (s) => err.push(s));
  return { code, out: out.join('\n'), err: err.join('\n') };
}

describe('counts on the samples', () => {
  it('equal the hand counts, file by file and rule by rule', () => {
    const scan = literals.scanTree(FIXTURES);
    assert.deepEqual(scan.files, HAND);
    assert.equal(scan.scanned, 5, 'the owner-centre and src/i18n samples are out of scope');
  });

  it('put sample 1 findings on the lines marked [1] to [9]', () => {
    const r = literals.scanFile(FIXTURES, 'apps/coach/src/lib/sample-words.ts');
    assert.deepEqual(r.findings.map((f) => f.line), WORDS_LINES);
    assert.deepEqual(r.ignores, [{ line: 40, reason: 'a brand line that is not language (test value)' }]);
  });

  it('read a file with a byte order mark the way ESLint does', () => {
    const text = fs.readFileSync(path.join(FIXTURES, 'apps/coach/src/components/sample-row.tsx'), 'utf8');
    const plain = literals.scanText('sample-row.tsx', text);
    const bom = literals.scanText('sample-row.tsx', String.fromCharCode(0xfeff) + text);
    assert.deepEqual(bom.counts, plain.counts);
    assert.deepEqual(bom.findings.map((f) => [f.line, f.column]), plain.findings.map((f) => [f.line, f.column]));
  });
});

describe('the scanner and ESLint', () => {
  const { Linter } = appRequire('eslint');
  const tsParser = appRequire('@typescript-eslint/parser');
  const config = (inline) => [
    {
      files: ['**/*.ts', '**/*.tsx'],
      languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
      linterOptions: { noInlineConfig: !inline, reportUnusedDisableDirectives: 'off' },
      plugins: { voltrix: plugin },
      rules: Object.fromEntries(RULES.map((r) => [`voltrix/${r}`, 'warn'])),
    },
  ];
  const eslintPlaces = (file, inline = false) => {
    const linter = new Linter({ cwd: FIXTURES });
    const text = fs.readFileSync(path.join(FIXTURES, file), 'utf8');
    return linter
      .verify(text, config(inline), path.join(FIXTURES, file))
      .filter((m) => m.ruleId && m.ruleId.startsWith('voltrix/'))
      .map((m) => `${m.ruleId.slice('voltrix/'.length)} ${m.line}:${m.column}-${m.endLine}:${m.endColumn}`)
      .sort();
  };
  const scannerPlaces = (file) => {
    const r = literals.scanFile(FIXTURES, file);
    const text = fs.readFileSync(path.join(FIXTURES, file), 'utf8');
    const lc = (pos) => {
      const before = text.slice(0, pos).split('\n');
      return `${before.length}:${before[before.length - 1].length + 1}`;
    };
    return r.findings.map((f) => `${f.rule} ${lc(f.start)}-${lc(f.end)}`).sort();
  };

  for (const file of Object.keys(HAND)) {
    it(`report the same places in ${file}`, () => {
      const places = scannerPlaces(file);
      assert.ok(places.length > 0);
      assert.deepEqual(eslintPlaces(file), places);
    });
  }

  it('differ only where an eslint-disable silences ESLint, and the scanner counts the comment too', () => {
    const file = 'apps/client/src/app/sample-ltr.tsx';
    const silenced = eslintPlaces(file, true);
    const all = scannerPlaces(file);
    assert.deepEqual(all.filter((p) => !p.startsWith('no-literal-text ')), silenced);
    assert.equal(all.length, silenced.length + 1);
    assert.equal(literals.scanFile(FIXTURES, file).counts['eslint-disable'], 1);
  });

  it('both leave src/i18n alone, and the owner centre but for ESLint\'s rules about drawing', () => {
    // The owner centre stays English (decision 19), so no rule about words reports it and the scanner does not count
    // it. It is drawn like any screen, so ESLint's no-physical-sides reports its marginLeft (PLAN M03c); lint holds
    // that rule at error, so no baseline needs it.
    const places = {
      'apps/coach/src/components/owner/sample-owner.tsx': ['no-physical-sides 5:25-5:35'],
      'apps/coach/src/i18n/sample-runtime.ts': [],
    };
    for (const file of Object.keys(places)) {
      assert.deepEqual(eslintPlaces(file), places[file]);
      const r = capture(['--root', FIXTURES, '--file', file]);
      assert.equal(r.code, 0);
      assert.match(r.out, /not in scope/);
    }
  });
});

describe('--check, --write, --init, --file and --keys', () => {
  let dir;
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  const baseline = () => JSON.parse(read('i18n/literals-baseline.json'));
  const run = (...args) => capture(['--root', dir, ...args]);

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voltrix-literals-'));
    for (const rel of Object.keys(HAND)) write(rel, fs.readFileSync(path.join(FIXTURES, rel), 'utf8'));
    fs.mkdirSync(path.join(dir, 'i18n'));
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('--check needs a baseline; --init writes the first one and only once', () => {
    assert.equal(run('--check').code, 1);
    const init = run('--init');
    assert.equal(init.code, 0, init.err);
    const doc = baseline();
    assert.deepEqual(doc.files, HAND);
    assert.equal(doc.totals['no-literal-text'], 31);
    assert.deepEqual(doc.ignores['apps/coach/src/lib/sample-words.ts'], [
      { line: 40, reason: 'a brand line that is not language (test value)' },
    ]);
    const again = run('--init');
    assert.equal(again.code, 1);
    assert.match(again.err, /exists/);
  });

  it('--check passes when nothing rose', () => {
    const r = run('--check');
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /passed/);
  });

  it('--check fails when a count rises, and --write refuses to raise it', () => {
    const rel = 'apps/coach/src/lib/sample-t.ts';
    const was = read(rel);
    write(rel, `${was}\nexport const extra = () => 'One more sentence';\n`);
    const r = run('--check');
    assert.equal(r.code, 1);
    assert.match(r.err, /sample-t\.ts: no-literal-text 0 -> 1/);
    const before = read('i18n/literals-baseline.json');
    const w = run('--write');
    assert.equal(w.code, 1);
    assert.match(w.err, /refused/);
    assert.equal(read('i18n/literals-baseline.json'), before);
    write(rel, was);
  });

  it('--check fails on a new file with counts, and --write refuses to add it', () => {
    write('apps/client/src/lib/new-words.ts', "export const word = (n: number) => (n === 1 ? 'One' : 'Many');\n");
    const r = run('--check');
    assert.equal(r.code, 1);
    assert.match(r.err, /new-words\.ts: a file the baseline does not list has counts/);
    assert.equal(run('--write').code, 1);
    // An i18n-ignore line is a count too: a new file may not carry one (DESIGN 10.3).
    write('apps/client/src/lib/new-words.ts', "// i18n-ignore: a test value\nexport const sample = 'Jane Doe';\n");
    const ig = run('--check');
    assert.equal(ig.code, 1);
    assert.match(ig.err, /new-words\.ts: a file the baseline does not list has counts \(i18n-ignore 1\); a new file may not carry/);
    assert.equal(run('--write').code, 1);
    fs.rmSync(path.join(dir, 'apps/client/src/lib/new-words.ts'));
    write('apps/client/src/lib/clean.ts', "export const route = '/clients/new';\n");
    assert.equal(run('--check').code, 0, 'a new file without counts is fine');
  });

  it('--check fails on a new eslint-disable comment', () => {
    const rel = 'apps/coach/src/lib/sample-words.ts';
    const was = read(rel);
    write(rel, was.replace("export const HELP_LINE = 'kg'; // [9]", "// eslint-disable-next-line voltrix/no-literal-text\nexport const HELP_LINE = 'kg';"));
    const r = run('--check');
    assert.equal(r.code, 1);
    assert.match(r.err, /eslint-disable 0 -> 1/);
    write(rel, was);
  });

  it('an i18n-ignore may take the place of a literal finding, not come on top', () => {
    const rel = 'apps/coach/src/lib/sample-words.ts';
    const was = read(rel);
    // [9] becomes an ignored line: no-literal-text 9 -> 8, i18n-ignore 1 -> 2.
    write(rel, was.replace("export const HELP_LINE = 'kg'; // [9]", "export const HELP_LINE = 'kg'; // i18n-ignore: a unit symbol test value"));
    assert.equal(run('--check').code, 0);
    // A new line with its own ignore: no-literal-text stays 9, i18n-ignore 1 -> 2.
    write(rel, `${was}// i18n-ignore: a test value\nexport const more = 'Jane Doe';\n`);
    const r = run('--check');
    assert.equal(r.code, 1);
    assert.match(r.err, /i18n-ignore 1 -> 2/);
    write(rel, was);
  });

  it('--write lowers counts and drops files at zero or gone', () => {
    const rel = 'apps/coach/src/components/sample-row.tsx';
    write(rel, read(rel).replace("{'Nothing yet'}", '{null}'));
    fs.rmSync(path.join(dir, 'apps/coach/src/lib/sample-t.ts'));
    const r = run('--write');
    assert.equal(r.code, 0, r.err);
    const doc = baseline();
    assert.equal(doc.files[rel]['no-literal-text'], 19);
    assert.equal(doc.files['apps/coach/src/lib/sample-t.ts'], undefined);
    assert.equal(doc.totals['no-top-level-t'], 0);
    assert.equal(run('--check').code, 0);
  });

  it('--check --zero fails while counts other than i18n-ignore are left', () => {
    const r = run('--check', '--zero');
    assert.equal(r.code, 1);
    assert.match(r.err, /must be 0/);
  });

  it('--file lists findings and exits 1 while there are any; 0 for a clean or out-of-scope file', () => {
    const r = run('--file', 'apps/client/src/components/sample-sides.tsx');
    assert.equal(r.code, 1);
    assert.match(r.out, /sample-sides\.tsx:10:39 {2}no-physical-sides {2}marginLeft/);
    assert.match(r.out, /sample-sides\.tsx: 12 \(/);
    const clean = run('--file', 'apps/client/src/lib/clean.ts');
    assert.equal(clean.code, 0);
    assert.match(clean.out, /clean\.ts: 0/);
  });

  it('--file with --json prints one JSON document for all the files, and keeps the exit code', () => {
    const files = ['apps/client/src/components/sample-sides.tsx', 'apps/client/src/lib/clean.ts', 'apps/coach/src/i18n/sample-runtime.ts'];
    write(files[2], fs.readFileSync(path.join(FIXTURES, files[2]), 'utf8'));
    const r = run(...files.flatMap((f) => ['--file', f]), '--json');
    assert.equal(r.code, 1);
    const doc = JSON.parse(r.out);
    assert.equal(doc.found, 12);
    assert.deepEqual(doc.files.map((f) => [f.file, f.inScope, f.found]), [
      [files[0], true, 12],
      [files[1], true, 0],
      [files[2], false, 0],
    ]);
    assert.equal(doc.files[0].counts['no-physical-sides'], 9);
    assert.equal(doc.files[0].findings.length, 12);
    const clean = run('--file', files[1], '--json');
    assert.equal(clean.code, 0);
    assert.equal(JSON.parse(clean.out).found, 0);
  });

  it('--keys lists the catalogue keys the code names', () => {
    const r = run('--keys');
    assert.equal(r.code, 0);
    const keys = JSON.parse(r.out).keys;
    const names = keys.map((k) => k.key);
    assert.ok(names.includes('coach.clients.rowTitle'));
    const row = keys.find((k) => k.key === 'coach.clients.rowTitle');
    assert.deepEqual([row.file, row.line], ['apps/coach/src/lib/sample-words.ts', 36]);
    assert.ok(!names.includes('coach.sample.label'), 'sample-t.ts was removed above');
  });
});

describe('the committed baseline', () => {
  it('is well formed: per-file counts above zero, totals that add up', () => {
    const doc = literals.readBaseline(path.join(ROOT, 'i18n', 'literals-baseline.json'));
    assert.deepEqual(doc.rules, literals.COUNTED);
    assert.deepEqual(doc.totals, literals.totals(doc.files));
    for (const [file, counts] of Object.entries(doc.files)) {
      assert.match(file, /^apps\/(coach|client)\/src\//);
      for (const [k, v] of Object.entries(counts)) {
        assert.ok(literals.COUNTED.includes(k), k);
        assert.ok(Number.isInteger(v) && v > 0, `${file} ${k}`);
      }
    }
  });
});
