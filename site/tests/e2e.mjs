// The site in a real browser (Chromium through Playwright), served the way Cloudflare Pages serves it
// (lib/serve.mjs): every page on a 360 px phone and a 1280 px computer, light and dark, the invite page in
// every language it lists and its headings in every script, on Android, iPhone and a computer, and every page with
// text at 1.3x.
// For each it checks: no sideways scrolling or cut-off text, links and buttons big enough to tap on a
// phone, nothing loaded from anywhere else, no script errors or blocked content (the real security headers
// apply), readable contrast, the fonts and images loaded; and on the invite page what each button does.
// Screenshots go to SHOTS when it is set.
//
//   PLAYWRIGHT=<path to the playwright package> [CHROMIUM=<chromium binary>] [SHOTS=<folder>]
//   [JSQR=<path to jsqr's dist/jsQR.js, to read the QR code back>] node site/tests/e2e.mjs
//
// Not part of `npm test` (it needs a browser); the GitHub workflow runs the Node tests only.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { REPO, buildTo } from './helpers.mjs';
import { startServer } from '../lib/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const jsQR = process.env.JSQR ? require(process.env.JSQR) : null;
const SHOTS = process.env.SHOTS ?? null;

const UA = {
  android:
    'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  desktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
};
const DEVICES = {
  phone: { viewport: { width: 360, height: 780 }, userAgent: UA.android, isMobile: true, hasTouch: true },
  iphone: { viewport: { width: 390, height: 844 }, userAgent: UA.iphone, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, userAgent: UA.desktop },
};
const PAGES = [
  '/',
  '/i/K7QM2XJ9',
  '/i/k7qm-2xj9',
  '/i/bad',
  '/terms',
  '/privacy',
  '/health-and-safety',
  '/community-rules',
  '/support',
  '/delete-account',
  '/nothing-here',
];
const APK = 'https://github.com/RvaJelly/Valtrix/releases/latest/download/voltrix.apk';

const site = buildTo();
const en = JSON.parse(site.read('i/l/en.json'));
const af = JSON.parse(site.read('i/l/af.json'));
const ar = JSON.parse(site.read('i/l/ar.json'));
const index = JSON.parse(site.read('i/l/index.json'));
const locales = JSON.parse(readFileSync(join(REPO, 'i18n/locales.json'), 'utf8'));
const { server, port } = await startServer(site.out, 0);
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
if (SHOTS) {
  rmSync(SHOTS, { recursive: true, force: true });
  mkdirSync(SHOTS, { recursive: true });
}

const failures = [];
let checks = 0;
function expect(ok, label, detail = '') {
  checks += 1;
  if (!ok) failures.push(`${label}${detail ? `: ${detail}` : ''}`);
}

const shotName = (path) =>
  path === '/'
    ? 'home'
    : path
        .replace(/^\//, '')
        .replace(/[/?=]+/g, '-')
        .replace(/[^A-Za-z0-9_-]/g, '');

// A new browser window for one device, colour scheme and motion setting, watching what every page does.
async function open(device, { scheme = 'light', motion = 'reduce', bypassCSP = false, js = true } = {}) {
  const context = await browser.newContext({
    ...DEVICES[device],
    colorScheme: scheme,
    reducedMotion: motion,
    bypassCSP,
    javaScriptEnabled: js,
    locale: 'en-ZA',
  });
  const seen = { errors: [], outside: [] };
  context.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(`${origin}/`)) seen.outside.push(url);
  });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') seen.errors.push(`console ${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (e) => seen.errors.push(`page error: ${e.message}`));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  // Stop the stores, the APK and voltrix:// from leaving the test (they would fail anyway, offline).
  await context.route(
    (url) => !url.href.startsWith(`${origin}/`),
    (route) => route.abort(),
  );
  return { context, page, seen };
}

async function load(page, path, wantStatus) {
  const res = await page.goto(origin + path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.documentElement.classList.contains('wait'), null, { timeout: 2500 });
  return res;
}

