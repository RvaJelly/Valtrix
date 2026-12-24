// Opening one screen state in Chromium the same way every time (DESIGN 12.1): the fake plugged into the context,
// en-ZA, Africa/Johannesburg, reduced motion, time starting at the fixtures' clock, the person signed in by the saved
// login, every outside request stopped and noted, console errors, page errors and dialogs recorded, and a ready
// condition (the fake has no open request, no loading placeholder, no reel spinner in view, fonts loaded, the start-up
// V gone, an open sheet still, the page quiet).
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { createFake, attach, CLOCK, FAKE_ORIGIN } from '../fake/server.mjs';
import { CACHE, E2E } from './paths.mjs';

const require = createRequire(join(E2E, 'package.json'));

export function playwright() {
  try {
    return require('playwright');
  } catch {
    // The container's copy (NODE_PATH), DESIGN 12.1.
    return createRequire(import.meta.url)('playwright');
  }
}

export const FONTS_CONF = join(E2E, 'fonts', 'fonts.conf');

export const WIDTHS = { 360: 780, 390: 844, 1280: 800 };
const UA = {
  android:
    'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  desktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
};
export function device(width) {
  if (width >= 1000) return { viewport: { width, height: WIDTHS[width] ?? 800 }, userAgent: UA.desktop };
  return {
    viewport: { width, height: WIDTHS[width] ?? 780 },
    userAgent: width === 390 ? UA.iphone : UA.android,
    isMobile: true,
    hasTouch: true,
  };
}

// Chromium with only the harness's fonts (fonts/fonts.conf).
export async function launch({ fonts = FONTS_CONF } = {}) {
  const { chromium } = playwright();
  const env = { ...process.env };
  if (fonts) {
    env.FONTCONFIG_FILE = fonts;
    // fonts.conf keeps its cache under $XDG_CACHE_HOME/fontconfig: e2e/.cache/fontconfig.
    env.XDG_CACHE_HOME = CACHE;
  }
  return chromium.launch({ env, args: ['--font-render-hinting=none', '--disable-lcd-text', '--disable-gpu'] });
}

// The key supabase-js keeps the login under for the fake's address (apps/*/src/lib/supabase.ts:17).
export const LOGIN_KEY = `sb-${new URL(FAKE_ORIGIN).hostname.split('.')[0]}-auth-token`;

// Opens a screen state: { app origin, path, fixtures (module objects), as (an auth.users id or email, or null),
// width, storage (more localStorage entries), locale }. Returns { context, page, fake, seen }.
export async function openScreen(browser, state) {
  const width = state.width ?? 360;
  const fake = createFake({ fixtures: state.fixtures, now: state.clock ?? CLOCK, hooks: state.hooks ?? {} });
  const context = await browser.newContext({
    ...device(width),
    locale: 'en-ZA',
    timezoneId: 'Africa/Johannesburg',
    reducedMotion: 'reduce',
    colorScheme: state.colorScheme ?? 'dark',
    deviceScaleFactor: 1,
  });
  const seen = { console: [], errors: [], outside: [], dialogs: [], requests: [] };
  const origin = state.origin;
  context.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return;
    if (!url.startsWith(`${origin}/`) && !url.startsWith(`${FAKE_ORIGIN}/`) && !url.startsWith('ws://127.0.0.1:54321/')) {
      seen.outside.push(url);
    }
  });
  // Nothing leaves the machine: anything not the app or the fake is stopped (and noted above).
  await context.route(
    (u) => u.origin !== origin && u.origin !== FAKE_ORIGIN && u.protocol !== 'data:' && u.protocol !== 'blob:',
    (route) => route.abort('blockedbyclient'),
  );
  await attach(context, fake);
  const storage = { ...(state.storage ?? {}) };
  if (state.as) storage[LOGIN_KEY] = JSON.stringify(fake.auth.savedLogin(state.as));
  await context.addInitScript(
    ({ entries }) => {
      try {
        if (sessionStorage.getItem('__e2e_seeded')) return;
        sessionStorage.setItem('__e2e_seeded', '1');
        for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      } catch {
        // A page with no storage (about:blank).
      }
    },
    { entries: storage },
  );
  const page = await context.newPage();
  // The page's clock starts at the fixtures' clock and runs from there. setFixedTime (DESIGN 12.1) would stop
  // Date.now, and react-native's Animated times its fades with Date.now, so a card fading in would stay at
  // opacity 0 for ever; a screen is ready and recorded within seconds of the start, so what it shows of the time
  // ("in 1 h", "12 h ago") is the same on every run.
  await page.clock.install({ time: new Date(state.clock ?? CLOCK) });
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') seen.console.push(`${type}: ${msg.text()}`);
  });
  // An error without a JavaScript stack (a thrown string or object, an error whose stack was cleared) comes with an
  // empty stack, so it is named by its name and message instead of being recorded empty; a thrown string has no name.
  page.on('pageerror', (e) => seen.errors.push(e.stack || (e.name ? `${e.name}: ${e.message}` : e.message)));
  page.on('dialog', async (dialog) => {
    seen.dialogs.push({ type: dialog.type(), message: dialog.message() });
    await dialog.dismiss().catch(() => {});
  });
  page.on('request', (req) => {
    if (req.url().startsWith(FAKE_ORIGIN)) seen.requests.push(`${req.method()} ${req.url().slice(FAKE_ORIGIN.length)}`);
  });
  return { context, page, fake, seen, width };
}

