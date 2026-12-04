// The scripts suite (PLAN F7, design-worldwide 6.2 to 6.4), for each app and each --locale L:
//   page   /scripts-check (src/app/scripts-check.tsx) with the app in L: every sample of every script class draws in
//          the font i18n/locales.json `fonts` names for its language and style (a bundled family as the app's own web
//          font; "system" as the harness's Noto family of that script, never a bundled one), and in no other (the
//          timer's samples, the ten digits in each set of digits the language shows by default, its test id ending in
//          the numbering system: Latin digits may draw in the harness's Latin face where the family has none); it is
//          in capitals only where DESIGN 6.2 keeps them, with its class's letter spacing and line height; no box cuts
//          its ink (measured on a canvas in the same font), nor does its ink pass its own line box (which a one-line
//          Text would cut); and the page passes the layout and font checks.
// Then once for each app, a build in which Urdu is listed (a git worktree in e2e/.cache with test-only Urdu language
// texts, as the language suite does for Afrikaans), with an Urdu author name and caption in the fake's data:
//   urdu   the reel and the author's stories are shown in English first (their sheets made), then Settings ›
//          Language › Urdu switches the app at once; then the reel and the stories again, opened in the app (no
//          reload), draw that Urdu in Noto Nastaliq Urdu, the app's own web font. The author's name in both
//          sits in a fixed sheet (components/reel-view.tsx, app/(app)/stories/[author].tsx) until F6a, F6b and F6c
//          move those sheets to themed(); while the lint rule voltrix/no-static-fonts still finds them, the names are
//          reported as not checked yet, and the caption, which has no fixed font, is checked.
//
// Every step must be ready with a clean console and nothing loaded from anywhere else.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { fontsCheck, familyOf } from '../checks/fonts.mjs';
import { layoutCheck } from '../checks/layout.mjs';
import { loadFixtures } from '../fake/server.mjs';
import { ids, people } from '../fixtures/base.mjs';
import { fixtureId } from '../fixtures/ids.mjs';
import { languageSaved } from '../fixtures/shared-language.mjs';
import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { exportApp } from '../lib/export.mjs';
import { isKnown, serveApp, stateUrl } from '../lib/harness.mjs';
import { CACHE, REPO, appDir } from '../lib/paths.mjs';
import { serveDir } from '../lib/serve.mjs';

export const name = 'scripts';

const WIDTH = 390;
const LOCALES = JSON.parse(readFileSync(join(REPO, 'i18n', 'locales.json'), 'utf8'));
const fontsOf = (code) => LOCALES.find((l) => l.code === code)?.fonts ?? null;

// ---------- DESIGN 6.2, written out here so the page is checked against the design, not against theme.ts ----------

// English's scale: line height and letter spacing of each style the page shows, and whether it is in capitals.
const SCALE = {
  display: { line: 46, spacing: 0.4, caps: true, heading: true },
  largeTitle: { line: 32, spacing: 0.3, caps: true, heading: true },
  title: { line: 26, spacing: 0.2, caps: true, heading: true },
  stat: { line: 32, spacing: 0, caps: false, heading: true },
  label: { line: 16, spacing: 1, caps: true, heading: false },
  headline: { line: 22, spacing: -0.2, caps: false, heading: false },
  rowTitle: { line: 22, spacing: -0.1, caps: false, heading: false },
  body: { line: 24, spacing: -0.1, caps: false, heading: false },
  callout: { line: 21, spacing: -0.1, caps: false, heading: false },
  footnote: { line: 18, spacing: 0, caps: false, heading: false },
  button: { line: 20, spacing: -0.1, caps: false, heading: false },
  tab: { line: 15, spacing: 0.1, caps: false, heading: false },
  timer: { line: 60, spacing: -1, caps: false, heading: false },
};
// Line heights per class, and the languages that differ from their class.
const LINE = {
  latin: 1,
  'cyrillic-greek': 1,
  'armenian-georgian': 1.1,
  arabic: 1.25,
  nastaliq: 1.8,
  hebrew: 1.1,
  ethiopic: 1.2,
  indic: 1.35,
  'thai-khmer-myanmar': 1.35,
  cjk: 1.2,
};
const LINE_OF = { vi: 1.1, my: 1.6 };
// The styles of a class whose ink needs a taller line than the class's (PLAN M03b): English's lines are tight in the
// headings, which taller glyphs reach past first, and Noto Nastaliq Urdu's bold reaches past headline's and button's.
const HEADINGS = (factor) => ({ display: factor, largeTitle: factor, title: factor, stat: factor });
const LINE_OF_STYLE = {
  'armenian-georgian': HEADINGS(1.25),
  arabic: HEADINGS(1.45),
  nastaliq: { headline: 2.15, button: 2.25 },
};
// The same for a language that differs from its class: Burmese digits reach past the timer's line (PLAN M03c).
const LINE_OF_LANGUAGE_STYLE = { my: { timer: 1.7 } };
// Capitals: Latin but Turkish, Azerbaijani and Irish; Cyrillic and Greek but Greek; Armenian; nothing else.
const CAPITALS = (code, cls) => {
  const lang = code.split('-')[0];
  if (cls === 'latin') return !['tr', 'az', 'ga'].includes(lang);
  if (cls === 'cyrillic-greek') return lang !== 'el';
  return lang === 'hy';
};
// Letter spacing as in English only for Latin, Cyrillic and Greek.
const SPACED = (cls) => cls === 'latin' || cls === 'cyrillic-greek';

