// lib/browser.mjs waitReady: a loading placeholder holds the wait by its test id whatever language its label is in,
// and a reel's spinner holds it only while it is in view. The settle before a recording (browser.mjs settle) waits
// longer while a reel's spinner is in view; the clock's pause (harness.mjs pauseClock) survives the race with the
// page's clock; and a screen that never finishes fails by name within its time limit (suites/sweep.mjs).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { reelSpinnerInView, settle, waitReady } from '../lib/browser.mjs';
import { pauseClock, RECORD_AFTER_MS } from '../lib/harness.mjs';
import { RECORD_TRIES, sweepOne } from '../suites/sweep.mjs';
import { pages } from './helpers.mjs';

// Each page notes when its placeholder or spinner is taken away, after a moment.
const later = (selector, ms = 1500) =>
  `<script>setTimeout(() => { document.querySelector('${selector}').remove(); window.removedAt = Date.now(); }, ${ms});</script>`;

let site;
before(async () => {
  site = await pages({
    'blank.html': '<p>Ready</p>',
    // SkeletonRows in ar-XB or a real language: data-testid="loading", a label that is not "Loading".
    'placeholder.html': `<p>Ready</p><div data-testid="loading" aria-label="جارٍ التحميل" style="height:40px"></div>${later('[data-testid="loading"]')}`,
    'spinner.html': `<div data-testid="reel-view" style="height:200px"><div role="progressbar" style="height:36px"></div></div>${later('[role="progressbar"]')}`,
    // A reel further down a feed, below the viewport, whose video never gets ready.
    'spinner-below.html': '<div style="height:3000px"></div><div data-testid="reel-view" style="height:200px"><div role="progressbar" style="height:36px"></div></div>',
    // A reel whose video takes longer than one settle wait to get ready, and one whose video never does.
    'spinner-slow.html': `<div data-testid="reel-view" style="height:200px"><div role="progressbar" style="height:36px"></div></div>${later('[role="progressbar"]', 2500)}`,
    'reel.html': '<p>Reel</p><div data-testid="reel-view" style="height:200px"></div>',
    'spinner-stuck.html': '<div data-testid="reel-view" style="height:200px"><div role="progressbar" style="height:36px"></div></div>',
  });
});
after(() => site.close());

async function ready(name) {
  const s = await site.open('blank.html');
  try {
    await s.page.goto(`${site.origin}/${name}`);
    const res = await waitReady(s.page, s.fake, { timeout: 5000, quiet: 200 });
    const removed = await s.page.evaluate(() => typeof window.removedAt === 'number');
    return { ...res, removed };
  } finally {
    await s.context.close();
  }
}

test('a placeholder with data-testid="loading" and a label that is not English holds the wait until it is gone', async () => {
  const res = await ready('placeholder.html');
  assert.equal(res.ready, true);
  assert.equal(res.removed, true);
});

test("a reel's spinner in view holds the wait; one below the viewport does not", async () => {
  const shown = await ready('spinner.html');
  assert.equal(shown.ready, true);
  assert.equal(shown.removed, true);
  // Its spinner never goes, so the wait would end not ready had it counted.
  const below = await ready('spinner-below.html');
  assert.equal(below.ready, true);
});

test("the settle before a recording tries again while a reel's spinner is in view, and is bounded", async () => {
  const slow = await site.open('blank.html');
  try {
    await slow.page.goto(`${site.origin}/spinner-slow.html`);
    assert.equal(await reelSpinnerInView(slow.page), true);
    // One wait of 1 s would end with the spinner still there; the tries again outlast it.
    const once = await waitReady(slow.page, slow.fake, { timeout: 1000, quiet: 200 });
    assert.equal(once.ready, false);
    const res = await settle(slow.page, slow.fake, { timeout: 1000, quiet: 200, retries: 5 });
    assert.equal(res.ready, true);
    assert.equal(await reelSpinnerInView(slow.page), false);
  } finally {
    await slow.context.close();
  }
  const stuck = await site.open('blank.html');
  try {
    await stuck.page.goto(`${site.origin}/spinner-stuck.html`);
    const start = Date.now();
    const res = await settle(stuck.page, stuck.fake, { timeout: 500, quiet: 200, retries: 2 });
    assert.equal(res.ready, false);
    assert.ok(Date.now() - start < 5000);
    assert.ok(res.ms >= 1500);
  } finally {
    await stuck.context.close();
  }
});