// What every page must get right, whatever the device.
// On a phone (`touch`), every link and button is at least 44 px tall, except a link inside a sentence.
async function pageChecks(page, seen, label, { notFound = false, touch = false } = {}) {
  // The 404 page's own status shows in the console as a failed load: that one is expected.
  if (notFound) {
    const own = (e) => /status of 404/.test(e);
    seen.errors.splice(0, seen.errors.length, ...seen.errors.filter((e) => !own(e)));
  }
  const r = await page.evaluate((touch) => {
    const vw = document.documentElement.clientWidth;
    const out = {
      vw,
      scrollWidth: document.documentElement.scrollWidth,
      sticking: [],
      clipped: [],
      edge: [],
      small: [],
      images: [],
      fonts: [],
    };
    const hiddenByAncestor = (el) => !!el.closest('[hidden], .sr-only, .offscreen, noscript, .skip');
    for (const el of document.body.querySelectorAll('*')) {
      if (hiddenByAncestor(el)) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const style = getComputedStyle(el);
      if (style.position === 'fixed' && el === document.body) continue;
      if (rect.right > vw + 0.5 || rect.left < -0.5) {
        // Decoration that is meant to bleed (the soft glow) is drawn with ::before, so never an element.
        out.sticking.push(
          `${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} ${Math.round(rect.left)}..${Math.round(rect.right)}`,
        );
      }
      // Words never touch the edge of the screen: every page keeps its side margins to the end.
      const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (ownText && (rect.left < 8 || rect.right > vw - 8)) {
        out.edge.push(
          `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}" ${Math.round(rect.left)}..${Math.round(rect.right)}`,
        );
      }
      const clips = ['hidden', 'clip'].includes(style.overflowX) || style.textOverflow === 'ellipsis';
      if (clips && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim()) {
        out.clipped.push(`${el.tagName.toLowerCase()}.${el.className} ${el.scrollWidth}>${el.clientWidth}`);
      }
    }
    const inSentence = (el) =>
      getComputedStyle(el).display === 'inline' &&
      [...el.parentElement.childNodes].some((n) => n !== el && n.nodeType === 3 && n.textContent.trim());
    if (touch) {
      for (const el of document.body.querySelectorAll('a[href], button, summary, select')) {
        if (hiddenByAncestor(el) || inSentence(el)) continue;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        if (rect.height < 44 - 0.5) {
          const name = (el.getAttribute('aria-label') || el.textContent).trim().replace(/\s+/g, ' ').slice(0, 40);
          out.small.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(rect.height)} px`);
        }
      }
    }
    for (const img of document.images)
      if (!img.complete || !img.naturalWidth) out.images.push(img.currentSrc || img.src);
    for (const f of document.fonts) if (f.status === 'loaded') out.fonts.push(`${f.family} ${f.weight}`);
    out.csp = window.__csp ?? [];
    return out;
  }, touch);
  expect(r.scrollWidth <= r.vw, `${label}: no sideways scrolling`, `${r.scrollWidth} > ${r.vw}`);
  expect(!r.sticking.length, `${label}: everything inside the screen`, r.sticking.slice(0, 4).join('; '));
  expect(!r.clipped.length, `${label}: no cut-off text`, r.clipped.slice(0, 4).join('; '));
  expect(!r.edge.length, `${label}: words keep clear of the screen's edges`, r.edge.slice(0, 4).join('; '));
  expect(!r.small.length, `${label}: links and buttons big enough to tap`, r.small.slice(0, 4).join('; '));
  expect(!r.images.length, `${label}: images loaded`, r.images.join(', '));
  expect(
    r.fonts.some((f) => f.startsWith('Inter')) || r.fonts.some((f) => f.startsWith('Chakra')),
    `${label}: the brand fonts loaded`,
    r.fonts.join(', '),
  );
  expect(!r.csp.length, `${label}: nothing blocked by the security policy`, r.csp.join('; '));
  expect(!seen.outside.length, `${label}: nothing loaded from anywhere else`, seen.outside.join(', '));
  expect(!seen.errors.length, `${label}: no script errors or warnings`, seen.errors.join(' | '));
  seen.outside.length = 0;
  seen.errors.length = 0;
}

// WCAG contrast of every piece of visible text against what is behind it: 4.5 to 1, or 3 to 1 for large text.
async function contrastCheck(page, label) {
  const low = await page.evaluate(() => {
    const parse = (c) => {
      let m = /^rgba?\(([^)]+)\)$/.exec(c);
      if (m) {
        const p = m[1]
          .split(/[\s,/]+/)
          .filter(Boolean)
          .map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
      }
      m = /^color\(srgb ([^)]+)\)$/.exec(c);
      if (m) {
        const p = m[1]
          .split(/[\s/]+/)
          .filter(Boolean)
          .map(Number);
        return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 };
      }
      return null;
    };
    const over = (top, under) => ({
      r: top.r * top.a + under.r * (1 - top.a),
      g: top.g * top.a + under.g * (1 - top.a),
      b: top.b * top.a + under.b * (1 - top.a),
      a: 1,
    });
    const lum = ({ r, g, b }) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const background = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return null;
        const c = parse(s.backgroundColor);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 1) break;
        }
      }
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      if (matchMedia('(prefers-color-scheme: dark)').matches) bg = { r: 14, g: 14, b: 15, a: 1 };
      for (const c of layers.reverse()) bg = over(c, bg);
      return bg;
    };
    const out = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('[hidden], .sr-only, .offscreen, noscript, .skip, svg')) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const s = getComputedStyle(el);
      if (s.visibility !== 'visible' || Number(s.opacity) === 0) continue;
      const fg = parse(s.color);
      const bg = background(el);
      if (!fg || !bg) continue;
      const text = over(fg, bg);
      const [a, b] = [lum(text), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) {
        out.push(
          `"${el.textContent.trim().slice(0, 40)}" ${ratio.toFixed(2)} (${s.color} on rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}))`,
        );
      }
    }
    return out;
  });
  expect(!low.length, `${label}: readable contrast`, low.slice(0, 5).join('; '));
}

