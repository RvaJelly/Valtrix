// Opens one screen of an exported app with the fake and prints what happened: the fake's requests and notes, the
// console, the page's text. For working on fixtures and screen states.
//
//   node e2e/lib/peek.mjs --app coach --path /settings [--as <user>] [--fixtures base,coach-settings]
//     [--width 360] [--shot <file.png>] [--dist <export folder>]
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { loadFixtures } from '../fake/server.mjs';
import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { CACHE } from '../lib/paths.mjs';
import { serveDir } from '../lib/serve.mjs';

const { values } = parseArgs({
  options: {
    app: { type: 'string', default: 'coach' },
    path: { type: 'string', default: '/' },
    as: { type: 'string' },
    fixtures: { type: 'string', default: 'base' },
    width: { type: 'string', default: '360' },
    shot: { type: 'string' },
    dist: { type: 'string' },
    requests: { type: 'boolean', default: true },
  },
});

const dist = values.dist ?? join(CACHE, 'export', values.app, 'dist');
const served = await serveDir(dist);
const browser = await launch();
const fixtures = await loadFixtures(values.fixtures.split(',').filter(Boolean));
const s = await openScreen(browser, { origin: served.origin, fixtures, as: values.as, width: Number(values.width) });
await s.page.goto(served.origin + values.path);
const ready = await waitReady(s.page, s.fake);
console.log('ready', JSON.stringify(ready), 'url', s.page.url());
if (values.requests) for (const r of s.fake.requests) console.log('  req', r.status, r.method, decodeURIComponent(r.path).slice(0, 220));
for (const n of s.fake.notes) console.log('  note', n.kind, n.detail.slice(0, 300));
for (const c of s.seen.console) console.log('  console', c.slice(0, 400));
for (const e of s.seen.errors) console.log('  pageerror', e.slice(0, 400));
for (const o of s.seen.outside) console.log('  outside', o);
for (const d of s.seen.dialogs) console.log('  dialog', JSON.stringify(d));
console.log('--- text');
console.log((await s.page.evaluate(() => document.body.innerText)).slice(0, 3000));
if (values.shot) await s.page.screenshot({ path: values.shot, fullPage: true });
await browser.close();
await served.close();