test("the clock's pause: at the recording moment, ahead of a late page's time, and again when the page's time passed it", async () => {
  const at = 1_000_000;
  const fakePage = (times, refusals = 0) => {
    const paused = [];
    let left = refusals;
    return {
      paused,
      page: {
        evaluate: async () => times.shift(),
        clock: {
          pauseAt: async (d) => {
            if (left > 0) {
              left -= 1;
              throw new Error('clock.pauseAt: Error: Cannot fast-forward to the past');
            }
            paused.push(d.getTime());
          },
        },
      },
    };
  };
  // On time: paused at the moment, not late.
  let p = fakePage([at - 3000]);
  let s = { page: p.page };
  assert.equal(await pauseClock(s, at), at);
  assert.deepEqual(p.paused, [at]);
  assert.equal(s.late, undefined);
  // The page's time passed the moment before the pause landed: read again, late, paused ahead of it.
  p = fakePage([at - 10, at + 40], 1);
  s = { page: p.page };
  const moment = await pauseClock(s, at);
  assert.ok(moment > at + 40);
  assert.deepEqual(s.late, { ms: RECORD_AFTER_MS + 40 });
  // Any other error, or a race lost every time, still throws.
  p = fakePage([at + 1, at + 2, at + 3], 3);
  await assert.rejects(pauseClock({ page: p.page }, at, { tries: 3 }), /fast-forward to the past/);
});

test('a reel’s spinner that blinks while the screen is recorded is not in the recording', async () => {
  // A reel whose video loops: its spinner comes back for a moment while the accessibility tree is taken, `times` times.
  const blinking = async (times) => {
    let blinks = 0;
    const act = async (page) => {
      const locator = page.locator.bind(page);
      page.locator = (selector, ...rest) => {
        const loc = locator(selector, ...rest);
        if (selector !== 'body') return loc;
        const snapshot = loc.ariaSnapshot.bind(loc);
        loc.ariaSnapshot = async () => {
          if (blinks >= times) return snapshot();
          blinks += 1;
          await page.evaluate(() => {
            const e = document.createElement('div');
            e.setAttribute('role', 'progressbar');
            e.style.height = '36px';
            document.querySelector('[data-testid="reel-view"]').append(e);
          });
          const tree = await snapshot();
          await page.evaluate(() => document.querySelector('[role="progressbar"]').remove());
          return tree;
        };
        return loc;
      };
    };
    const state = { app: 'coach', name: 'reel', route: 'x.tsx', path: '/reel.html', fixtures: [], act };
    return { ...(await sweepOne(site.browser, site.origin, state, { locale: 'en', width: 360, timeout: 60000 })), blinks };
  };
  const twice = await blinking(2);
  assert.equal(twice.blinks, 2);
  assert.equal(twice.ready.ready, true);
  assert.doesNotMatch(twice.aria, /progressbar/);
  assert.deepEqual(twice.failures, []);
  // In view every time: the screen is not ready.
  const always = await blinking(Infinity);
  assert.equal(always.blinks, RECORD_TRIES);
  assert.equal(always.ready.ready, false);
  assert.deepEqual(always.failures.map((f) => f.check), ['ready']);
});

test('a screen that never finishes, or throws, fails by name, and the next one is swept as usual', async () => {
  const state = { app: 'coach', name: 'hangs', route: 'x.tsx', path: '/blank.html', fixtures: [] };
  const start = Date.now();
  const hung = await sweepOne(site.browser, site.origin, { ...state, act: () => new Promise(() => {}) }, { locale: 'en', width: 360, timeout: 4000 });
  assert.ok(Date.now() - start < 20000);
  assert.equal(hung.timedOut, true);
  assert.equal(hung.png, null);
  assert.deepEqual(hung.failures.map((f) => f.check), ['timeout']);
  assert.match(hung.failures[0].detail, /^no result after 4 s, while opening the screen/);
  // An act that throws (a button that never got enabled) fails by name too, and closes its page.
  const thrown = await sweepOne(
    site.browser,
    site.origin,
    { ...state, name: 'throws', act: async () => { throw new Error('locator.click: Timeout 30000ms exceeded.\nCall log: …'); } },
    { locale: 'en', width: 360, timeout: 60000 },
  );
  assert.equal(thrown.error, true);
  assert.equal(thrown.timedOut, false);
  assert.equal(thrown.png, null);
  assert.deepEqual(thrown.failures, [
    { check: 'error', element: 'page', detail: 'locator.click: Timeout 30000ms exceeded., while opening the screen and waiting for it to be ready' },
  ]);
  const fine = await sweepOne(site.browser, site.origin, { ...state, name: 'fine' }, { locale: 'en', width: 360, timeout: 60000 });
  assert.equal(fine.timedOut, undefined);
  assert.ok(fine.png?.length);
  assert.match(fine.text, /Ready/);
});