// A reel's spinner (components/reel-view.tsx, until its video can play) visible and inside the viewport.
export const REEL_SPINNER = '[data-testid="reel-view"] [role="progressbar"]';
export async function reelSpinnerInView(page) {
  return bounded(page.evaluate(
      (selector) =>
        [...document.querySelectorAll(selector)].some((e) => {
          if (!e.checkVisibility()) return false;
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
        }),
      REEL_SPINNER,
    ), false);
}

// Watches for a reel's spinner in view while a recording is made. A reel's video loops, and on the web each loop seeks
// back to the start: the browser says `waiting`, expo-video's player says `loading`, and the reel draws its spinner for
// a moment, on a clock of the video's own that the page's paused clock does not stop. So a screen that was ready can
// still be recorded with the spinner in it (M3a's `social-share-failed` and the comments states). The function returned
// ends the watch and says whether a spinner was in view at any moment of it.
export async function watchReelSpinner(page) {
  await bounded(
    page.evaluate((selector) => {
      const w = { seen: false };
      const look = () => {
        w.seen ||= [...document.querySelectorAll(selector)].some((e) => {
          if (!e.checkVisibility()) return false;
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
        });
      };
      look();
      w.observer = new MutationObserver(look);
      w.observer.observe(document.body, { childList: true, subtree: true });
      window.__e2eSpinner = w;
    }, REEL_SPINNER),
    null,
  );
  return () =>
    bounded(
      page.evaluate(() => {
        const w = window.__e2eSpinner;
        w?.observer.disconnect();
        delete window.__e2eSpinner;
        return w?.seen ?? false;
      }),
      false,
    );
}