// The harness's Noto family that draws a language in the system font (e2e/fonts/fonts.conf): Noto Sans itself carries
// Devanagari there; Chinese in traditional characters may take the simplified face where the browser does not pass its
// language to fontconfig.
const SYSTEM_FAMILY = {
  hy: ['Noto Sans Armenian'],
  ka: ['Noto Sans Georgian'],
  ar: ['Noto Sans Arabic'],
  fa: ['Noto Sans Arabic'],
  ps: ['Noto Sans Arabic'],
  ckb: ['Noto Sans Arabic'],
  he: ['Noto Sans Hebrew'],
  am: ['Noto Sans Ethiopic'],
  ti: ['Noto Sans Ethiopic'],
  hi: ['Noto Sans Devanagari', 'Noto Sans'],
  bn: ['Noto Sans Bengali'],
  mr: ['Noto Sans Devanagari', 'Noto Sans'],
  ne: ['Noto Sans Devanagari', 'Noto Sans'],
  ta: ['Noto Sans Tamil'],
  th: ['Noto Sans Thai'],
  km: ['Noto Sans Khmer'],
  my: ['Noto Sans Myanmar'],
  'zh-Hans': ['Noto Sans SC'],
  'zh-Hant': ['Noto Sans TC', 'Noto Sans SC'],
  ja: ['Noto Sans JP'],
  ko: ['Noto Sans KR'],
};
// The bundled families, as their web fonts' faces report themselves.
const BUNDLED = ['Chakra Petch', 'Inter', 'Noto Kufi Arabic', 'Noto Nastaliq Urdu'];
// The bundled families that draw Latin digits themselves.
const LATIN_DIGITS = ['Chakra Petch', 'Inter'];
// The harness's own Latin face (e2e/fonts/fonts.conf), which draws Latin digits where a family has none.
const LATIN_SYSTEM = 'Noto Sans';

// Whether the fonts Chromium used for an element are the intended ones: { ok, detail }. Latin digits (`digits`: a
// timer sample in Latin digits) may also be drawn in the harness's Latin face where the intended family has no such
// digits (in Armenian, Hindi, Japanese or Urdu), as a phone draws them in its own font; never where the family is
// Latin. Other digits draw in the language's own family.
export function intendedFonts(code, family, fonts, { digits = false } = {}) {
  const drew = fonts.filter((f) => f.glyphCount > 0);
  const name = (f) => `${f.familyName}${f.isCustomFont ? ' (web font)' : ''} ${f.glyphCount}`;
  const detail = drew.map(name).join(', ') || 'nothing drawn';
  if (!drew.length) return { ok: false, detail };
  const latin = (f) => digits && !LATIN_DIGITS.includes(family) && !f.isCustomFont && familyOf(f.familyName) === LATIN_SYSTEM;
  if (BUNDLED.includes(family)) {
    const ok = drew.every((f) => (f.isCustomFont && familyOf(f.familyName) === family) || latin(f));
    return { ok, detail: ok ? detail : `${detail}; meant: ${family} (web font)` };
  }
  const want = SYSTEM_FAMILY[code];
  if (!want) return { ok: false, detail: `${detail}; no system family is known for ${code}` };
  const ok = drew.every((f) => (!f.isCustomFont && want.includes(familyOf(f.familyName))) || latin(f));
  return { ok, detail: ok ? detail : `${detail}; meant: ${want.join(' or ')}` };
}

