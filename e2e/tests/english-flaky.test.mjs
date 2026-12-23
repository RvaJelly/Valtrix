// The English diff's second recording (english.mjs matchesOnce): a screen whose pixels differ once passes when a
// recording of each build compares alike, and fails when none does.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PNG } from 'pngjs';

import { compareEnglish, matchesOnce } from '../lib/english.mjs';

// A 4 x 4 screenshot of one grey.
function png(grey) {
  const p = new PNG({ width: 4, height: 4 });
  p.data.fill(grey);
  for (let i = 3; i < p.data.length; i += 4) p.data[i] = 255;
  return PNG.sync.write(p);
}
const shot = (grey, more = {}) => ({ app: 'coach', name: 'money-sell', text: 'Sell Lerato a pack', dialogs: [], aria: '- dialog', png: png(grey), ...more });

test('a pixel difference that a second recording does not repeat is the machine’s', () => {
  const [a, b] = [shot(40), shot(200)];
  assert.deepEqual(compareEnglish(a, b, []).map((f) => f.check), ['english-pixels']);
  assert.ok(matchesOnce([a, shot(200)], [b, shot(200)], []));
  assert.ok(matchesOnce([a, shot(40)], [b, shot(40)], []));
});

test('a difference both recordings repeat fails, and a recording that ran out of time or threw counts for nothing', () => {
  assert.ok(!matchesOnce([shot(40), shot(40)], [shot(200), shot(200)], []));
  assert.ok(!matchesOnce([shot(40), shot(200, { timedOut: true })], [shot(200), shot(200)], []));
  assert.ok(!matchesOnce([shot(40), shot(200, { error: true })], [shot(200), shot(200)], []));
  // Words that changed are never the machine's: text differences fail whatever the pixels do.
  assert.ok(!matchesOnce([shot(40)], [shot(40, { text: 'Sell a pack' })], []));
});