// A page call that may never answer (a page stuck under load), given up after `ms` with `fallback`, so one call cannot
// hold a screen until its time limit (suites/sweep.mjs SCREEN_TIMEOUT_MS) and the wait it is part of stays bounded.
export const PAGE_CALL_MS = 10000;
export function bounded(promise, fallback, ms = PAGE_CALL_MS) {
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise.catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

// How long an open sheet that keeps moving may hold the wait once everything else is ready. A sheet's slide or fade
// takes well under a second (components/sheet.tsx); C5's money-sell states, X3's social-comments-report and K2's
// English runs recorded sheets that had not settled. Something in a sheet that never stops (a spinner) holds it no
// longer than this.
export const SHEET_MS = 3000;

// The identity transforms an animation leaves behind (components/sheet.tsx's translateY(0px) once the sheet has slid
// up) taken off before a recording, with `isolation: isolate` keeping the stacking context they made. Chromium draws
// text under a transform at a fractional offset (the sheet rests at 67.53 px at 390) a half pixel up or down from
// run to run on the same build, which made C5's money-sell states differ from themselves by 69 to 894 pixels; without
// the transform it draws them the same every time. A transform that moves something (a switch's knob) stays, and so
// does one that holds a fixed element (its containing block). Nothing moves: an identity transform changes no box.
// Returns how many were taken off.
export async function snapTransforms(page) {
  return bounded(
    page.evaluate(() => {
      let n = 0;
      for (const el of document.querySelectorAll('*')) {
        if (getComputedStyle(el).transform !== 'matrix(1, 0, 0, 1, 0, 0)') continue;
        if ([...el.querySelectorAll('*')].some((d) => getComputedStyle(d).position === 'fixed')) continue;
        el.style.setProperty('transform', 'none', 'important');
        el.style.setProperty('isolation', 'isolate', 'important');
        n += 1;
      }
      return n;
    }),
    0,
  );
}

// The settle after the page's clock is paused for the recording: waitReady, tried again (up to `retries` more
// times) while a reel's spinner is still in view, since a video that is still loading is not what the screen shows
// once it plays (C5's `social-comments-options` at 1280 px recorded a progress bar once, where the base showed "Turn
// sound on"). Returns waitReady's { ready, ms }, ms counting every try.
export async function settle(page, fake, { timeout = 5000, quiet = 200, retries = 5 } = {}) {
  let res = await waitReady(page, fake, { timeout, quiet });
  let ms = res.ms;
  for (let i = 0; i < retries && !res.ready && (await reelSpinnerInView(page)); i += 1) {
    res = await waitReady(page, fake, { timeout, quiet });
    ms += res.ms;
  }
  return { ready: res.ready, ms };
}

// Waits until the screen is ready (DESIGN 12.1) and has stayed so for `quiet` ms. An open sheet (a modal dialog) must
// also be still: its box, and the boxes and opacity of what an animation moves inside it, the same from one look to
// the next, for at most SHEET_MS once the rest is ready.
export async function waitReady(page, fake, { timeout = 20000, quiet = 400, sheetMs = SHEET_MS } = {}) {
  const start = Date.now();
  let calmSince = null;
  let readySince = null;
  let lastCount = -1;
  let lastSheets = null;
  while (Date.now() - start < timeout) {
    const state = await bounded(page
      .evaluate((spinner) => ({
        // A loading placeholder counts by its English label or by its test id, which it keeps in every language
        // (SkeletonRows and the views given testID="loading"); a selector list matches each element once. One on a
        // screen the navigator keeps hidden behind this one does not count. A reel's spinner (components/reel-view.tsx,
        // until its video can play) counts only while it is visible and inside the viewport, so a reel out of view,
        // which the screen does not show, does not hold the wait.
        loading:
          [...document.querySelectorAll('[aria-label="Loading"], [data-testid="loading"]')].filter((e) =>
            e.checkVisibility(),
          ).length +
          [...document.querySelectorAll(spinner)].filter((e) => {
            if (!e.checkVisibility()) return false;
            const r = e.getBoundingClientRect();
            return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
          }).length,
        splash: !!document.getElementById('voltrix-splash'),
        fonts: document.fonts.status,
        root: !!document.getElementById('root')?.children.length,
        // Where each open sheet and what moves in it are, and how opaque (Animated writes transform and opacity inline).
        sheets: [...document.querySelectorAll('[role="dialog"]')]
          .filter((d) => d.checkVisibility())
          .flatMap((d) => [d, ...d.querySelectorAll('[style*="transform"], [style*="opacity"]')])
          .map((e) => {
            const b = e.getBoundingClientRect();
            return `${b.x},${b.y},${b.width},${b.height},${getComputedStyle(e).opacity}`;
          })
          .join(';'),
      }), REEL_SPINNER), null);
    const count = fake.requests.length;
    const ready =
      state && !state.loading && !state.splash && state.fonts === 'loaded' && state.root && fake.inflight === 0 && count === lastCount;
    const now = Date.now();
    if (ready) readySince ??= now;
    else readySince = null;
    const still = state !== null && state.sheets === lastSheets;
    const calm = ready && (still || now - readySince >= sheetMs);
    lastCount = count;
    lastSheets = state?.sheets ?? null;
    if (calm) {
      calmSince ??= Date.now();
      if (Date.now() - calmSince >= quiet) return { ready: true, ms: Date.now() - start };
    } else calmSince = null;
    await page.waitForTimeout(100);
  }
  return { ready: false, ms: Date.now() - start };
}
