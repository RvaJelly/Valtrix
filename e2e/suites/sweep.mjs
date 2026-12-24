// Every listed screen x locales x widths (DESIGN 12.1): 360 (Android), 390 (iPhone), 1280 (computer). Each screen is
// opened by URL with its fixtures, checked (ready, layout, console, requests, fonts, and bidi in ar-XB) and recorded:
// screenshot, visible text, dialogs and accessibility tree in out/<name>/<app>/<locale>/<width>/<state>.*, with
// out/<name>/report.html over all of them. With `twice`, every screen is opened a second time in a fresh context
// and the two screenshots must match.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { launch, settle, waitReady } from '../lib/browser.mjs';
import { checkScreen, isKnown, loadStates, openState, pool, serveApp, shard } from '../lib/harness.mjs';
import { comparePng, record } from '../lib/record.mjs';
import { writeReport } from '../lib/report.mjs';

export const name = 'sweep';
export const WIDTHS = [360, 390, 1280];

// How long one screen may take, from opening it to its recording (a state may give its own `timeout`). Every wait
// of the harness is bounded (waitReady 20 s and 5 s, shows() and dialogShown 10 s), but a page call that never answers
// (page.evaluate, ariaSnapshot, a screenshot or a press) is not: once, with --workers 2, english --base sat 17 minutes
// on two such screens. A screen past its time fails by name (check `timeout`), its context is closed, and the run
// goes on.
export const SCREEN_TIMEOUT_MS = 180000;

// How many times a screen is recorded before a reel's spinner that was in view each time is taken as what it shows.
export const RECORD_TRIES = 5;

// The result of a screen that ran out of time (or, with `error`, threw: an act step that could not be done): no
// recording, one failure naming the step it was on.
function timedOut(state, { locale, width }, s, step, ms, error = null) {
  const detail = error
    ? `${String(error?.message ?? error).split('\n')[0].slice(0, 300)}, while ${step}`
    : `no result after ${Math.round(ms / 1000)} s, while ${step}`;
  return {
    app: state.app,
    name: state.name,
    route: state.route,
    path: state.path,
    locale,
    width,
    url: null,
    ready: { ready: false, ms },
    failures: [{ check: error ? 'error' : 'timeout', element: 'page', detail }],
    notes: s ? [...new Set(s.fake.notes.map((n) => `${n.kind}: ${n.detail.split('\n')[0]}`))] : [],
    text: '',
    dialogs: [],
    aria: '',
    height: 0,
    png: null,
    timedOut: !error,
    error: Boolean(error),
  };
}

