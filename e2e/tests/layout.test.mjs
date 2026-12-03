// checks/layout.mjs finds what it is there to find: planted sideways scrolling, an element off the screen, cut-off
// text, a console error and an outside request, and nothing on a clean page.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { layoutCheck } from '../checks/layout.mjs';
import { checkScreen, openState, RECORD_AFTER_MS } from '../lib/harness.mjs';
import { pages } from './helpers.mjs';

let site;
before(async () => {
  site = await pages({
    'clean.html': '<div style="padding:16px">Morning! See you at 10 at the park?</div>',
    'sideways.html': '<div style="width:600px;height:20px;background:red">Wide</div>',
    'list-sideways.html':
      '<div style="height:300px;overflow-x:hidden;overflow-y:auto"><div style="width:700px;height:900px">A list wider than its window</div></div>',
    'outside-screen.html': '<div style="position:absolute;left:330px;width:120px">Sticking out</div>',
    'carousel.html':
      '<div style="overflow-x:auto;display:flex;width:360px"><div style="flex:0 0 300px">One</div><div style="flex:0 0 300px">Two</div></div>',
    'clipped.html':
      '<div data-testid="name" style="width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Thandi Mokoena Fitness</div>',
    'clamped.html':
      '<div style="width:80px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1">Three moves for stronger knees</div>',
    'console.html': '<script>console.error("planted error")</script><p>Hello</p>',
    'request.html': '<img src="https://images.example.com/planted.png" alt="">',
  });
});
after(() => site.close());

async function check(name) {
  const s = await site.open(name);
  try {
    return await layoutCheck(s.page, s.seen);
  } finally {
    await s.context.close();
  }
}

test('a clean page passes', async () => {
  assert.deepEqual(await check('clean.html'), []);
});

test('sideways scrolling of the page fails', async () => {
  const f = await check('sideways.html');
  assert.ok(f.some((x) => x.check === 'sideways' && x.element === 'html'), JSON.stringify(f));
});

test('a list that scrolls down but is wider than its window fails', async () => {
  const f = await check('list-sideways.html');
  assert.ok(f.some((x) => x.check === 'sideways' && x.element !== 'html'), JSON.stringify(f));
});

test('an element outside the screen fails, one in a sideways carousel does not', async () => {
  const f = await check('outside-screen.html');
  assert.ok(f.some((x) => x.check === 'outside' && /Sticking out/.test(x.element)), JSON.stringify(f));
  assert.deepEqual((await check('carousel.html')).filter((x) => x.check === 'outside'), []);
});

test('cut-off text fails, named by its test id', async () => {
  const f = await check('clipped.html');
  assert.ok(f.some((x) => x.check === 'clipped' && x.element === '[data-testid="name"]'), JSON.stringify(f));
  const g = await check('clamped.html');
  assert.ok(g.some((x) => x.check === 'clipped'), JSON.stringify(g));
});

test('a console error fails', async () => {
  const f = await check('console.html');
  assert.ok(f.some((x) => x.check === 'console' && /planted error/.test(x.detail)), JSON.stringify(f));
});

test('a request to anywhere else fails, and is stopped', async () => {
  const f = await check('request.html');
  assert.ok(f.some((x) => x.check === 'request' && x.element === 'https://images.example.com'), JSON.stringify(f));
});

test('a console line the state expects does not fail', async () => {
  const s = await site.open('console.html');
  try {
    assert.deepEqual(await layoutCheck(s.page, s.seen, { expectConsole: [/planted error/] }), []);
  } finally {
    await s.context.close();
  }
});

test('a screen still not recorded when the recording moment has passed fails the determinism check', async () => {
  const states = [
    { name: 'on-time', path: '/clean.html' },
    // A long act: the page's clock runs past the moment every screen is recorded at.
    { name: 'late', path: '/clean.html', act: (page) => page.clock.fastForward(RECORD_AFTER_MS + 5000) },
  ];
  const found = {};
  for (const state of states) {
    const s = await openState(site.browser, site.origin, state);
    try {
      found[state.name] = (await checkScreen(s, state)).map((f) => f.check);
    } finally {
      await s.context.close();
    }
  }
  assert.deepEqual(found, { 'on-time': [], late: ['determinism'] });
});
