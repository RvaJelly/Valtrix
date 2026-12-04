// The apps' type per script (apps/*/src/constants/theme.ts, DESIGN 6.2 and 6.4): scriptInfo() agrees with
// i18n/locales.json `fonts`, follows DESIGN 6.2's table, keeps English exactly as it was, and applyScript() rebuilds
// Type and Fonts in place and redraws the themed() sheets. theme.ts runs under each app's own test loader
// (apps/*/tests/loader.mjs, React Native stubbed, Platform.OS 'web').

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { REPO, appDifferences, readLocales } from '../tools/fonts.mjs';

const APPS = ['coach', 'client'];
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const web = (face) => `${face}, ${SANS}`;

const CODES = [
  'en', 'vi', 'tr', 'az', 'ga', 've', 'ha', 'ru', 'el', 'sr', 'sr-Latn', 'hy', 'ka', 'ar', 'fa', 'ps', 'ckb', 'ur',
  'ur-Arab', 'he', 'am', 'hi', 'ta', 'th', 'km', 'my', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'en-XA', 'ar-XB',
];

// What theme.ts gives in one app: everything the tests below look at, in one run of the loader.
function run(app) {
  const dir = path.join(REPO, 'apps', app);
  const loader = pathToFileURL(path.join(dir, 'tests', 'loader.mjs')).href;
  const theme = pathToFileURL(path.join(dir, 'src', 'constants', 'theme.ts')).href;
  const script = `
    const t = await import(${JSON.stringify(theme)});
    const copy = (x) => JSON.parse(JSON.stringify(x));
    const out = { start: { type: copy(t.Type), fonts: copy(t.Fonts), active: t.scriptInfo().locale } };
    out.info = Object.fromEntries(${JSON.stringify(CODES)}.map((c) => [c, t.scriptInfo(c)]));
    out.typeFor = { en: t.typeFor('en'), hi: t.typeFor('hi'), ur: t.typeFor('ur'), ar: t.typeFor('ar'), tr: t.typeFor('tr'), my: t.typeFor('my'), hy: t.typeFor('hy'), ka: t.typeFor('ka') };
    out.width = {
      enDisplay: t.charWidth('display', 'en'), enBody: t.charWidth('body', 'en'), en: t.charWidth(undefined, 'en'),
      trDisplay: t.charWidth('display', 'tr'), ruLabel: t.charWidth('label', 'ru'), elTitle: t.charWidth('title', 'el'),
      arTitle: t.charWidth('title', 'ar'), urBody: t.charWidth('body', 'ur'), hyLabel: t.charWidth('label', 'hy'),
      kaTitle: t.charWidth('title', 'ka'), ja: t.charWidth('body', 'ja'), hi: t.charWidth('tab', 'hi'),
    };
    out.fontOf = {
      enDisplay: t.fontOf('display', 'en'), enTextSemi: t.fontOf('textSemi', 'en'), hiText: t.fontOf('text', 'hi'),
      hiTextSemi: t.fontOf('textSemi', 'hi'), hiDisplay: t.fontOf('display', 'hi'), urTextSemi: t.fontOf('textSemi', 'ur'),
      arDisplaySemi: t.fontOf('displaySemi', 'ar'), arText: t.fontOf('text', 'ar'),
    };
    // A face that did not load: its text takes the system font at the same weight; loaded later, the face again.
    t.setFaceLoaded('NotoNastaliqUrdu-Bold', false);
    out.missing = { headline: t.typeFor('ur').headline, body: t.typeFor('ur').body };
    t.setFaceLoaded('NotoNastaliqUrdu-Bold', true);
    out.found = t.typeFor('ur').headline;
    // applyScript: the same Type and Fonts objects, new style objects in them, the sheets made again.
    const type = t.Type, fonts = t.Fonts, display = t.Type.display;
    const sheet = t.themed(() => ({ x: { ...t.Type.body }, y: { fontFamily: t.Fonts.textSemi } }));
    const before = copy(sheet.x);
    t.applyScript('hi');
    out.hi = {
      type: copy(t.Type), fonts: copy(t.Fonts), active: t.scriptInfo().locale, same: t.Type === type && t.Fonts === fonts,
      displayNew: t.Type.display !== display, oldDisplay: copy(display), sheetBefore: before, sheet: copy(sheet.x), sheetY: copy(sheet.y),
    };
    t.applyScript('ur');
    out.ur = { type: copy(t.Type), fonts: copy(t.Fonts), sheet: copy(sheet.x) };
    t.applyScript('en');
    out.back = { type: copy(t.Type), fonts: copy(t.Fonts), active: t.scriptInfo().locale, sheet: copy(sheet.x) };
    process.stdout.write(JSON.stringify(out));
  `;
  const r = spawnSync(process.execPath, ['--import', loader, '--input-type=module', '-e', script], { cwd: dir, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`apps/${app}: ${(r.stderr || r.stdout).trim()}`);
  return JSON.parse(r.stdout);
}

const RESULTS = Object.fromEntries(APPS.map((app) => [app, run(app)]));

// English before Release C (theme.ts at the start of the release), on the web: the styles must not change.
const ENGLISH = {
  display: { fontFamily: web('ChakraPetch-Bold'), fontSize: 40, lineHeight: 46, letterSpacing: 0.4, textTransform: 'uppercase' },
  largeTitle: { fontFamily: web('ChakraPetch-SemiBold'), fontSize: 28, lineHeight: 32, letterSpacing: 0.3, textTransform: 'uppercase' },
  title: { fontFamily: web('ChakraPetch-SemiBold'), fontSize: 22, lineHeight: 26, letterSpacing: 0.2, textTransform: 'uppercase' },
  stat: { fontFamily: web('ChakraPetch-SemiBold'), fontSize: 28, lineHeight: 32, letterSpacing: 0 },
  headline: { fontFamily: web('Inter-SemiBold'), fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  rowTitle: { fontFamily: web('Inter-Medium'), fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontFamily: web('Inter-Regular'), fontSize: 16, lineHeight: 24, letterSpacing: -0.1 },
  callout: { fontFamily: web('Inter-Regular'), fontSize: 15, lineHeight: 21, letterSpacing: -0.1 },
  footnote: { fontFamily: web('Inter-Regular'), fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  label: { fontFamily: web('Inter-SemiBold'), fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
  button: { fontFamily: web('Inter-SemiBold'), fontSize: 16, lineHeight: 20, letterSpacing: -0.1 },
  tab: { fontFamily: web('Inter-Medium'), fontSize: 11, lineHeight: 15, letterSpacing: 0.1 },
  timer: { fontFamily: web('Inter-SemiBold'), fontSize: 56, lineHeight: 60, letterSpacing: -1, fontVariant: ['tabular-nums'] },
};
const ENGLISH_FONTS = {
  display: web('ChakraPetch-Bold'),
  displaySemi: web('ChakraPetch-SemiBold'),
  text: web('Inter-Regular'),
  textMedium: web('Inter-Medium'),
  textSemi: web('Inter-SemiBold'),
};

test('both apps: the same type per script', () => {
  assert.deepEqual(RESULTS.client, RESULTS.coach);
});

test('scriptInfo() agrees with i18n/locales.json `fonts` in both apps', () => {
  assert.deepEqual(appDifferences(readLocales()), []);
});

for (const app of APPS) {
  const r = RESULTS[app];

  test(`${app}: English is exactly as before, at the start and in typeFor('en')`, () => {
    assert.equal(r.start.active, 'en');
    assert.deepEqual(r.start.type, ENGLISH);
    assert.deepEqual(r.typeFor.en, ENGLISH);
    assert.deepEqual(r.start.fonts, ENGLISH_FONTS);
  });

  test(`${app}: DESIGN 6.2 per class and language`, () => {
    const i = r.info;
    const cls = Object.fromEntries(CODES.map((c) => [c, i[c].scriptClass]));
    assert.deepEqual(cls, {
      en: 'latin', vi: 'latin', tr: 'latin', az: 'latin', ga: 'latin', ve: 'latin', ha: 'latin',
      ru: 'cyrillic-greek', el: 'cyrillic-greek', sr: 'cyrillic-greek', 'sr-Latn': 'latin',
      hy: 'armenian-georgian', ka: 'armenian-georgian',
      ar: 'arabic', fa: 'arabic', ps: 'arabic', ckb: 'arabic', ur: 'nastaliq', 'ur-Arab': 'nastaliq',
      he: 'hebrew', am: 'ethiopic', hi: 'indic', ta: 'indic', th: 'thai-khmer-myanmar', km: 'thai-khmer-myanmar',
      my: 'thai-khmer-myanmar', 'zh-Hans': 'cjk', 'zh-Hant': 'cjk', ja: 'cjk', ko: 'cjk', 'en-XA': 'latin', 'ar-XB': 'latin',
    });
    const fonts = (c) => [i[c].headingFont, i[c].bodyFont];
    assert.deepEqual(fonts('en'), ['chakra-petch', 'inter']);
    for (const c of ['ve', 'ha', 'ru', 'el', 'sr']) assert.deepEqual(fonts(c), ['inter', 'inter'], c);
    for (const c of ['ar', 'fa', 'ps', 'ckb']) assert.deepEqual(fonts(c), ['noto-kufi-arabic', 'system'], c);
    assert.deepEqual(fonts('ur'), ['noto-nastaliq-urdu', 'noto-nastaliq-urdu']);
    for (const c of ['hy', 'ka', 'he', 'am', 'hi', 'ta', 'th', 'km', 'my', 'zh-Hans', 'zh-Hant', 'ja', 'ko']) assert.deepEqual(fonts(c), ['system', 'system'], c);
    // Capitals: kept in Latin, Cyrillic and Greek but tr, az, ga and el; of the rest only in hy.
    const upper = CODES.filter((c) => i[c].uppercase).sort();
    assert.deepEqual(upper, ['ar-XB', 'en', 'en-XA', 'ha', 'hy', 'ru', 'sr', 'sr-Latn', 've', 'vi']);
    // Letter spacing only in Latin, Cyrillic and Greek.
    for (const c of CODES) assert.equal(i[c].letterSpacing, ['latin', 'cyrillic-greek'].includes(i[c].scriptClass), c);
    const line = Object.fromEntries(CODES.map((c) => [c, i[c].lineHeight]));
    assert.deepEqual(line, {
      en: 1, vi: 1.1, tr: 1, az: 1, ga: 1, ve: 1, ha: 1, ru: 1, el: 1, sr: 1, 'sr-Latn': 1, hy: 1.1, ka: 1.1,
      ar: 1.25, fa: 1.25, ps: 1.25, ckb: 1.25, ur: 1.8, 'ur-Arab': 1.8, he: 1.1, am: 1.2, hi: 1.35, ta: 1.35, th: 1.35,
      km: 1.35, my: 1.6, 'zh-Hans': 1.2, 'zh-Hant': 1.2, ja: 1.2, ko: 1.2, 'en-XA': 1, 'ar-XB': 1,
    });
    // The styles whose ink needs a taller line than their class's (PLAN M03b): the headings of Armenian, Georgian
    // and Arabic, Nastaliq's headline and button, and Burmese's timer (PLAN M03c); no other.
    const headings = (f) => ({ display: f, largeTitle: f, title: f, stat: f });
    const lines = Object.fromEntries(CODES.filter((c) => i[c].lines).map((c) => [c, i[c].lines]));
    assert.deepEqual(lines, {
      hy: headings(1.25), ka: headings(1.25), ar: headings(1.45), fa: headings(1.45), ps: headings(1.45), ckb: headings(1.45),
      ur: { headline: 2.15, button: 2.25 }, 'ur-Arab': { headline: 2.15, button: 2.25 }, my: { timer: 1.7 },
    });
    assert.deepEqual(CODES.filter((c) => i[c].tall).sort(), ['hi', 'km', 'my', 'ta', 'th', 'ur', 'ur-Arab']);
    // DESIGN 6.4's widths; Armenian and Georgian, which it does not name, measured (theme.ts).
    const width = Object.fromEntries(['en', 'ru', 'el', 'hy', 'ka', 'ar', 'ur', 'he', 'am', 'hi', 'th', 'my', 'ja', 'ko'].map((c) => [c, i[c].width]));
    assert.deepEqual(width, { en: 0.62, ru: 0.64, el: 0.64, hy: 0.64, ka: 0.7, ar: 0.55, ur: 0.6, he: 0.58, am: 0.75, hi: 0.7, th: 0.7, my: 0.7, ja: 1, ko: 1 });
    // The faces that load only when a language needs them.
    assert.deepEqual(i.ar.faces, ['NotoKufiArabic-SemiBold', 'NotoKufiArabic-Bold']);
    assert.deepEqual(i.ur.faces, ['NotoNastaliqUrdu-Regular', 'NotoNastaliqUrdu-Bold']);
    for (const c of ['en', 've', 'ru', 'hi', 'ja', 'en-XA', 'ar-XB']) assert.deepEqual(i[c].faces, [], c);
    // The pseudo-locales are English text: English's rules whatever their language.
    for (const c of ['en-XA', 'ar-XB']) assert.deepEqual({ ...i[c], locale: 'en' }, i.en, c);
  });

  test(`${app}: typeFor() of other scripts`, () => {
    const hi = r.typeFor.hi;
    // The system font at the style's weight; line heights x1.35; no capitals or letter spacing.
    assert.deepEqual(hi.display, { fontFamily: SANS, fontWeight: '700', fontSize: 40, lineHeight: 62, letterSpacing: 0 });
    assert.deepEqual(hi.body, { fontFamily: SANS, fontWeight: '400', fontSize: 16, lineHeight: 32, letterSpacing: 0 });
    assert.deepEqual(hi.tab, { fontFamily: SANS, fontWeight: '500', fontSize: 11, lineHeight: 20, letterSpacing: 0 });
    const ar = r.typeFor.ar;
    assert.deepEqual(ar.title, { fontFamily: web('NotoKufiArabic-SemiBold'), fontSize: 22, lineHeight: 38, letterSpacing: 0 });
    assert.deepEqual(ar.label, { fontFamily: SANS, fontWeight: '600', fontSize: 12, lineHeight: 20, letterSpacing: 0 });
    const ur = r.typeFor.ur;
    assert.deepEqual(ur.display, { fontFamily: web('NotoNastaliqUrdu-Bold'), fontSize: 40, lineHeight: 83, letterSpacing: 0 });
    assert.deepEqual(ur.body, { fontFamily: web('NotoNastaliqUrdu-Regular'), fontSize: 16, lineHeight: 43, letterSpacing: 0 });
    assert.deepEqual(ur.rowTitle.fontFamily, web('NotoNastaliqUrdu-Regular'));
    // Turkish: English's fonts and spacing, no capitals.
    assert.deepEqual(r.typeFor.tr.display, { fontFamily: web('ChakraPetch-Bold'), fontSize: 40, lineHeight: 46, letterSpacing: 0.4 });
    assert.equal(r.typeFor.tr.label.textTransform, undefined);
    assert.equal(r.typeFor.my.body.lineHeight, 38);
    // Burmese digits need x1.7 at the timer's size (PLAN M03c).
    assert.equal(r.typeFor.my.timer.lineHeight, 102);
  });

  test(`${app}: line heights where a style needs more than its class (PLAN M03b)`, () => {
    const lines = (type) => Object.fromEntries(Object.entries(type).map(([k, s]) => [k, s.lineHeight]));
    // The headings x1.45 in Noto Kufi Arabic, the rest x1.25.
    assert.deepEqual(lines(r.typeFor.ar), {
      display: 67, largeTitle: 46, title: 38, stat: 46, headline: 28, rowTitle: 28, body: 30, callout: 26, footnote: 23,
      label: 20, button: 25, tab: 19, timer: 75,
    });
    // Headline x2.15 and button x2.25, the rest x1.8.
    assert.deepEqual(lines(r.typeFor.ur), {
      display: 83, largeTitle: 58, title: 47, stat: 58, headline: 47, rowTitle: 40, body: 43, callout: 38, footnote: 32,
      label: 29, button: 45, tab: 27, timer: 108,
    });
    // The headings x1.25, the rest x1.1, in Armenian and Georgian alike.
    const hy = {
      display: 58, largeTitle: 40, title: 33, stat: 40, headline: 24, rowTitle: 24, body: 26, callout: 23, footnote: 20,
      label: 18, button: 22, tab: 17, timer: 66,
    };
    assert.deepEqual(lines(r.typeFor.hy), hy);
    assert.deepEqual(lines(r.typeFor.ka), hy);
  });

  test(`${app}: charWidth and fontOf`, () => {
    assert.deepEqual(r.width, {
      enDisplay: 0.744, enBody: 0.62, en: 0.62, trDisplay: 0.62, ruLabel: 0.768, elTitle: 0.64, arTitle: 0.55,
      urBody: 0.6, hyLabel: 0.768, kaTitle: 0.7, ja: 1, hi: 0.7,
    });
    assert.deepEqual(r.fontOf, {
      enDisplay: { fontFamily: web('ChakraPetch-Bold') },
      enTextSemi: { fontFamily: web('Inter-SemiBold') },
      hiText: { fontFamily: SANS, fontWeight: '400' },
      hiTextSemi: { fontFamily: SANS, fontWeight: '600' },
      hiDisplay: { fontFamily: SANS, fontWeight: '700' },
      urTextSemi: { fontFamily: web('NotoNastaliqUrdu-Bold') },
      arDisplaySemi: { fontFamily: web('NotoKufiArabic-SemiBold') },
      arText: { fontFamily: SANS, fontWeight: '400' },
    });
  });

  test(`${app}: a face that did not load gives way to the system font at its weight`, () => {
    assert.deepEqual(r.missing.headline, { fontFamily: SANS, fontWeight: '600', fontSize: 17, lineHeight: 47, letterSpacing: 0 });
    assert.equal(r.missing.body.fontFamily, web('NotoNastaliqUrdu-Regular'));
    assert.equal(r.found.fontFamily, web('NotoNastaliqUrdu-Bold'));
  });

  test(`${app}: applyScript rebuilds Type and Fonts in place, redraws themed() sheets, and comes back to English`, () => {
    assert.equal(r.hi.active, 'hi');
    assert.ok(r.hi.same, 'Type and Fonts stay the same objects');
    assert.ok(r.hi.displayNew, 'each style is a new object');
    assert.deepEqual(r.hi.oldDisplay, ENGLISH.display, 'a style taken before the switch is not changed');
    assert.deepEqual(r.hi.type, r.typeFor.hi);
    assert.deepEqual(r.hi.fonts, { display: SANS, displaySemi: SANS, text: SANS, textMedium: SANS, textSemi: SANS });
    assert.deepEqual(r.hi.sheetBefore, ENGLISH.body);
    assert.deepEqual(r.hi.sheet, r.typeFor.hi.body);
    assert.deepEqual(r.hi.sheetY, { fontFamily: SANS });
    assert.deepEqual(r.ur.type, r.typeFor.ur);
    assert.equal(r.ur.fonts.textSemi, web('NotoNastaliqUrdu-Bold'));
    assert.deepEqual(r.ur.sheet, r.typeFor.ur.body);
    assert.equal(r.back.active, 'en');
    assert.deepEqual(r.back.type, ENGLISH);
    assert.deepEqual(r.back.fonts, ENGLISH_FONTS);
    assert.deepEqual(r.back.sheet, ENGLISH.body);
  });
}
