// The parts every command and suite shares: the screen states of an app, the builds, opening a state in a locale
// and at a width, the checks of a screen, known.json, shards and a small worker pool.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { bidiCheck, fixtureValues } from '../checks/bidi.mjs';
import { fontsCheck } from '../checks/fonts.mjs';
import { layoutCheck } from '../checks/layout.mjs';
import { CLOCK, loadFixtures } from '../fake/server.mjs';
import { openScreen, settle, snapTransforms, waitReady } from './browser.mjs';
import { exportApp } from './export.mjs';
import { E2E } from './paths.mjs';
import { serveDir } from './serve.mjs';

export const LOCALES = ['en', 'en-XA', 'ar-XB'];

// A glob over state names ("settings*", "home,chat"): * any run of characters, ? one.
export function globMatcher(glob) {
  if (!glob) return () => true;
  const parts = glob.split(',').map((g) => g.trim()).filter(Boolean);
  const res = parts.map((g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`));
  return (name) => res.some((r) => r.test(name));
}

// The screen states of an app: screens/<app>/routes.mjs first, then each area's file, each state tagged with its
// file. Two states with one name fail.
export async function loadStates(app, { screens = null, dir = join(E2E, 'screens', app) } = {}) {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.mjs'))
    .sort((a, b) => (a === 'routes.mjs' ? -1 : b === 'routes.mjs' ? 1 : a.localeCompare(b)));
  const out = [];
  const names = new Map();
  for (const file of files) {
    const mod = await import(pathToFileURL(join(dir, file)).href);
    for (const st of mod.default ?? []) {
      if (names.has(st.name)) throw new Error(`screens/${app}: state ${st.name} is in ${names.get(st.name)} and ${file}`);
      names.set(st.name, file);
      out.push({ ...st, app, file });
    }
  }
  const pick = globMatcher(screens);
  return out.filter((st) => pick(st.name));
}

// --shard i/n: every n-th job, from the i-th (1-based).
export function shard(list, spec) {
  if (!spec) return list;
  const m = /^(\d+)\/(\d+)$/.exec(spec);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > Number(m[2])) throw new Error(`--shard takes i/n, as 1/4, not ${spec}`);
  const [i, n] = [Number(m[1]), Number(m[2])];
  return list.filter((_, k) => k % n === i - 1);
}

// Runs fn over the jobs with at most `workers` at once, keeping the jobs' order in the results.
export async function pool(jobs, workers, fn) {
  const out = new Array(jobs.length);
  let next = 0;
  const one = async () => {
    while (next < jobs.length) {
      const k = next;
      next += 1;
      out[k] = await fn(jobs[k], k);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, jobs.length)) }, one));
  return out;
}

// The app's build, served on a free port: { origin, dir, close }. `prepare` and `say`: export.mjs exportApp.
export async function serveApp(app, { repo, log, prepare, say } = {}) {
  const built = await exportApp(app, { repo, log, prepare, say });
  const served = await serveDir(built.dir);
  return { ...served, dir: built.dir, hash: built.hash, cached: built.cached };
}

// The address of a state in a locale: English is the default; another locale is chosen with ?locale= (DESIGN 11).
export function stateUrl(origin, path, locale = 'en') {
  const url = new URL(path, origin);
  if (locale && locale !== 'en') url.searchParams.set('locale', locale);
  return url.href;
}

// Opens a state and waits for it to be ready (and runs its act steps). Returns the screen with `ready`. `opened(s)`
// is called as soon as the context and page exist, so a caller with a time limit can close them (sweep.mjs).
export async function openState(browser, origin, state, { locale = 'en', width = 360, pause = true, opened } = {}) {
  const fixtures = [...(await loadFixtures(['base'])), ...(await loadFixtures(state.fixtures ?? []))];
  const s = await openScreen(browser, {
    origin,
    fixtures,
    as: state.as ?? null,
    hooks: state.hooks ?? {},
    storage: state.storage,
    clock: state.clock,
    colorScheme: state.colorScheme,
    width,
  });
  s.fixtures = fixtures;
  opened?.(s);
  await s.page.goto(stateUrl(origin, state.path, locale));
  s.ready = await waitReady(s.page, s.fake);
  if (state.act) {
    await state.act(s.page, s);
    s.ready = await waitReady(s.page, s.fake);
  }
  if (pause) {
    // Every screen is recorded at the same moment, 20 seconds after the fixtures' clock: the page's timers and
    // animation frames run up to it, then stop, so a story's progress bar or a workout's stopwatch shows the same
    // on every run. A screen whose page time is already past that moment (slow to get ready, or a long act) would be
    // recorded at a moment that changes from run to run: it is paused where it is and fails the determinism check.
    const at = new Date(state.clock ?? CLOCK).getTime() + RECORD_AFTER_MS;
    await pauseClock(s, at);
    // A reel's spinner still in view gets more time (browser.mjs settle).
    const settled = await settle(s.page, s.fake, { timeout: 5000, quiet: 200 });
    if (!settled.ready) s.ready = { ready: false, ms: s.ready.ms + settled.ms };
    // The identity transforms left by animations come off, so the same screen draws its text the same on every run
    // (browser.mjs snapTransforms).
    await snapTransforms(s.page);
  }
  return s;
}

// When a sweep records a screen, in the page's time after the fixtures' clock.
export const RECORD_AFTER_MS = 20000;

// How far ahead of the page's own time a late screen is paused: the page's clock goes on running between reading it
// and pausing it, and clock.pauseAt refuses a moment already past ('Cannot fast-forward to the past').
export const PAUSE_MARGIN_MS = 250;

// Pauses the page's clock at `at`, or, for a screen whose page time is already past it (s.late), a moment ahead of
// its own time. When the page's time passes the moment before the pause lands (the race seen in C4's and C5's runs),
// it reads the time again and tries once more, up to `tries` times. Returns the moment it paused at.
export async function pauseClock(s, at, { tries = 5 } = {}) {
  for (let i = 1; ; i += 1) {
    const now = await s.page.evaluate(() => Date.now());
    if (now >= at) s.late ??= { ms: now - (at - RECORD_AFTER_MS) };
    const target = now >= at ? now + PAUSE_MARGIN_MS : at;
    try {
      await s.page.clock.pauseAt(new Date(target));
      return target;
    } catch (e) {
      if (i >= tries || !/fast-forward to the past/i.test(String(e?.message ?? e))) throw e;
    }
  }
}

// Every check of a screen: ready, layout, console and requests, fonts, and in ar-XB the bidi check.
export async function checkScreen(s, state, { locale = 'en' } = {}) {
  const failures = [];
  if (!s.ready.ready) failures.push({ check: 'ready', element: 'page', detail: `not ready after ${s.ready.ms} ms` });
  if (s.late) {
    failures.push({
      check: 'determinism',
      element: 'page',
      detail: `ready at ${s.late.ms} ms of page time, past the recording moment (${RECORD_AFTER_MS} ms after the fixtures' clock); what it shows of the time can change from run to run`,
    });
  }
  const expectConsole = [...(state.hooks?.expectConsole ?? []), ...(state.expectConsole ?? [])];
  failures.push(...(await layoutCheck(s.page, s.seen, { expectConsole })));
  failures.push(...(await fontsCheck(s.page)));
  if (locale === 'ar-XB') {
    const tables = {};
    for (const f of s.fixtures) for (const [t, rows] of Object.entries(f.tables ?? {})) (tables[t] ??= []).push(...rows);
    failures.push(...(await bidiCheck(s.page, fixtureValues(tables))));
  }
  return failures;
}

// known.json: layout failures today's screens already have, by app, check and element. Reported, not failed.
export function loadKnown(file = join(E2E, 'known.json')) {
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, 'utf8'));
  return data.failures ?? [];
}
export function isKnown(known, app, failure) {
  return known.some((k) => k.app === app && k.check === failure.check && k.element === failure.element);
}