// What the design asks of one sample: { family, transform, spacing, line }.
export function expected(code, style) {
  const f = fontsOf(code);
  if (!f) return null;
  const s = SCALE[style];
  const factor = LINE_OF_LANGUAGE_STYLE[code]?.[style] ?? LINE_OF_STYLE[f.class]?.[style] ?? LINE_OF[code] ?? LINE[f.class];
  return {
    family: s.heading ? f.heading : f.body,
    transform: s.caps && CAPITALS(code, f.class) ? 'uppercase' : 'none',
    spacing: SPACED(f.class) ? s.spacing : 0,
    line: Math.round(s.line * factor),
  };
}

const px = (v) => (v === 'normal' ? 0 : parseFloat(v) || 0);
// How far ink may pass its line box and still be inside it: rounding.
const INK_SLACK = 0.5;
function expect(ok, message) {
  if (!ok) throw new Error(message);
}

// ---------- /scripts-check ----------

// Runs in the page: each sample's computed style, and where its ink reaches against its own box (the baseline of its
// first and last line, found with a zero-size inline block, and the glyphs' ink measured on a canvas in the same
// font).
function measureSamples() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const out = [];
  for (const el of document.querySelectorAll('[data-testid^="scripts-"]')) {
    const id = el.getAttribute('data-testid');
    // A timer's test id ends in its numbering system (scripts-ar-timer-arab).
    const m = /^scripts-(.+)-(?:(display|largeTitle|title|stat|label|headline|rowTitle|body|callout|footnote|button|tab)|timer-([a-z]+))$/.exec(
      id,
    );
    if (!m || !el.checkVisibility()) continue;
    const cs = getComputedStyle(el);
    const mark = () => {
      const s = document.createElement('span');
      s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      return s;
    };
    const first = mark();
    const last = mark();
    el.insertBefore(first, el.firstChild);
    el.appendChild(last);
    const box = el.getBoundingClientRect();
    const top = first.getBoundingClientRect().bottom;
    const bottom = last.getBoundingClientRect().bottom;
    first.remove();
    last.remove();
    const text = el.innerText;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const ink = ctx.measureText(text);
    // Where the sample or a box around it cuts what it draws, top to bottom (as layout.mjs's `clipped`, overflow
    // hidden or clip), up to the box it scrolls in, which cuts at the ends of what it scrolls (the boxes around that
    // one cut the scrolling box, not what scrolls in it).
    let cutTop = -Infinity;
    let cutBottom = Infinity;
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const overflow = getComputedStyle(a).overflowY;
      if (overflow === 'visible') continue;
      const scrolls = overflow === 'auto' || overflow === 'scroll';
      const start = a.getBoundingClientRect().top + a.clientTop - (scrolls ? a.scrollTop : 0);
      cutTop = Math.max(cutTop, start);
      cutBottom = Math.min(cutBottom, start + (scrolls ? a.scrollHeight : a.clientHeight));
      if (scrolls) break;
    }
    const inkTop = top - ink.actualBoundingBoxAscent;
    const inkBottom = bottom + ink.actualBoundingBoxDescent;
    out.push({
      id,
      code: m[1],
      style: m[2] ?? 'timer',
      digits: m[3] ?? null,
      text,
      family: cs.fontFamily,
      transform: cs.textTransform,
      spacing: cs.letterSpacing,
      line: cs.lineHeight,
      above: box.top - inkTop,
      below: inkBottom - box.bottom,
      cutAbove: cutTop - inkTop,
      cutBelow: inkBottom - cutBottom,
    });
  }
  return out;
}

// The fonts Chromium drew each sample with, by test id.
async function sampleFonts(page) {
  const cdp = await page.context().newCDPSession(page);
  const out = {};
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-testid^="scripts-"]' });
    for (const nodeId of nodeIds) {
      const { attributes } = await cdp.send('DOM.getAttributes', { nodeId });
      const id = attributes[attributes.indexOf('data-testid') + 1];
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      out[id] = fonts;
    }
  } finally {
    await cdp.detach().catch(() => {});
  }
  return out;
}