// Opens, checks and records one screen, within `timeout` ms. Returns its result (the PNG stays in memory for
// comparisons); a screen past its time gives a result with `timedOut` and no PNG, and one that throws (an act step
// that could not be done) a result with `error` and no PNG, so the run goes on either way.
export async function sweepOne(browser, origin, state, { locale, width, timeout = state.timeout ?? SCREEN_TIMEOUT_MS }) {
  let s = null;
  let step = 'opening the screen and waiting for it to be ready';
  let timer;
  const expired = new Promise((resolve) => {
    timer = setTimeout(() => resolve('expired'), timeout);
  });
  const work = sweepWork(browser, origin, state, { locale, width }, {
    opened: (x) => {
      s = x;
    },
    step: (what) => {
      step = what;
    },
  });
  try {
    const first = await Promise.race([work.then((r) => ({ r }), (error) => ({ error })), expired]);
    if (first !== 'expired' && !first.error) return first.r;
    // The page calls still waiting fail once the context is closed; nothing waits for them.
    work.catch(() => {});
    const result = timedOut(state, { locale, width }, s, step, timeout, first === 'expired' ? null : first.error);
    // A state that threw inside openState (its act) left its context open, as one that ran out of time does.
    if (s) await Promise.race([s.context.close().catch(() => {}), new Promise((r) => setTimeout(r, 10000))]);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

async function sweepWork(browser, origin, state, { locale, width }, watch) {
  const s = await openState(browser, origin, state, { locale, width, opened: watch.opened });
  try {
    watch.step('checking it');
    const failures = await checkScreen(s, state, { locale });
    watch.step('recording it');
    // A reel's spinner that blinked while the recording was made (record.mjs `spinner`) is not what the screen shows:
    // it is recorded again. One in view every time leaves the screen not ready, which the English diff opens once more.
    let rec;
    for (let i = 1; ; i += 1) {
      rec = await record(s.page, s.seen, { masks: state.masks ?? [], settle: () => waitReady(s.page, s.fake, { timeout: 5000, quiet: 200 }) });
      if (!rec.spinner) break;
      if (i >= RECORD_TRIES) {
        if (s.ready.ready) failures.push({ check: 'ready', element: 'page', detail: `a reel's spinner in view in ${i} recordings` });
        s.ready = { ready: false, ms: s.ready.ms };
        break;
      }
      await settle(s.page, s.fake, { timeout: 5000, quiet: 200 });
    }
    watch.step('closing it');
    return {
      app: state.app,
      name: state.name,
      route: state.route,
      path: state.path,
      locale,
      width,
      url: new URL(s.page.url()).pathname,
      ready: s.ready,
      failures,
      notes: [...new Set(s.fake.notes.map((n) => `${n.kind}: ${n.detail.split('\n')[0]}`))],
      text: rec.text,
      dialogs: rec.dialogs,
      aria: rec.aria,
      height: rec.height,
      png: rec.png,
    };
  } finally {
    await s.context.close();
  }
}

// h: { apps, locales, widths, screens, shard, workers, out, twice, known, log, repo, label }.
export async function run(h) {
  const out = join(h.out, h.label ?? name);
  const results = [];
  const browser = await launch();
  try {
    for (const app of h.apps) {
      const states = await loadStates(app, { screens: h.screens });
      const jobs = [];
      for (const state of states) for (const locale of h.locales) for (const width of h.widths ?? WIDTHS) jobs.push({ state, locale, width });
      const mine = shard(jobs, h.shard);
      if (!mine.length) continue;
      const served = await serveApp(app, { repo: h.repo, log: h.verbose ? h.log : null });
      h.log(`${app}: ${mine.length} screens (${served.cached ? 'build from cache' : 'new build'} ${served.hash})`);
      try {
        const done = await pool(mine, h.workers ?? 2, async ({ state, locale, width }) => {
          const r = await sweepOne(browser, served.origin, state, { locale, width });
          if (h.twice && !r.timedOut && !r.error) {
            const again = await sweepOne(browser, served.origin, state, { locale, width });
            const lost = again.timedOut || again.error;
            if (lost) r.failures.push(...again.failures);
            const cmp = lost ? { same: true } : comparePng(r.png, again.png);
            if (!cmp.same) r.failures.push({ check: 'same-twice', element: 'screenshot', detail: cmp.detail });
            if (!lost && again.text !== r.text) r.failures.push({ check: 'same-twice', element: 'text', detail: 'the visible text changed between two runs' });
          }
          const dir = join(out, app, locale, String(width));
          mkdirSync(dir, { recursive: true });
          if (r.png) writeFileSync(join(dir, `${state.name}.png`), r.png);
          const { png, ...json } = r;
          writeFileSync(join(dir, `${state.name}.json`), `${JSON.stringify(json, null, 2)}\n`);
          for (const f of r.failures) f.known = isKnown(h.known ?? [], app, f);
          const bad = r.failures.filter((f) => !f.known);
          h.log(`  ${bad.length ? 'FAIL' : 'ok  '} ${app} ${state.name} ${locale} ${width}${bad.length ? `: ${bad.map((f) => `${f.check} ${f.element} (${f.detail})`).join('; ')}` : ''}`);
          return r;
        });
        results.push(...done);
      } finally {
        await served.close();
      }
    }
  } finally {
    await browser.close();
  }
  writeReport(join(out, 'report.html'), results, { title: `Sweep ${h.apps.join(', ')} ${h.locales.join(', ')}` });
  const failures = results.flatMap((r) => r.failures.filter((f) => !f.known).map((f) => ({ ...f, app: r.app, screen: r.name, locale: r.locale, width: r.width })));
  const known = results.flatMap((r) => r.failures.filter((f) => f.known).map((f) => ({ ...f, app: r.app, screen: r.name, locale: r.locale, width: r.width })));
  return { ok: failures.length === 0, failures, known, results, out };
}
