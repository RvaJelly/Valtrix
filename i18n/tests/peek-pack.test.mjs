// The format pack of a peeked language (DESIGN 1.5, 1.12; PLAN M5c): build.mjs --app writes it as a small asset of
// its own beside the peek bundle, the same pack as the full bundle's, and each loader lists it for the languages it
// lists, so peek() has a language's formatters without reading its full bundle.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadersWithPacks } from '../tools/lib/app.mjs';
import { main } from '../tools/lib/build-main.mjs';
import { REPO, output, read } from './fixtures/engine/helpers.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const generated = (out, app) => join(out, 'apps', app, 'src', 'i18n', 'generated');
const json = (dir, file) => JSON.parse(read(dir, file));
let out;
let gen;

async function build(argv, env = {}) {
  const o = output();
  const code = await main(argv, { log: o.log, error: o.error, env });
  return { code, errors: o.out.error.join('\n') };
}

before(async () => {
  out = mkdtempSync(join(tmpdir(), 'i18n-peek-pack-'));
  const r = await build(['--app', 'coach', '--root', REPO, '--out', out]);
  assert.equal(r.code, 0, r.errors);
  gen = generated(out, 'coach');
});
after(() => rmSync(out, { recursive: true, force: true }));

test('a format asset per listed language: the full bundle’s pack, gaps filled, and no messages', () => {
  assert.deepEqual(json(gen, 'bundles/format/zu.i18n'), {
    v: 1,
    locale: 'zu',
    format: { lang: 'zu', gaps: ['words.today'], decimal: '.', words: { today: 'Namuhla' } },
  });
  for (const code of ['zu', 'ru']) assert.deepEqual(json(gen, `bundles/format/${code}.i18n`).format, json(gen, `bundles/${code}.i18n`).format, code);
  assert.equal(json(gen, 'bundles/format/ru.i18n').format, null, 'no pack yet for ru: English’s, as in the app');
  assert.deepEqual(readdirSync(join(gen, 'bundles/format')).sort(), ['ru.i18n', 'zu.i18n'], 'the languages of the loaders only');
});

test('each loader lists the packs of its own languages; the fallback lists none', () => {
  const packs = (file) => /export const formatPacks: Record<string, number> = \{([^}]*)\};\n$/.exec(read(gen, file))?.[1].trim();
  assert.equal(packs('loaders.web.ts'), "'zu': require('./bundles/format/zu.i18n'),\n  'ru': require('./bundles/format/ru.i18n'),");
  assert.equal(packs('loaders.native.ts'), "'ru': require('./bundles/format/ru.i18n'),");
  assert.equal(packs('loaders.ts'), '');
  assert.match(loadersWithPacks('web', []), /formatPacks: Record<string, number> = \{\n\};\n$/);
  assert.doesNotMatch(loadersWithPacks('web', []), /require\(|eslint-disable/);
});

test('--check compares the format assets', async () => {
  const check = () => build(['--app', 'coach', '--root', REPO, '--out', out, '--check']);
  assert.equal((await check()).code, 0);
  const file = join(gen, 'bundles/format/zu.i18n');
  const was = readFileSync(file, 'utf8');
  writeFileSync(file, was.replace('Namuhla', 'x'));
  try {
    const r = await check();
    assert.equal(r.code, 1);
    assert.match(r.errors, /differs: .*bundles\/format\/zu\.i18n/);
  } finally {
    writeFileSync(file, was);
  }
});

test('the real apps: every listed language has its pack asset, a small part of its full bundle', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'i18n-peek-pack-real-'));
  try {
    const r = await build(['--app', 'coach', '--app', 'client', '--root', ROOT, '--out', dir], { EXPO_PUBLIC_I18N_ALL: '1', EXPO_PUBLIC_I18N_PSEUDO: '1' });
    assert.equal(r.code, 0, r.errors);
    for (const app of ['coach', 'client']) {
      const g = generated(dir, app);
      const codes = readdirSync(join(g, 'bundles')).filter((f) => f.endsWith('.i18n'));
      assert.ok(codes.includes('ar-XB.i18n') && codes.includes('en-XA.i18n'));
      for (const f of codes) {
        assert.ok(existsSync(join(g, 'bundles/format', f)), `${app} ${f}`);
        const pack = read(g, `bundles/format/${f}`);
        const full = read(g, `bundles/${f}`);
        assert.deepEqual(JSON.parse(pack).format, JSON.parse(full).format, `${app} ${f}`);
        assert.ok(pack.length * 4 < full.length, `${app} ${f}: ${pack.length} of ${full.length}`);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