async function shoot(page, name, { full = true } = {}) {
  if (!SHOTS) return;
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full });
}

// What the invite page shows, read from the page.
const invite = (page) =>
  page.evaluate(() => {
    const vis = (id) => {
      const el = document.getElementById(id);
      return el && !el.hidden && el.getBoundingClientRect().height > 0;
    };
    const $ = (id) => document.getElementById(id);
    return {
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      title: document.querySelector('h1').textContent,
      code: vis('code-box') ? $('code').textContent : null,
      get: vis('get') ? $('get').getAttribute('href') : null,
      getText: $('get').textContent,
      note: vis('note') ? $('note').textContent : null,
      open: vis('open') ? $('open').getAttribute('href') : null,
      direct: vis('direct') ? $('direct').getAttribute('href') : null,
      qr: vis('qr'),
      langPick: vis('lang-pick'),
      lead: vis('lead'),
    };
  });

// The QR code drawn on the page, read back by an independent decoder.
async function readQr(page) {
  const { box, d } = await page.evaluate(() => {
    const svg = document.querySelector('#qr-code svg');
    return { box: svg.getAttribute('viewBox'), d: svg.querySelector('path').getAttribute('d') };
  });
  const size = Number(box.split(' ')[2]);
  const scale = 6;
  const px = size * scale;
  const data = new Uint8ClampedArray(px * px * 4).fill(255);
  for (const m of d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    const [x, y] = [Number(m[1]), Number(m[2])];
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        const i = ((y * scale + dy) * px + x * scale + dx) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
      }
    }
  }
  return jsQR(data, px, px)?.data ?? null;
}

// The invite code is one unbroken line: it must fit inside its box.
async function codeFits(page, label) {
  const r = await page.evaluate(() => {
    const code = document.getElementById('code');
    const box = document.getElementById('code-box');
    if (!code || box.hidden) return null;
    const c = code.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    return { left: c.left - b.left, right: b.right - c.right, scroll: code.scrollWidth, width: code.clientWidth };
  });
  if (!r) return;
  expect(
    r.left >= 8 && r.right >= 8 && r.scroll <= r.width + 1,
    `${label}: the code fits in its box`,
    JSON.stringify(r),
  );
}

// ---------- Every page, phone and computer, light and dark ----------

for (const device of ['phone', 'desktop']) {
  for (const scheme of ['light', 'dark']) {
    const { context, page, seen } = await open(device, { scheme });
    for (const path of PAGES) {
      const label = `${path} ${device} ${scheme}`;
      const res = await load(page, path);
      expect(res.status() === (path === '/nothing-here' ? 404 : 200), `${label}: status`, String(res.status()));
      const csp = res.headers()['content-security-policy'] ?? '';
      expect(csp.startsWith("default-src 'none'"), `${label}: security policy sent`);
      await pageChecks(page, seen, label, { notFound: path === '/nothing-here', touch: device === 'phone' });
      if (path.startsWith('/i/')) await codeFits(page, label);
      await contrastCheck(page, label);
      await shoot(page, `${shotName(path)}-${device === 'phone' ? '360' : '1280'}-${scheme}`);
    }
    await context.close();
  }
}

// ---------- Text at 1.3x (a larger text setting), every page on the phone ----------

