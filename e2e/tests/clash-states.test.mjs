// The coach booking form asks about a repeat's clashes 400 ms after it is filled in (apps/coach/src/components/
// session-form.tsx), about as long as a screen must be quiet to be ready, and the app gives up on a request after 15
// seconds (lib/supabase.ts). When the question went out just as the screen was taken as ready, the harness's jump of the
// page's clock to the recording moment (20 s after the start) ran those 15 seconds out, and the form was recorded with
// "Couldn't check for clashes" (calendar-book-repeat-from, Train 4's wave 4.1). Each state with a repeat now waits for the
// answer; here on a page that asks later than the harness waits, and is answered slowly, as on a loaded machine.
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { CLOCK, FAKE_KEY, FAKE_ORIGIN, loadFixtures } from '../fake/server.mjs';
import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { loadStates, pauseClock, RECORD_AFTER_MS } from '../lib/harness.mjs';
import { serveDir } from '../lib/serve.mjs';
import { sweepOne } from '../suites/sweep.mjs';

const FORM = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0">
<div id="root"><p id="clash" data-testid="session-form-clash-checking">Checking for clashes</p>
<button data-testid="session-form-until">Until</button><button data-testid="until-pick">Pick a day</button></div>
<script>
const say = (testid, text) => { const p = document.getElementById('clash'); p.dataset.testid = testid; p.textContent = text; };
setTimeout(async () => {
  const limit = new AbortController();
  setTimeout(() => limit.abort(), 15000);
  try {
    const login = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))));
    const r = await fetch('${FAKE_ORIGIN}/rest/v1/rpc/series_clashes', {
      method: 'POST',
      signal: limit.signal,
      headers: { apikey: '${FAKE_KEY}', authorization: 'Bearer ' + login.access_token, 'content-type': 'application/json' },
      body: JSON.stringify({ p_starts_at: '2026-11-17T06:00:00.000Z', p_duration: 60, p_until: null, p_series: null }),
    });
    if (!r.ok) throw new Error(String(r.status));
    say('session-form-no-clashes', 'No clashes');
  } catch {
    say('session-form-clash-retry', 'Could not check for clashes');
  }
}, 1500);
</script></body></html>`;

const dir = realpathSync(mkdtempSync(join(tmpdir(), 'e2e-clash-')));
let browser;
let served;
before(async () => {
  writeFileSync(join(dir, 'index.html'), FORM);
  served = await serveDir(dir);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await served?.close();
  rmSync(dir, { recursive: true, force: true });
});

const NAMES = ['calendar-book-repeat', 'calendar-book-until', 'calendar-book-until-day', 'calendar-book-repeat-zone', 'calendar-book-repeat-from'];
const slowly = (state) => ({ ...state, hooks: { ...state.hooks, delay: (_m, path) => (path.endsWith('/series_clashes') ? 1000 : 0) } });
const words = (text) => text.split('\n')[0];

test('every booking state with a repeat has the clash check’s answer before the clock jumps', async () => {
  const states = await loadStates('coach', { screens: NAMES.join(',') });
  assert.equal(states.length, NAMES.length);
  for (const state of states) {
    // What the state's own steps leave on the screen, before any other wait of the harness.
    let left = null;
    const act = async (page, s) => {
      await state.act?.(page, s);
      left = words(await page.evaluate(() => document.body.innerText));
    };
    const r = await sweepOne(browser, served.origin, slowly({ ...state, act }), { locale: 'en', width: 360 });
    assert.ok(!r.error && !r.timedOut, JSON.stringify(r.failures));
    assert.equal(left, 'No clashes', state.name);
    assert.equal(words(r.text), 'No clashes', state.name);
  }
});

test('the jump to the recording moment runs out the time of a question still open: what the states avoid', async () => {
  const [state] = await loadStates('coach', { screens: NAMES[0] });
  const s = await openScreen(browser, {
    ...slowly(state),
    origin: served.origin,
    fixtures: [...(await loadFixtures(['base'])), ...(await loadFixtures(state.fixtures))],
    width: 360,
  });
  try {
    const asked = s.page.waitForRequest(/series_clashes/);
    await s.page.goto(`${served.origin}/`);
    await asked;
    await pauseClock(s, new Date(CLOCK).getTime() + RECORD_AFTER_MS);
    await waitReady(s.page, s.fake, { timeout: 5000, quiet: 200 });
    assert.equal(words(await s.page.evaluate(() => document.body.innerText)), 'Could not check for clashes');
  } finally {
    await s.context.close();
  }
});