// One app's page in one locale. Returns the number of samples checked.
async function pageCase(browser, app, origin, { locale, failures, log }) {
  const fixtures = await loadFixtures(['base', 'shared-language']);
  const s = await openScreen(browser, { origin, fixtures, as: null, storage: languageSaved('en'), width: WIDTH });
  const fail = (element, check, detail) => failures.push({ app, locale, check, element, detail });
  try {
    await s.page.goto(stateUrl(origin, '/scripts-check', locale));
    const ready = await waitReady(s.page, s.fake);
    if (!ready.ready) fail('scripts-check', 'ready', `not ready after ${ready.ms} ms`);
    await s.page.locator('[data-testid="scripts-check"]').waitFor({ timeout: 15000 });
    await s.page.evaluate(() => document.fonts.ready);
    await waitReady(s.page, s.fake);
    const lang = await s.page.evaluate(() => document.documentElement.lang);
    expect(lang === locale, `the page is in ${lang}, not ${locale}`);
    const samples = await s.page.evaluate(measureSamples);
    const fonts = await sampleFonts(s.page);
    let n = 0;
    for (const x of samples) {
      const want = expected(x.code, x.style);
      const { id } = x;
      if (!want) {
        fail(id, 'scripts', `${x.code} is not in i18n/locales.json with its fonts`);
        continue;
      }
      n += 1;
      const drew = intendedFonts(x.code, want.family, fonts[id] ?? [], { digits: x.digits === 'latn' });
      if (!drew.ok) fail(id, 'scripts-font', drew.detail);
      if (x.transform !== want.transform) fail(id, 'scripts-case', `text-transform ${x.transform}, meant ${want.transform}`);
      if (Math.abs(px(x.spacing) - want.spacing) > 0.01) fail(id, 'scripts-spacing', `letter-spacing ${x.spacing}, meant ${want.spacing}px`);
      if (Math.abs(px(x.line) - want.line) > 0.5) fail(id, 'scripts-line', `line-height ${x.line}, meant ${want.line}px`);
      // A pixel of rounding either way is not a cut.
      if (x.cutAbove > 1 || x.cutBelow > 1) {
        fail(id, 'scripts-clipped', `"${x.text}" is cut ${Math.round(Math.max(0, x.cutAbove))} px above and ${Math.round(Math.max(0, x.cutBelow))} px below`);
      }
      // Ink past its own line box is not cut here, but would be in a one-line Text (numberOfLines, which hides
      // overflow), in a row of fixed height or under the line above: a failure in every locale the page draws in.
      // Less than half a pixel is rounding (the box's edges and the baseline are drawn on whole pixels).
      if (x.above > INK_SLACK || x.below > INK_SLACK) {
        fail(id, 'scripts-ink', `"${x.text}" reaches ${x.above.toFixed(1)} px above and ${x.below.toFixed(1)} px below its ${x.line} line box`);
      }
    }
    const classes = new Set(samples.map((x) => fontsOf(x.code)?.class).filter(Boolean));
    const missing = [...new Set(LOCALES.map((l) => l.fonts?.class).filter(Boolean))].filter((c) => !classes.has(c));
    if (missing.length) fail('scripts-check', 'scripts', `no sample of ${missing.join(', ')}`);
    for (const f of await layoutCheck(s.page, s.seen)) failures.push({ ...f, app, locale });
    for (const f of await fontsCheck(s.page)) failures.push({ ...f, app, locale });
    log(`  ${app} ${locale}: /scripts-check, ${n} samples of ${classes.size} script classes`);
    return n;
  } catch (e) {
    fail('scripts-check', 'scripts', e.message.split('\n')[0]);
    return 0;
  } finally {
    await s.context.close();
  }
}

// ---------- Urdu listed ----------

// Test-only Urdu for a few language texts, so a build lists the language (EXPO_PUBLIC_I18N_ALL lists every language
// with a translation). Never committed: written into a git worktree in e2e/.cache.
const UR = {
  picker: { title: 'اپنی زبان منتخب کریں', suggested: 'تجویز کردہ', all: 'تمام زبانیں' },
  settings: { row: 'زبان', title: 'زبان' },
};
// What the fake shows in Urdu: the author's name and the reel's caption.
const UR_NAME = 'ثانیہ ملک';
const UR_CAPTION = 'گھٹنوں کی مضبوطی کے لیے تین مشقیں';

