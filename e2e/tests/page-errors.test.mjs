// lib/browser.mjs records every page error with something to read: its stack when it has one, else its name and
// message. A thrown string or object, or an error whose stack was cleared, reaches Playwright with an empty stack,
// and was recorded as an empty line, so a screen failed on "pageerror: " with nothing to say why.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pages } from './helpers.mjs';

test('a page error without a stack is named by its name and message', async () => {
  const p = await pages({
    'errors.html': [
      "<script>throw 'a plain string';</script>",
      "<script>const e = new TypeError('stackless'); e.stack = ''; throw e;</script>",
      "<script>Promise.reject(new RangeError('in a promise'));</script>",
    ].join(''),
  });
  try {
    const s = await p.open('errors.html');
    await s.page.waitForTimeout(200);
    const errors = s.seen.errors;
    await s.context.close();
    assert.equal(errors.length, 3, JSON.stringify(errors));
    for (const e of errors) assert.ok(e.trim(), `an empty page error in ${JSON.stringify(errors)}`);
    assert.ok(errors.includes('a plain string'), JSON.stringify(errors));
    assert.ok(errors.includes('TypeError: stackless'), JSON.stringify(errors));
    // An error with a stack keeps it: where it was thrown.
    assert.ok(errors.some((e) => /^RangeError: in a promise\n\s+at /.test(e)), JSON.stringify(errors));
  } finally {
    await p.close();
  }
});
