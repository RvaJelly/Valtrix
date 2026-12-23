// lib/browser.mjs: an open sheet holds the ready wait while it moves (and no longer than SHEET_MS once the rest is
// ready), and snapTransforms takes off only the identity transforms that move nothing.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { snapTransforms, waitReady } from '../lib/browser.mjs';
import { pages } from './helpers.mjs';

// A sheet that slides up by 4 px every 50 ms, for `ms` (or for ever), then notes when it stopped.
const sliding = (ms) => `<div role="dialog" aria-modal="true" style="position:fixed;inset:0">
  <div id="sheet" style="position:absolute;left:0;right:0;bottom:0;height:300px;transform:translateY(300px)">Sell a pack</div>
</div>
<script>
  let y = 300;
  const start = Date.now();
  const step = setInterval(() => {
    y = y > 0 ? y - 4 : 300;
    document.getElementById('sheet').style.transform = 'translateY(' + y + 'px)';
    if (${ms} >= 0 && Date.now() - start >= ${ms}) {
      clearInterval(step);
      window.stoppedAt = Date.now();
    }
  }, 50);
</script>`;

let site;
before(async () => {
  site = await pages({
    'slide.html': sliding(1500),
    'forever.html': sliding(-1),
    'transforms.html': `<div id="still" style="position:absolute;top:67.53px;transform:translateY(0px)">10</div>
      <div id="knob" style="transform:translateX(20px)">knob</div>
      <div id="holder" style="transform:translateY(0px)"><div style="position:fixed;top:0">toast</div></div>`,
  });
});
after(() => site.close());

async function opened(name, fn) {
  const s = await site.open(name);
  try {
    return await fn(s);
  } finally {
    await s.context.close();
  }
}

test('a sheet that is still sliding holds the wait until it stops', async () => {
  const res = await opened('slide.html', async (s) => {
    const r = await waitReady(s.page, s.fake, { timeout: 8000, quiet: 200 });
    return { ...r, stopped: await s.page.evaluate(() => typeof window.stoppedAt === 'number') };
  });
  assert.equal(res.ready, true);
  assert.equal(res.stopped, true);
});

test('a sheet that never stops holds the wait no longer than sheetMs', async () => {
  const res = await opened('forever.html', (s) => waitReady(s.page, s.fake, { timeout: 8000, quiet: 200, sheetMs: 1000 }));
  assert.equal(res.ready, true);
  assert.ok(res.ms >= 1000 && res.ms < 8000, `${res.ms} ms`);
});

test('snapTransforms takes off identity transforms, and keeps one that moves something or holds a fixed element', async () => {
  const res = await opened('transforms.html', async (s) => {
    const box = () => s.page.evaluate(() => JSON.stringify(document.getElementById('still').getBoundingClientRect()));
    const was = await box();
    const n = await snapTransforms(s.page);
    const style = (id) => s.page.evaluate((x) => getComputedStyle(document.getElementById(x)).transform, id);
    return { n, was, now: await box(), still: await style('still'), knob: await style('knob'), holder: await style('holder') };
  });
  assert.equal(res.n, 1);
  assert.equal(res.still, 'none');
  assert.equal(res.now, res.was);
  assert.equal(res.knob, 'matrix(1, 0, 0, 1, 20, 0)');
  assert.equal(res.holder, 'matrix(1, 0, 0, 1, 0, 0)');
});