for (const scheme of ['light', 'dark']) {
  const { context, page, seen } = await open('phone', { scheme, bypassCSP: true });
  for (const path of PAGES) {
    await load(page, path);
    await page.addStyleTag({ content: 'html { font-size: 130% !important; }' });
    await page.waitForTimeout(50);
    const label = `${path} phone ${scheme} text 1.3x`;
    await pageChecks(page, seen, label, { notFound: path === '/nothing-here', touch: true });
    if (path.startsWith('/i/')) await codeFits(page, label);
    if (scheme === 'light') await shoot(page, `${shotName(path)}-360-text130`);
  }
  await context.close();
}

{
  const { context, page, seen } = await open('desktop', { bypassCSP: true });
  for (const path of ['/', '/i/K7QM2XJ9', '/terms']) {
    await load(page, path);
    await page.addStyleTag({ content: 'html { font-size: 130% !important; }' });
    await page.waitForSelector(path.startsWith('/i/') ? '#qr-code svg' : 'main');
    const label = `${path} desktop text 1.3x`;
    await pageChecks(page, seen, label);
    if (path.startsWith('/i/')) await codeFits(page, label);
    await shoot(page, `${shotName(path)}-1280-text130`, { full: false });
  }
  await context.close();
}

// ---------- The invite page ----------

{
  // Android, the phone's language (English), today's config: the APK, the note, Open it.
  const { context, page, seen } = await open('phone');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await load(page, '/i/k7qm-2xj9');
  let v = await invite(page);
  expect(v.code === 'K7QM-2XJ9', 'Android: the code, shown in two groups', v.code);
  expect(
    v.get === APK && v.getText === en.getApk,
    'Android: Download Voltrix for Android, the APK',
    `${v.get} ${v.getText}`,
  );
  expect(v.note === en.apkNote, 'Android: the allow-the-install note', v.note);
  expect(v.open === 'voltrix://', 'Android: Already have Voltrix? Open it', v.open);
  expect(v.direct === null && v.qr === false, 'Android: no second link and no QR code');
  expect(v.langPick, 'Android: the language button shows');
  await page.click('#copy');
  expect((await page.evaluate(() => navigator.clipboard.readText())) === 'K7QM-2XJ9', 'Copy code copies K7QM-2XJ9');
  expect((await page.textContent('#copy')) === en.copied, 'Copy code says Copied');
  await page.evaluate(() => navigator.clipboard.writeText(''));
  // The test browser has no Voltrix app: keep voltrix:// from being opened (the page's own click still runs).
  await page.evaluate(() =>
    window.addEventListener('click', (e) => {
      if (e.target.closest('#open')) e.preventDefault();
    }),
  );
  await page.click('#open');
  await page.waitForTimeout(100);
  expect((await page.evaluate(() => navigator.clipboard.readText())) === 'K7QM-2XJ9', 'Open it copies the code');
  expect((await invite(page)).note === en.openNote, 'Open it says where to paste the code');
  // The language button: Arabic, right to left, then Afrikaans.
  await page.selectOption('#lang', 'ar');
  await page.waitForFunction(() => document.documentElement.dir === 'rtl');
  v = await invite(page);
  expect(
    v.lang === 'ar' && v.title === ar.title && v.getText === ar.getApk,
    'Language button: Arabic',
    JSON.stringify(v),
  );
  await pageChecks(page, seen, '/i/ language button ar');
  await shoot(page, 'i-language-button-ar-360', { full: false });
  await page.selectOption('#lang', 'af');
  await page.waitForFunction(() => document.documentElement.lang === 'af');
  v = await invite(page);
  expect(v.dir === 'ltr' && v.title === af.title, 'Language button: Afrikaans, left to right', JSON.stringify(v));
  // A broken link.
  await load(page, '/i/bad');
  v = await invite(page);
  expect(
    v.code === null && !v.lead && v.title === en.badTitle && v.note === en.bad && v.get === null && v.open === null,
    'A broken link: its own title and message only',
    JSON.stringify(v),
  );
  await context.close();
}

