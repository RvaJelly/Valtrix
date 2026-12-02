// The provenance check (i18n/tools/provenance.mjs, DESIGN 12.1) on a planted base and change: a throwaway git
// repository whose base commit holds the code a package replaces, and whose change adds catalogue texts.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import * as provenance from '../tools/provenance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.join(HERE, '..', 'tools', 'provenance.mjs');
// A no-break space: the JSX below writes it as &nbsp;, the catalogue as the character itself.
const NBSP = String.fromCharCode(0xa0);

let dir;
let base;
const git = (...args) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], {
    cwd: dir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
};
const json = (obj) => JSON.stringify(obj, null, 2) + '\n';
const run = (args) => {
  const out = [];
  const err = [];
  const code = provenance.main(['--root', dir, ...args], (s) => out.push(s), (s) => err.push(s));
  return { code, out: out.join('\n'), err: err.join('\n') };
};

// The code at the base commit: texts the package will move into its catalogue.
const SCREEN = `import { Alert, Text } from 'react-native';

export function Screen({ n, count, method, day, name }) {
  const clients = n === 1 ? '1 client' : \`\${n} clients\`;
  const how = method === 'cash' ? 'in cash' : 'by card';
  Alert.alert('Delete this photo?', "It's gone for good.");
  return (
    <>
      <Text>{clients}</Text>
      <Text>
        Tap <Text style={{ fontWeight: '700' }}>Save</Text> to keep it
      </Text>
      <Text>{\`Paid \${how} on \${day}\`}</Text>
      <Text>Tap “Save” first</Text>
      <Text>{count === 1 ? 'Book 1 session' : \`Book \${count} sessions\`}</Text>
      <Text>Message&nbsp;{name}</Text>
    </>
  );
}
`;
const PUSH_WEB = `export const DENIED = 'Notifications are off in this browser.';\n`;
const MIGRATION = `create function book() returns void as $$
begin
  raise exception 'You can only book in the future.';
end $$ language plpgsql;
`;
const OTHER = `export const ELSEWHERE = 'Only in a file the package does not own';\n`;

// What the package adds to i18n/en/coach/screen.json.
const ADDED = {
  old: { text: 'Old text', fit: 'row' },
  delete: { text: 'Delete this photo?', fit: 'body' },
  gone: { text: "It''s gone for good.", fit: 'body' },
  clients: { text: '{count, plural, one {# client} other {# clients}}', fit: 'row' },
  tap: { text: 'Tap <b>Save</b> to keep it', fit: 'body' },
  paid: { text: 'Paid {method, select, cash {in cash} other {by card}} on {day, date, dayMonth}', fit: 'row' },
  saveLabel: { text: 'Save', fit: 'button' },
  first: { text: 'Tap “{@coach.screen.saveLabel}” first', fit: 'body' },
  book: { text: '{count, plural, one {Book # session} other {Book # sessions}}', fit: 'button' },
  message: { text: `Message${NBSP}{name}`, fit: 'button' },
  denied: { text: 'Notifications are off in this browser.', fit: 'body' },
};

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voltrix-provenance-'));
  execFileSync('git', ['init', '-q', '-b', 'main', dir]);
  write('apps/coach/src/app/screen.tsx', SCREEN);
  write('apps/coach/src/lib/push.web.ts', PUSH_WEB);
  write('apps/coach/src/lib/other.ts', OTHER);
  write('supabase/migrations/20250101000000_book.sql', MIGRATION);
  write('i18n/en/coach/screen.json', json({ old: { text: 'Old text', fit: 'row' } }));
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  base = git('rev-parse', 'HEAD');
  write('i18n/en/coach/screen.json', json(ADDED));
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const OWNED = ['apps/coach/src/app/screen.tsx', 'apps/coach/src/lib/push.web.ts', 'supabase/migrations/20250101000000_book.sql'];

describe('messages taken apart (DESIGN 12.1)', () => {
  it('arguments as {}, each plural or select branch alone, tags dropped, references resolved, quoting undone', () => {
    const resolve = (k) => (k === 'coach.screen.saveLabel' ? 'Save' : null);
    assert.deepEqual(provenance.partsOf('Paid {method, select, cash {in cash} other {by card}} on {day, date, dayMonth}'), [
      ['Paid {} on {}'],
      ['in cash'],
      ['by card'],
    ]);
    assert.deepEqual(provenance.partsOf('{count, plural, one {# client} other {# clients}}'), [['{} client', '1 client'], ['{} clients']]);
    assert.deepEqual(provenance.partsOf('Tap <b>Save</b> to keep {name}'), [['Tap Save to keep {}']]);
    assert.deepEqual(provenance.partsOf('Tap “{@coach.screen.saveLabel}” first', resolve), [['Tap “Save” first']]);
    assert.deepEqual(provenance.partsOf("It''s '{'not an argument'}'"), [["It's {not an argument}"]]);
    assert.deepEqual(provenance.variantsOf('Paid {method, select, cash {in cash} other {by card}} on {day}'), [
      ['Paid in cash on {}'],
      ['Paid by card on {}'],
    ]);
  });

  it('reads the base copies: literals, templates, JSX texts and whole JSX elements, SQL strings', () => {
    const lits = provenance.literalsOf('screen.tsx', SCREEN);
    for (const s of ['1 client', '{} clients', 'Tap Save to keep it', 'Paid {} on {}', 'Tap “Save” first', `Message${NBSP}{}`]) {
      assert.ok(lits.has(s), s);
    }
    assert.ok(provenance.literalsOf('x.sql', MIGRATION).has('You can only book in the future.'));
  });
});

