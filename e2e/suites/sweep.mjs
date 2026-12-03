// Every listed screen x locales x widths (DESIGN 12.1): 360 (Android), 390 (iPhone), 1280 (computer). Each screen is
// opened by URL with its fixtures, checked (ready, layout, console, requests, fonts, and bidi in ar-XB) and recorded:
// screenshot, visible text, dialogs and accessibility tree in out/<name>/<app>/<locale>/<width>/<state>.*, with
// out/<name>/report.html over all of them. With `twice`, every screen is opened a second time in a fresh context
// and the two screenshots must match.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { launch, waitReady } from '../lib/browser.mjs';
import { checkScreen, isKnown, loadStates, openState, pool, serveApp, shard } from '../lib/harness.mjs';
import { comparePng, record } from '../lib/record.mjs';
import { writeReport } from '../lib/report.mjs';

export const name = 'sweep';
export const WIDTHS = [360, 390, 1280];

// Opens, checks and records one screen. Returns its result (the PNG stays in memory for comparisons).
export async function sweepOne(browser, origin, state, { locale, width }) {
  const s = await openState(browser, origin, state, { locale, width });
  try {
    const failures = await checkScreen(s, state, { locale });
    const rec = await record(s.page, s.seen, { masks: state.masks ?? [], settle: () => waitReady(s.page, s.fake, { timeout: 5000, quiet: 200 }) });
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
          if (h.twice) {
            const again = await sweepOne(browser, served.origin, state, { locale, width });
            const cmp = comparePng(r.png, again.png);
            if (!cmp.same) r.failures.push({ check: 'same-twice', element: 'screenshot', detail: cmp.detail });
            if (again.text !== r.text) r.failures.push({ check: 'same-twice', element: 'text', detail: 'the visible text changed between two runs' });
          }
          const dir = join(out, app, locale, String(width));
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, `${state.name}.png`), r.png);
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