// Every language the page lists (i/l/index.json: English and the visible languages, and today's Afrikaans and
// Arabic until those are visible), from the link's ?l=.
for (const { code: lang } of index.languages.filter((l) => l.code !== 'en')) {
  const strings = JSON.parse(site.read(`i/l/${lang}.json`));
  const dir = index.rtl.includes(lang) || index.rtl.includes(lang.split('-')[0]) ? 'rtl' : 'ltr';
  for (const scheme of ['light', 'dark']) {
    const { context, page, seen } = await open('phone', { scheme });
    await load(page, `/i/K7QM2XJ9?l=${lang}`);
    const v = await invite(page);
    const label = `/i/?l=${lang} phone ${scheme}`;
    expect(v.lang === lang && v.dir === dir, `${label}: language and direction`, `${v.lang} ${v.dir}`);
    const heading = await page.evaluate(() => {
      const s = getComputedStyle(document.getElementById('title'));
      return { transform: s.textTransform, spacing: s.letterSpacing };
    });
    expect(
      dir === 'ltr' || (heading.transform === 'none' && (heading.spacing === 'normal' || parseFloat(heading.spacing) === 0)),
      `${label}: a right-to-left heading is neither upper-cased nor spaced out`,
      JSON.stringify(heading),
    );
    expect(
      v.title === strings.title && v.getText === strings.getApk && v.note === strings.apkNote,
      `${label}: translated`,
      JSON.stringify(v),
    );
    expect(v.code === 'K7QM-2XJ9', `${label}: the code reads left to right`, v.code);
    await pageChecks(page, seen, label);
    await contrastCheck(page, label);
    await shoot(page, `i-K7QM2XJ9-l-${lang}-360-${scheme}`);
    await context.close();
  }
  const { context, page, seen } = await open('desktop');
  await load(page, `/i/K7QM2XJ9?l=${lang}`);
  await pageChecks(page, seen, `/i/?l=${lang} desktop`);
  if (jsQR) {
    const read = await readQr(page);
    expect(read === `${origin}/i/K7QM2XJ9?l=${lang}`, `/i/?l=${lang} desktop: the QR code keeps the language`, read);
  }
  await shoot(page, `i-K7QM2XJ9-l-${lang}-1280-light`);
  await context.close();
}