describe('provenance.mjs on a planted base and change', () => {
  it('finds every added text in the base copies of the owned files', () => {
    const r = provenance.check({ root: dir, base, files: OWNED });
    assert.deepEqual(r.missing, []);
    assert.equal(r.added, 10, 'old is unchanged and not checked');
    assert.equal(r.found, 10);
  });

  it('fails on a text the base copies do not have, naming it', () => {
    write('i18n/en/coach/screen.json', json({ ...ADDED, invented: { text: 'A sentence nobody wrote', fit: 'body' } }));
    const r = run(['--base', base, '--files', ...OWNED]);
    assert.equal(r.code, 1);
    assert.match(r.err, /coach\.screen\.invented .*A sentence nobody wrote/);
    assert.match(r.err, /1 neither/);
  });

  it('fails when the words changed: a changed apostrophe, a changed text of an old key', () => {
    write('i18n/en/coach/screen.json', json({ ...ADDED, old: { text: 'Old words', fit: 'row' }, gone: { text: 'It’s gone for good.', fit: 'body' } }));
    const r = provenance.check({ root: dir, base, files: OWNED });
    assert.deepEqual(r.missing.map((m) => m.key), ['coach.screen.gone', 'coach.screen.old']);
  });

  it('passes a text the english-changes file lists, by key or by its after', () => {
    write('i18n/en/coach/screen.json', json({ ...ADDED, old: { text: 'Old words', fit: 'row' }, invented: { text: 'A sentence nobody wrote', fit: 'body' } }));
    write(
      'docs/worldwide/english-changes/x1.json',
      json([
        { app: 'coach', screen: 'screen', key: 'coach.screen.old', before: 'Old text', after: 'Old words', why: 'clearer', kind: 'change' },
        { app: 'coach', screen: 'screen', key: 'coach.screen.other', before: 'Nothing', after: 'A sentence nobody wrote', why: 'new', kind: 'change' },
      ]),
    );
    const r = run(['--base', base, '--files', ...OWNED]);
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /2 listed in docs\/worldwide\/english-changes\/x1\.json/);
    fs.rmSync(path.join(dir, 'docs'), { recursive: true });
    write('i18n/en/coach/screen.json', json(ADDED));
  });

  it('looks only in the files given, at the base commit', () => {
    write('i18n/en/coach/screen.json', json({ ...ADDED, elsewhere: { text: 'Only in a file the package does not own', fit: 'body' } }));
    assert.deepEqual(provenance.check({ root: dir, base, files: OWNED }).missing.map((m) => m.key), ['coach.screen.elsewhere']);
    // A text written into an owned file after the base does not count.
    write('apps/coach/src/lib/push.web.ts', `${PUSH_WEB}export const NEW = 'Written after the base';\n`);
    write('i18n/en/coach/screen.json', json({ ...ADDED, late: { text: 'Written after the base', fit: 'body' } }));
    assert.deepEqual(provenance.check({ root: dir, base, files: OWNED }).missing.map((m) => m.key), ['coach.screen.late']);
    write('apps/coach/src/lib/push.web.ts', PUSH_WEB);
    write('i18n/en/coach/screen.json', json(ADDED));
  });

  it('expands globs, and reads a committed change with --head', () => {
    git('add', '-A');
    git('commit', '-q', '-m', 'change');
    const head = git('rev-parse', 'HEAD');
    const r = provenance.check({ root: dir, base, head, files: ['apps/coach/src/**', 'supabase/migrations/*.sql'] });
    assert.deepEqual(r.missing, []);
    assert.ok(r.files.includes('apps/coach/src/app/screen.tsx'));
    assert.ok(r.files.includes('supabase/migrations/20250101000000_book.sql'));
  });

  it('runs as a command: exit 0, 1, and 2 for wrong arguments', () => {
    const ok = spawnSync(process.execPath, [TOOL, '--root', dir, '--base', base, '--files', ...OWNED], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /10 added or changed text\(s\): 10 found/);
    const missing = spawnSync(process.execPath, [TOOL, '--root', dir, '--base', base, '--files', 'apps/coach/src/lib/other.ts'], { encoding: 'utf8' });
    assert.equal(missing.status, 1);
    const wrong = spawnSync(process.execPath, [TOOL, '--root', dir, '--files', 'x'], { encoding: 'utf8' });
    assert.equal(wrong.status, 2);
    assert.equal(run(['--base', 'no-such-commit', '--files', 'x']).code, 2);
  });
});
