// lib/browser.mjs waitReady: a loading placeholder holds the wait by its test id whatever language its label is in,
// and a reel's spinner holds it only while it is in view.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { waitReady } from '../lib/browser.mjs';
import { pages } from './helpers.mjs';

// Each page notes when its placeholder or spinner is taken away, after a moment.
const later = (selector) =>
  `<script>setTimeout(() => { document.querySelector('${selector}').remove(); window.removedAt = Date.now(); }, 1500);</script>`;

let site;
before(async () => {
  site = await pages({
    'blank.html': '<p>Ready</p>',
    // SkeletonRows in ar-XB or a real language: data-testid="loading", a label that is not "Loading".
    'placeholder.html': `<p>Ready</p><div data-testid="loading" aria-label="جارٍ التحميل" style="height:40px"></div>${later('[data-testid="loading"]')}`,
    'spinner.html': `<div data-testid="reel-view" style="height:200px"><div role="progressbar" style="height:36px"></div></div>${later('[role="progressbar"]')}`,
    // A reel further down a feed, below the viewport, whose video never gets ready.
    'spinner-below.html': '<div style="height:3000px"></div><div data-testid="reel-view" style="height:200px"><div role="progressbar" style="height:36px"></div></div>',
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
