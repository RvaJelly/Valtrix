/// <reference types="node" />
// The week above a trainer's days (src/lib/trainer-week.ts, PLAN M5g) in English, region ZA.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyFormats } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { rangeWords } from '@/lib/trainer-week';

process.env.TZ = 'Africa/Johannesburg';
applyFormats({ ...KEPT });

test('the week shown: one month, two months', () => {
  assert.equal(rangeWords('2026-10-12', '2026-10-18'), '12–18\u00a0Oct');
  assert.equal(rangeWords('2026-11-01', '2026-11-07'), '1–7\u00a0Nov');
  assert.equal(rangeWords('2026-10-28', '2026-11-03'), '28\u00a0Oct – 3\u00a0Nov');
});
