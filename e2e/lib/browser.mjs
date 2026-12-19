// Opening one screen state in Chromium the same way every time (DESIGN 12.1): the fake plugged into the context,
// en-ZA, Africa/Johannesburg, reduced motion, time starting at the fixtures' clock, the person signed in by the saved
// login, every outside request stopped and noted, console errors, page errors and dialogs recorded, and a ready
// condition (the fake has no open request, no loading placeholder, no reel spinner in view, fonts loaded, the start-up
// V gone, the page quiet).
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
  return page
    .evaluate(
      (selector) =>
        [...document.querySelectorAll(selector)].some((e) => {
          if (!e.checkVisibility()) return false;
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
        }),
      REEL_SPINNER,
    )
    .catch(() => false);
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

// Waits until the screen is ready (DESIGN 12.1) and has stayed so for `quiet` ms.
export async function waitReady(page, fake, { timeout = 20000, quiet = 400 } = {}) {
  const start = Date.now();
  let calmSince = null;
  let lastCount = -1;
  while (Date.now() - start < timeout) {
    const state = await page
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
      }), REEL_SPINNER)
      .catch(() => null);
    const count = fake.requests.length;
    const calm =
      state && !state.loading && !state.splash && state.fonts === 'loaded' && state.root && fake.inflight === 0 && count === lastCount;
    lastCount = count;
    if (calm) {
      calmSince ??= Date.now();
      if (Date.now() - calmSince >= quiet) return { ready: true, ms: Date.now() - start };
    } else calmSince = null;
    await page.waitForTimeout(100);
  }
  return { ready: false, ms: Date.now() - start };
}