const WHO = {
  coach: { email: people.thandi, id: ids.thandi },
  client: { email: people.sipho, id: ids.sipho },
};

// The fixed sheets that keep the start's fonts after a switch (DESIGN 6.2), and how many `Fonts.*` they still hold.
const FIXED_SHEETS = {
  coach: ['apps/coach/src/components/reel-view.tsx', 'apps/coach/src/app/(app)/stories/[author].tsx'],
  client: ['apps/client/src/components/reel-view.tsx', 'apps/client/src/app/(app)/stories/[author].tsx'],
};
async function fixedFonts(app) {
  const { scanFile } = await import(pathToFileURL(join(REPO, 'i18n', 'tools', 'literals.mjs')).href);
  let n = 0;
  for (const file of FIXED_SHEETS[app]) if (existsSync(join(REPO, file))) n += scanFile(REPO, file).counts['no-static-fonts'] ?? 0;
  return n;
}

function git(args, cwd = REPO) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`);
  return r.stdout;
}

// This checkout as it is (committed or not) in e2e/.cache/scripts-ur, with the Urdu texts added.
function urCheckout(app) {
  const dir = join(CACHE, 'scripts-ur');
  const remove = () => {
    spawnSync('git', ['worktree', 'remove', '--force', dir], { cwd: REPO });
    rmSync(dir, { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: REPO });
  };
  remove();
  mkdirSync(CACHE, { recursive: true });
  git(['worktree', 'add', '--detach', dir, 'HEAD']);
  try {
    const scope = [`apps/${app}`, 'i18n'];
    const changed = git(['ls-files', '-z', '--modified', '--others', '--exclude-standard', '--', ...scope]).split('\0').filter(Boolean);
    for (const f of changed) {
      if (!existsSync(join(REPO, f))) continue;
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      copyFileSync(join(REPO, f), join(dir, f));
    }
    for (const f of git(['ls-files', '-z', '--deleted', '--', ...scope]).split('\0').filter(Boolean)) rmSync(join(dir, f), { force: true });
    for (const [area, texts] of Object.entries(UR)) {
      const english = JSON.parse(readFileSync(join(REPO, 'i18n', 'en', 'language', `${area}.json`), 'utf8'));
      const out = {};
      for (const [key, t] of Object.entries(texts)) {
        const h = createHash('sha256').update(english[key].text, 'utf8').digest('hex').slice(0, 8);
        out[key] = { t, h, by: 'review' };
      }
      mkdirSync(join(dir, 'i18n', 'tr', 'ur', 'language'), { recursive: true });
      writeFileSync(join(dir, 'i18n', 'tr', 'ur', 'language', `${area}.json`), `${JSON.stringify(out, null, 2)}\n`);
    }
    // A real folder of hard links (Metro needs one): no second copy on disk.
    const r = spawnSync('cp', ['-al', join(appDir(app), 'node_modules'), join(appDir(app, dir), 'node_modules')], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`could not link node_modules into ${dir}`);
  } catch (e) {
    remove();
    throw e;
  }
  return { dir, remove };
}

// Runs in the page: the elements whose own text holds `text`, with their computed font-family; each is marked for
// sampleFonts-style lookup.
function markText(text) {
  const out = [];
  let n = 0;
  for (const el of document.body.querySelectorAll('*')) {
    const own = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('');
    if (!own.includes(text) || !el.checkVisibility()) continue;
    el.setAttribute('data-e2e-urdu', String(n));
    out.push({ n, family: getComputedStyle(el).fontFamily });
    n += 1;
  }
  return out;
}

// The Urdu `text` on screen draws in Noto Nastaliq Urdu, the app's web font: every element that shows it names the
// face first and Chromium drew its letters with it (a space may come from the next font in the list).
async function drawsNastaliq(page, text, what) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 15000 }).catch(() => {
    throw new Error(`${what}: "${text}" is not on screen`);
  });
  await page.evaluate(() => document.fonts.ready);
  const marked = await page.evaluate(markText, text);
  expect(marked.length, `${what}: "${text}" is not on screen`);
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    for (const m of marked) {
      expect(/^"?NotoNastaliqUrdu-/.test(m.family), `${what}: font-family ${m.family}`);
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-e2e-urdu="${m.n}"]` });
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      const drew = fonts.filter((f) => f.glyphCount > 0);
      const list = drew.map((f) => `${f.familyName}${f.isCustomFont ? ' (web font)' : ''} ${f.glyphCount}`).join(', ');
      const nastaliq = drew.filter((f) => f.isCustomFont && familyOf(f.familyName) === 'Noto Nastaliq Urdu');
      const others = drew.filter((f) => !nastaliq.includes(f));
      const letters = [...text].filter((c) => c.trim()).length;
      const inNastaliq = nastaliq.reduce((a, f) => a + f.glyphCount, 0);
      // Nastaliq joins letters into fewer glyphs than characters, never into none; the other fonts draw spaces only.
      expect(inNastaliq > 0 && others.every((f) => f.glyphCount <= [...text].length - letters), `${what}: drawn in ${list}`);
    }
  } finally {
    await cdp.detach().catch(() => {});
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[data-e2e-urdu]')) el.removeAttribute('data-e2e-urdu');
    });
  }
  return `${marked.length} in Noto Nastaliq Urdu`;
}

