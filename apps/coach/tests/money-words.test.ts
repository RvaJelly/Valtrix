/// <reference types="node" />
// The money texts of Voltrix Coach (PLAN C5) in English, region ZA: the lines the money pages put together from codes
// and counts read as the code before Release C wrote them, apart from what docs/worldwide/english-changes/c5.json
// (the owed line for money only in another currency, “Marked 1 item paid”) and fz-b.json (how something was paid) list.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { applyFormats, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

// lib/paid.ts reads the database through lib/rpc.ts and lib/supabase.ts, which needs an address to load (never
// reached here): its codes and lines are tested as the pages call them.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { itemCount, owedLine, owedWords, payCode, personOf, yearOf } = await import('@/lib/paid');

type Way = 'cash' | 'eft' | 'card' | 'other';
const WORDS: Record<Way, string> = { cash: 'Cash', eft: 'Bank transfer', card: 'Card', other: 'Other' };
const PAID: Record<Way, string> = {
  cash: 'Paid in cash',
  eft: 'Paid by bank transfer',
  card: 'Paid by card',
  other: 'Paid another way',
};

process.env.TZ = 'Africa/Johannesburg';
applyFormats({ ...KEPT });
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-16T07:00:00.000Z') });

// The text without the marks that isolate a name or a code (U+2066 to U+2069).
const bare = (s: string) => s.replace(/[\u2066-\u2069]/g, '');
// Equal, reading a no-break space as a space (CLDR's dates keep a day with its month: "3\u00a0Nov") and without the
// isolating marks.
const eq = (actual: string, expected: string) =>
  assert.equal(bare(actual).replace(/\u00a0/g, ' '), expected.replace(/\u00a0/g, ' '));

test('pay ways: words read when used, codes for messages', () => {
  for (const m of ['cash', 'eft', 'card', 'other'] as const) {
    eq(t(`coach.money.method.${m}`), WORDS[m]);
    eq(t('coach.money.pay.toastPaid', { method: payCode(m) }), PAID[m]);
  }
  eq(
    t('coach.money.pay.paidLine', { method: payCode('eft'), day: new Date(2026, 10, 2) }),
    'Paid by bank transfer on 2 November',
  );
  eq(t('coach.money.pay.paidLine', { method: payCode(null), day: new Date(2026, 10, 2) }), 'Paid on 2 November');
  eq(t('coach.money.client.paidLine', { method: payCode('other'), day: new Date(2026, 9, 30) }), 'Other 30 October');
});

test('owed lines', () => {
  eq(owedLine(4, '2026-09-25'), '4 items · since 25 Sep');
  // A count never breaks from its word, nor a day from its month.
  assert.ok(owedLine(4, '2026-09-25').includes('4\u00a0items · since 25\u00a0Sep'));
  eq(owedLine(1, '2026-11-03', true), '1\u00a0item · since 3 Nov and more in another currency');
  eq(owedLine(2, '2026-11-03', false, true), 'Archived · 2\u00a0items · since 3 Nov');
  // All of it in another currency: no "0 items".
  eq(owedLine(0, null, true), 'Owed in another currency');
  assert.equal(t('coach.money.owed.items', { count: 1 }), '1\u00a0item');
  eq(
    t('coach.money.owed.since', { what: '4 items', dated: 'yes', since: new Date(2026, 8, 25), other: 'no' }),
    '4 items · since 25 Sep',
  );
});

test('owedWords(itemCount()) says what owedLine() says', () => {
  for (const n of [0, 1, 2, 4, 21, 1000]) {
    for (const since of [null, '2026-09-25', '2025-12-30']) {
      for (const other of [false, true]) {
        assert.equal(owedWords(itemCount(n), since, other), owedLine(n, since, other), `${n} ${since} ${other}`);
      }
    }
  }
  // Nothing counted in the trainer's currency, all of it in another one.
  assert.equal(owedWords(itemCount(0), null, true), owedLine(0, null, true));
  eq(owedWords(itemCount(0), null, true), 'Owed in another currency');
  // A text itemCount() didn't give goes into the line as it is.
  eq(owedWords('4 items', '2026-09-25'), '4 items · since 25 Sep');
});

test('a client money page', () => {
  const since = new Date(2026, 10, 3);
  const what = (sessions: number, packs: number) => t('coach.money.client.owedWhat', { sessions, packs, since });
  eq(what(2, 1), '2 sessions and a pack · since 3 Nov');
  eq(what(1, 0), '1 session · since 3 Nov');
  eq(what(0, 1), '1 pack · since 3 Nov');
  eq(what(0, 3), '3 packs · since 3 Nov');
  eq(what(3, 2), '3 sessions and 2 packs · since 3 Nov');
  const line = (args: Partial<Parameters<typeof t<'coach.money.client.packLine'>>[1]>) =>
    t('coach.money.client.packLine', {
      state: 'open',
      remaining: 4,
      booked: 1,
      ends: 'no',
      end: new Date(0),
      paid: 'unpaid',
      paidOn: new Date(0),
      ...args,
    } as never);
  eq(line({}), '4 left · 1 booked · no end date · not paid');
  eq(
    line({ remaining: 10, booked: 0, ends: 'yes', end: new Date(2027, 0, 31), paid: 'card', paidOn: new Date(2026, 10, 1) }),
    '10 left · 0 booked · ends 31 January · paid by card 1 November',
  );
  eq(line({ state: 'ended', remaining: 5, paid: 'cash', paidOn: new Date(2026, 4, 4) }), '5 not used · paid in cash 4 May');
  eq(line({ state: 'ended', remaining: 0 }), 'All used · not paid');
  eq(
    bare(t('coach.money.client.footer', { person: personOf('Lerato'), first: 'Lerato' })),
    'Voltrix doesn’t take payments. This is your own record of what Lerato has paid.',
  );
  eq(personOf(''), 'unknown');
  eq(
    t('coach.money.client.footer', { person: personOf(''), first: '' }),
    'Voltrix doesn’t take payments. This is your own record of what the client has paid.',
  );
});

