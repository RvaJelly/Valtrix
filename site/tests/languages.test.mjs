// The invite page's languages (design-worldwide §9.2, Appendix C): the files in src/i/l/ are what the catalogues
// give, the hand-made Afrikaans and Arabic are what their seeded translations give, and the page picks a language
// exactly as the apps do.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { aliasTable, matchLocale } from '../../i18n/core/locale.ts';
import { loadAll } from '../../i18n/tools/lib/catalog.mjs';
import { Compiler } from '../../i18n/tools/lib/compile.mjs';
import { KEPT, aliases, siteKeys, strings } from '../../i18n/tools/lib/targets/site.mjs';
import { REPO, SITE, buildTo, loadInviteCore } from './helpers.mjs';

const site = loadInviteCore();
const index = JSON.parse(readFileSync(join(SITE, 'src/i/l/index.json'), 'utf8'));
const locales = JSON.parse(readFileSync(join(REPO, 'i18n/locales.json'), 'utf8'));
const ALL = locales.filter((l) => !l.pseudo).map((l) => l.code);

test('the language files are what the catalogues give (node i18n/tools/build.mjs --site --check)', () => {
  const r = spawnSync(process.execPath, ['i18n/tools/build.mjs', '--site', '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
});

test('today’s Afrikaans and Arabic files are what their seeded translations give, byte for byte', () => {
  const catalog = loadAll(join(REPO, 'i18n'));
  const ctx = { catalog, compiler: new Compiler(catalog.en, catalog.tr) };
  const keys = siteKeys(catalog.en);
  for (const code of KEPT) {
    const r = strings(ctx, code, keys);
    assert.equal(r.error, undefined, code);
    for (const key of keys) {
      const t = catalog.tr.get(code)?.get(key);
      assert.ok(t, `${code}: ${key} is translated`);
    }
    assert.equal(`${JSON.stringify(r.strings, null, 2)}\n`, readFileSync(join(SITE, 'src/i/l', `${code}.json`), 'utf8'), code);
  }
});

test('the quotes of the app’s labels are the app’s English for now, in both seeds', () => {
  const en = JSON.parse(readFileSync(join(SITE, 'src/i/l/en.json'), 'utf8'));
  assert.ok(en.openNote.includes('“I have an invite code”'));
  assert.ok(en.iosNote.includes('“I have an invite code” on Home'));
  const ar = JSON.parse(readFileSync(join(SITE, 'src/i/l/ar.json'), 'utf8'));
  assert.ok(ar.openNote.includes('«I have an invite code»'));
});

describe('index.json', () => {
  test('lists every right-to-left language, Pashto and Sorani with them', () => {
    const rtl = locales.filter((l) => !l.pseudo && l.dir === 'rtl').map((l) => l.code).sort();
    assert.deepEqual(index.rtl, rtl);
    for (const code of ['ar', 'fa', 'he', 'ur', 'ps', 'ckb']) assert.ok(index.rtl.includes(code), code);
  });

  test('its alias table is the apps’ matching rules, each variant listed as itself', () => {
    assert.deepEqual(index.aliases, aliases());
    for (const [from, to] of Object.entries(aliasTable())) assert.equal(index.aliases[from], to, from);
    // Every entry means what the apps' matcher makes of it, when the language is offered.
    for (const [from, to] of Object.entries(index.aliases)) {
      if (ALL.includes(to)) assert.equal(matchLocale(from, ALL), to, from);
    }
  });

  test('names each language in its own words, English first', () => {
    const own = new Map(locales.map((l) => [l.code, l.own]));
    assert.equal(index.languages[0].code, 'en');
    for (const l of index.languages) assert.equal(l.name, own.get(l.code), l.code);
  });
});

describe('type per script in site.css (design-worldwide §6.2, §9.2)', () => {
  const css = readFileSync(join(SITE, 'src/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // The rules whose selectors are all html:lang(<code>), in order, with their custom properties.
  const rules = [];
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const list = selectors.split(',').map((s) => s.trim());
    const langs = list.map((s) => /^html:lang\(([a-zA-Z-]+)\)$/.exec(s)?.[1]);
    if (!langs.length || langs.some((l) => !l)) continue;
    const props = Object.fromEntries([...body.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
    rules.push({ langs, props });
  }
  const varsFor = (code) => {
    const out = {};
    for (const r of rules) if (r.langs.some((l) => code === l || code.startsWith(`${l}-`))) Object.assign(out, r.props);
    return out;
  };
  const FONT = { Inter: "'Inter'", 'Noto Kufi Arabic': "'Noto Kufi Arabic'", 'Noto Nastaliq Urdu': "'Noto Nastaliq Urdu'" };
  const fontOf = (value) => (value === undefined ? null : value === 'var(--system-font)' ? 'system' : value.split(',')[0].trim());
  const plain = ['latin', 'cyrillic-greek'];

  test('every language gets the headings, body, uppercase and letter spacing of its row', () => {
    assert.ok(rules.length > 0, 'site.css has html:lang() rules');
    for (const l of locales.filter((x) => !x.pseudo)) {
      const v = varsFor(l.code);
      const { class: cls, heading, body } = l.fonts;
      const noCaps = (!plain.includes(cls) && l.code !== 'hy') || ['tr', 'az', 'ga', 'el'].includes(l.code);
      assert.equal(v['--caps'] ?? 'uppercase', noCaps ? 'none' : 'uppercase', `${l.code} uppercase`);
      assert.equal(v['--track'] ?? '1', plain.includes(cls) ? '1' : '0', `${l.code} letter spacing`);
      assert.equal(fontOf(v['--display-font']), heading === 'Chakra Petch' ? null : FONT[heading] ?? 'system', `${l.code} headings`);
      assert.equal(fontOf(v['--text-font']), body === 'Inter' ? null : FONT[body] ?? 'system', `${l.code} body`);
    }
  });

  test('the site has every font file the rules name, each with its unicode-range', () => {
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
    const families = new Set(faces.map((f) => /font-family:\s*'([^']+)'/.exec(f)[1]));
    for (const family of ['Inter', 'Chakra Petch', 'Noto Kufi Arabic', 'Noto Nastaliq Urdu']) assert.ok(families.has(family), family);
    const clientFonts = readFileSync(join(REPO, 'apps/client/public/index.html'), 'utf8');
    for (const f of faces) {
      const file = /url\('asset:fonts\/([^']+)'\)/.exec(f)[1];
      if (/^(Inter|ChakraPetch)-[A-Za-z]+\.woff2$/.test(file)) continue; // the Latin files, as before
      const range = /unicode-range:\s*([^;]+);/.exec(f)?.[1];
      assert.ok(range, `${file} has a unicode-range`);
      assert.ok(clientFonts.includes(`/fonts/${file}') format('woff2');`), `${file} is one of the client app's`);
      const clientFace = clientFonts.slice(clientFonts.indexOf(`/fonts/${file}'`));
      assert.equal(/unicode-range:\s*([^;]+);/.exec(clientFace)[1], range, `${file}: the client app's unicode-range`);
    }
  });
});

describe('the page picks a language exactly as the apps do (matchLocale in i18n/core/locale.ts)', () => {
  const languages = [
    ...new Set([
      ...ALL.map((c) => c.split('-')[0]),
      ...Object.keys(aliasTable()).map((k) => k.split('-')[0]),
      'ku', 'sr', 'yi', 'jv', 'xx', 'EN', 'Zh',
    ]),
  ];
  const scripts = ['', 'Latn', 'Arab', 'Hans', 'Hant', 'Cyrl', 'hant', 'Jpan'];
  const regions = ['', 'TW', 'HK', 'MO', 'CN', 'SG', 'PT', 'BR', 'AO', 'ES', 'MX', '419', 'US', 'IQ', 'IL', 'NO', 'ZA', 'GB', 'tw'];
  const tags = [];
  for (const l of languages)
    for (const s of scripts) for (const r of regions) tags.push([l, s, r].filter(Boolean).join('-'));
  tags.push(
    'en_ZA.UTF-8', 'pt_PT', 'zh_TW@calendar=x', 'es-rMX', 'zh-Hant-TW-u-nu-hanidec', 'ar-x-private', 'C', 'POSIX',
    'und', '*', '', ' ', 'e', 'english', 'en--GB', '../en', '<b>', 'en-', 'zh-',
  );
  const visibleToday = index.languages.map((l) => l.code);
  const sets = [
    ['every language', ALL],
    ['the page today', visibleToday],
    ['no variants', ALL.filter((c) => !['zh-Hant', 'pt-PT', 'es-419'].includes(c))],
    ['only the variants', ['en', 'zh-Hant', 'pt-PT', 'es-419']],
    ['English alone', ['en']],
  ];

  for (const [name, codes] of sets) {
    test(`${name}: ${tags.length} tags`, () => {
      for (const tag of tags) assert.equal(site.matchLanguage(tag, codes, index.aliases), matchLocale(tag, codes), tag);
    });
  }

  test('the page has the alias table whenever a listed language needs it', () => {
    const built = buildTo();
    const script = built.files.find((f) => /^assets\/invite\.[0-9a-f]+\.js$/.test(f));
    const siteData = JSON.parse(/^var VOLTRIX_SITE = (.*);$/m.exec(built.read(script))[1]);
    if (siteData.aliases) {
      assert.deepEqual(siteData.aliases, index.aliases);
      return;
    }
    // site/build.mjs doesn't hand the table to the page yet: the page must pick the same without it.
    for (const tag of tags) {
      assert.equal(
        site.matchLanguage(tag, visibleToday, {}),
        site.matchLanguage(tag, visibleToday, index.aliases),
        `${tag}: a listed language needs index.json's aliases; site/build.mjs must pass them to the page (VOLTRIX_SITE.aliases)`,
      );
    }
  });

  test('the visitor’s list and the link’s language, against the apps’ first match', () => {
    for (const [, codes] of sets) {
      for (let i = 0; i + 2 < tags.length; i += 7) {
        const wanted = [tags[i], tags[i + 1], tags[i + 2]];
        const first = wanted.map((t) => matchLocale(t, codes)).find((m) => m !== null) ?? 'en';
        assert.deepEqual({ ...site.pickLanguage(null, wanted, codes, index.aliases) }, { lang: first, explicit: false });
        const asked = matchLocale(tags[i], codes);
        if (asked) assert.deepEqual({ ...site.pickLanguage(tags[i], [], codes, index.aliases) }, { lang: asked, explicit: true });
      }
    }
  });
});