// Runs in the page: counts the play() calls of <video> and <audio> still waiting for their media
// (window.__scriptsSuitePlays). An element removed while its play() waits rejects it with an AbortError (a DOMException,
// which carries no stack). `paused` turns false as play() is called, long before it settles on a busy machine. The
// promise the app gets is the browser's own, so a rejection the app leaves unhandled is still reported.
function watchPlays() {
  if (window.__scriptsSuitePlays !== undefined) return;
  window.__scriptsSuitePlays = 0;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const started = play.apply(this, args);
    window.__scriptsSuitePlays += 1;
    const settled = () => {
      window.__scriptsSuitePlays -= 1;
    };
    started.then(settled, settled);
    return started;
  };
}

// Before leaving a reel: its video plays and no play() waits any more.
async function reelPlaying(page) {
  await page.waitForFunction(
    () => window.__scriptsSuitePlays === 0 && [...document.querySelectorAll('video')].some((v) => !v.paused),
    null,
    { timeout: 15000 },
  );
}

async function goInApp(page, to) {
  await page.evaluate((p) => {
    window.history.pushState(null, '', p);
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  }, to);
  await page.waitForURL((u) => u.pathname === to, { timeout: 10000 });
}

async function urduCase(browser, app, origin, { failures, log, fixed }) {
  const who = WHO[app];
  const locale = 'ur';
  const fixtures = await loadFixtures(['base', 'shared-language']);
  const s = await openScreen(browser, { origin, fixtures, as: who.email, storage: languageSaved('en'), width: WIDTH });
  const { page, fake, seen } = s;
  // Thandi's reel and story, with her name and the reel's caption in Urdu. Her own show "You" and "Your story", not
  // her name, so where she is the one signed in they are Sipho's: the reel moved to him and a story of his, with his
  // name in Urdu.
  const author = who.id === ids.thandi ? ids.sipho : ids.thandi;
  const posts = fake.db.rows('posts');
  if (author !== ids.thandi) {
    const story = posts.find((p) => p.id === ids.story);
    posts.push({ ...story, id: fixtureId('5c41', 1), author_id: author });
  }
  for (const p of fake.db.rows('profiles')) if (p.id === author) p.full_name = UR_NAME;
  for (const p of posts) {
    if (p.id !== ids.reel) continue;
    p.caption = UR_CAPTION;
    p.author_id = author;
  }
  const thrown = [];
  page.on('pageerror', (e) => thrown.push(`${e.name}: ${e.message}`));
  const step = async (what, fn) => {
    let note = '';
    try {
      note = (await fn()) ?? '';
    } catch (e) {
      failures.push({ app, locale, check: 'scripts-urdu', element: what, detail: e.message.split('\n')[0] });
    }
    const ready = await waitReady(page, fake);
    if (!ready.ready) failures.push({ app, locale, check: 'ready', element: what, detail: `not ready after ${ready.ms} ms` });
    const bad = (await layoutCheck(page, seen)).filter((f) => f.check === 'console' || f.check === 'request');
    for (const f of bad) {
      // The harness keeps an error's stack, which is empty for one without a stack (a DOMException): its name and
      // message say what it was.
      const detail = f.detail.trim() === 'pageerror:' && thrown.length ? `pageerror: ${thrown.join('; ')}` : f.detail;
      failures.push({ ...f, app, locale, element: `${what}: ${f.element}`, detail });
    }
    seen.console.length = 0;
    seen.errors.length = 0;
    seen.outside.length = 0;
    thrown.length = 0;
    log(`  ${app} ur: ${what}${note ? ` (${note})` : ''}`);
  };
  const names = fixed ? null : UR_NAME;
  const shows = (text) => page.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 15000 });
  try {
    // The reel and the stories first in English, so their modules and sheets are made before the switch (a sheet made
    // at load keeps the fonts of that moment).
    await step('the reel and the stories in English', async () => {
      await page.goto(new URL('/settings/language', origin).href);
      await page.locator('[data-testid="language-ur"]').waitFor({ timeout: 15000 });
      await page.evaluate(() => (window.__scriptsSuiteMark = true));
      await page.evaluate(watchPlays);
      await goInApp(page, `/reel/${ids.reel}`);
      await shows(UR_CAPTION);
      await reelPlaying(page);
      await goInApp(page, `/stories/${author}`);
      await shows(UR_NAME);
      await goInApp(page, '/settings/language');
      return 'shown';
    });
    await step('Settings › Language › Urdu', async () => {
      const row = page.locator('[data-testid="language-ur"]');
      await row.waitFor({ timeout: 15000 });
      expect(await page.evaluate(() => window.__scriptsSuiteMark === true), 'the page reloaded');
      await row.click();
      await page.waitForFunction(() => document.documentElement.lang === 'ur', null, { timeout: 15000 });
      expect(await page.evaluate(() => window.__scriptsSuiteMark === true), 'the page reloaded');
      return 'ur at once';
    });
    await step(`the reel /reel/${ids.reel}`, async () => {
      await goInApp(page, `/reel/${ids.reel}`);
      const notes = [`caption ${await drawsNastaliq(page, UR_CAPTION, 'the caption')}`];
      if (names) notes.push(`name ${await drawsNastaliq(page, names, "the author's name")}`);
      await reelPlaying(page);
      return notes.join('; ');
    });
    await step(`the stories /stories/${author}`, async () => {
      await goInApp(page, `/stories/${author}`);
      if (!names) {
        await shows(UR_NAME);
        return "the author's name is not checked yet";
      }
      return `name ${await drawsNastaliq(page, names, "the author's name")}`;
    });
    expect(await page.evaluate(() => window.__scriptsSuiteMark === true), 'the page reloaded');
  } finally {
    await s.context.close();
  }
}