{
  // Type per script (design-worldwide §6.2): the invite page's heading and code label in one language of each row,
  // set as the page sets it (<html lang>), against i18n/locales.json. In the Arabic and Urdu samples the heading is
  // in their script, so the Noto file it needs loads; the code keeps its own font in every language.
  const { context, page } = await open('phone');
  await load(page, '/i/K7QM2XJ9');
  const plain = ['latin', 'cyrillic-greek'];
  const samples = { ar: 'ادعوك إلى فولتريكس', ur: 'آپ کو وولٹرکس میں دعوت ہے' };
  for (const code of ['en', 'tr', 'az', 'ga', 'vi', 'ha', 'ru', 'el', 'hy', 'ka', 'ar', 'ps', 'ur', 'he', 'am', 'hi', 'th', 'my', 'zh-Hant', 'ja']) {
    const l = locales.find((x) => x.code === code);
    const r = await page.evaluate(
      async ({ code, dir, sample }) => {
        document.documentElement.lang = code;
        document.documentElement.dir = dir;
        const title = document.getElementById('title');
        if (sample) title.textContent = sample;
        await document.fonts.ready;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        await document.fonts.ready;
        const s = getComputedStyle(title);
        const e = getComputedStyle(document.querySelector('.code-box .eyebrow'));
        const loaded = [];
        for (const f of document.fonts) if (f.status === 'loaded') loaded.push(f.family);
        return {
          transform: s.textTransform,
          spacing: s.letterSpacing,
          eyebrowTransform: e.textTransform,
          eyebrowSpacing: e.letterSpacing,
          family: s.fontFamily.split(',')[0].trim().replace(/["']/g, ''),
          code: getComputedStyle(document.getElementById('code')).fontFamily.split(',')[0].trim().replace(/["']/g, ''),
          loaded,
        };
      },
      { code, dir: index.rtl.includes(code) ? 'rtl' : 'ltr', sample: samples[code] ?? null },
    );
    const label = `/i/ type per script, ${code}`;
    const noCaps = (!plain.includes(l.fonts.class) && code !== 'hy') || ['tr', 'az', 'ga', 'el'].includes(code);
    const spaced = (v) => v !== 'normal' && parseFloat(v) !== 0;
    expect(r.transform === (noCaps ? 'none' : 'uppercase'), `${label}: heading uppercase`, r.transform);
    expect(r.eyebrowTransform === (noCaps ? 'none' : 'uppercase'), `${label}: label uppercase`, r.eyebrowTransform);
    expect(spaced(r.eyebrowSpacing) === plain.includes(l.fonts.class), `${label}: letter spacing`, r.eyebrowSpacing);
    expect(plain.includes(l.fonts.class) || !spaced(r.spacing), `${label}: no heading letter spacing`, r.spacing);
    const heading = l.fonts.heading === 'system' ? 'system-ui' : l.fonts.heading;
    expect(r.family === heading, `${label}: heading font ${heading}`, r.family);
    expect(r.code === 'Chakra Petch', `${label}: the code in Chakra Petch`, r.code);
    if (samples[code]) expect(r.loaded.includes(heading), `${label}: ${heading} loaded`, r.loaded.join(', '));
  }
  await context.close();
}

{
  // A computer: the code large and a QR code of the same link for the phone.
  const { context, page } = await open('desktop');
  await load(page, '/i/k7qm-2xj9');
  await page.waitForSelector('#qr-code svg');
  const v = await invite(page);
  expect(
    v.code === 'K7QM-2XJ9' && v.qr && v.get === null && v.open === null,
    'Computer: the code and a QR code',
    JSON.stringify(v),
  );
  if (jsQR) {
    const read = await readQr(page);
    expect(read === `${origin}/i/K7QM2XJ9`, 'Computer: the QR code is this invite link', read);
  } else console.log('(JSQR not set: the QR code was not read back)');
  const codeSize = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('code')).fontSize));
  expect(codeSize >= 40, 'Computer: the code is shown large', String(codeSize));
  await context.close();
}

{
  // iPhone: on its way, and the code still there.
  const { context, page, seen } = await open('iphone');
  await load(page, '/i/K7QM2XJ9');
  const v = await invite(page);
  expect(
    v.code === 'K7QM-2XJ9' && v.get === null && v.open === null && v.note === en.soon,
    'iPhone: on its way',
    JSON.stringify(v),
  );
  await pageChecks(page, seen, '/i/ iphone');
  await shoot(page, 'i-K7QM2XJ9-iphone-light');
  await context.close();
}

{
  // No JavaScript: the English page with the code's place explained and the APK.
  const { context, page } = await open('phone', { js: false });
  await page.goto(`${origin}/i/K7QM2XJ9`);
  const text = await page.textContent('body');
  expect(
    text.includes(en.title) && text.includes('I have an invite code'),
    'No JavaScript: the page still explains',
    text.slice(0, 200),
  );
  expect(!!(await page.$(`noscript`)), 'No JavaScript: the no-script note is in the page');
  await shoot(page, 'i-K7QM2XJ9-nojs-360', { full: false });
  await context.close();
}

// ---------- Motion, keyboard and links ----------

{
  const { context, page, seen } = await open('phone', { motion: 'no-preference' });
  await load(page, '/');
  const moving = await page.evaluate(() => getComputedStyle(document.querySelector('.hero-copy')).animationName);
  expect(moving === 'rise', 'Motion: the hero rises in when motion is welcome', moving);
  await page.waitForTimeout(700);
  await pageChecks(page, seen, '/ with motion');
  await context.close();
}
{
  const { context, page } = await open('phone', { motion: 'reduce' });
  for (const path of ['/', '/i/K7QM2XJ9']) {
    await load(page, path);
    const moving = await page.evaluate(
      () => [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).animationName !== 'none').length,
    );
    expect(moving === 0, `Reduced motion: nothing moves on ${path}`, String(moving));
  }
  await context.close();
}
{
  const { context, page } = await open('desktop');
  await load(page, '/terms');
  await page.keyboard.press('Tab');
  const skip = await page.evaluate(() => {
    const el = document.activeElement;
    const r = el.getBoundingClientRect();
    return { text: el.textContent, top: r.top, bottom: r.bottom };
  });
  expect(
    skip.text === 'Skip to content' && skip.top >= 0,
    'Keyboard: the first Tab shows Skip to content',
    JSON.stringify(skip),
  );
  await page.click('a[href="#part-b"]');
  await page.waitForTimeout(300);
  const partB = await page.evaluate(() => document.getElementById('part-b').getBoundingClientRect().top);
  expect(partB >= 0 && partB < 200, 'Terms: a part link scrolls to the part, below the sticky header', String(partB));
  await context.close();
}

await browser.close();
server.close();

console.log(`${checks} checks, ${failures.length} failed${SHOTS ? `; screenshots in ${SHOTS}` : ''}.`);
for (const f of failures) console.log(`  FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