test('things owed and marking them paid', () => {
  const start = new Date(2026, 10, 3, 6);
  const item = { kind: 'session', count: 0, sold: start, start, year: yearOf(start), status: 'done' } as const;
  eq(t('coach.money.item.label', item), 'Tue 3 Nov · Done');
  eq(t('coach.money.item.label', { ...item, status: 'noShow' }), 'Tue 3 Nov · No-show');
  eq(
    t('coach.money.item.label', { ...item, kind: 'pack', count: 5, sold: new Date(2026, 10, 10) }),
    'Pack of 5 · sold 10 Nov',
  );
  eq(bare(t('coach.money.item.spoken', { ...item, amount: 'R350' })), 'Tue 3 Nov · Done, R350');
  const last = new Date(2025, 11, 30);
  eq(yearOf(last), 'otherYear');
  eq(t('coach.money.item.label', { ...item, start: last, year: yearOf(last) }), 'Tue 30 Dec 2025 · Done');
  const button = (state: 'nothing' | 'items' | 'amount', count: number) =>
    t('coach.money.markPaid.button', { state, count, amount: 'R700' });
  eq(button('nothing', 0), 'Mark paid');
  eq(button('items', 1), 'Mark 1 item paid');
  eq(button('items', 3), 'Mark 3 items paid');
  eq(button('amount', 2), 'Mark R700 paid');
  eq(t('coach.money.markPaid.done', { state: 'items', count: 1, amount: '' }), 'Marked 1 item paid');
});

test('earnings', () => {
  const week = (from: Date, to: Date) =>
    t('coach.money.earnings.weekRange', {
      month: from.getMonth() === to.getMonth() ? 'same' : 'different',
      fromDay: from.getDate(),
      from,
      to,
    });
  eq(week(new Date(2026, 9, 5), new Date(2026, 9, 11)), '5 – 11 Oct');
  eq(week(new Date(2026, 8, 28), new Date(2026, 9, 4)), '28 Sep – 4 Oct');
  eq(t('coach.money.earnings.counts', { done: 6, noShows: 0 }), '6 done');
  eq(t('coach.money.earnings.counts', { done: 6, noShows: 1 }), '6 done · 1 no-show');
  eq(t('coach.money.earnings.counts', { done: 0, noShows: 2 }), '0 done · 2 no-shows');
  eq(t('coach.money.earnings.counts', { done: 1, noShows: 1 }), '1 done · 1 no-show');
  eq(t('coach.money.earnings.counts', { done: 1000, noShows: 0 }), '1 000 done');
  eq(
    t('coach.money.prices.fill.body', { count: 3, days: 90 }),
    '3 sessions from the last 90 days or already booked have no price. Give them your usual price, or a client’s own price where they have one?',
  );
  eq(
    t('coach.money.prices.fill.body', { count: 1, days: 1 }),
    '1 session from the last 1 day or already booked has no price. Give it your usual price, or a client’s own price where they have one?',
  );
  eq(t('coach.money.earnings.priced', { count: 0 }), 'No sessions could be priced. Set your usual price first.');
  eq(t('coach.money.earnings.priced', { count: 1 }), '1 session priced');
  eq(t('coach.money.earnings.emptyMonth', { month: new Date(2026, 9, 1) }), 'Nothing earned in October 2026');
});

test('sell and pack sentences', () => {
  eq(t('coach.money.sell.sold', { count: 0 }), 'Pack sold.');
  eq(t('coach.money.sell.sold', { count: 1 }), 'Pack sold. 1 session uses it.');
  eq(t('coach.money.sell.sold', { count: 3 }), 'Pack sold. 3 sessions use it.');
  eq(
    bare(t('coach.money.sell.bookedMove', { count: 2, person: 'named', first: 'Naledi' })),
    'Naledi’s 2 booked sessions move onto this pack.',
  );
  eq(
    t('coach.money.sell.unpaidMove', { count: 1 }),
    '1 done session not paid moves onto it, so it’s no longer owed.',
  );
  eq(
    bare(t('coach.money.pack.removeBooked', { count: 1, person: 'named', first: 'Lerato' })),
    'Its 1 booked session goes back to Lerato’s own price.',
  );
  eq(t('coach.money.ends.months', { count: 1 }), '1 month');
  eq(t('coach.money.ends.months', { count: 6 }), '6 months');
});