// h: { apps, locales, known, log, verbose }.
export async function run(h) {
  const failures = [];
  const notes = [];
  const browser = await launch();
  try {
    for (const app of h.apps) {
      const served = await serveApp(app, { log: h.verbose ? h.log : null });
      try {
        for (const locale of h.locales) {
          await pageCase(browser, app, served.origin, { locale, failures, log: h.log });
        }
      } finally {
        await served.close();
      }
      const fixed = await fixedFonts(app);
      if (fixed) {
        const note = `${app}: the author's name in reels and stories is not checked yet: ${fixed} Fonts.* left in the fixed sheets of ${FIXED_SHEETS[app].join(' and ')} (F6a, F6b, F6c)`;
        notes.push(note);
        h.log(`  ${note}`);
      }
      h.log(`  ${app}: a build with Urdu listed (e2e/.cache/scripts-ur)`);
      const co = urCheckout(app);
      try {
        // Built into the worktree's own cache, which goes with it (as the language suite's Afrikaans build).
        const built = await exportApp(app, {
          repo: co.dir,
          cache: join(co.dir, 'e2e', '.cache'),
          log: h.verbose ? (s) => process.stdout.write(s) : null,
        });
        const ur = await serveDir(built.dir);
        try {
          await urduCase(browser, app, ur.origin, { failures, log: h.log, fixed });
        } finally {
          await ur.close();
        }
      } finally {
        co.remove();
      }
    }
  } finally {
    await browser.close();
  }
  const known = failures.filter((f) => isKnown(h.known ?? [], f.app, f));
  return { ok: failures.length === known.length, failures: failures.filter((f) => !known.includes(f)), known, notes };
}
