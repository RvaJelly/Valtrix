/// <reference types="node" />
// Signing in, signing up, the plan page and the save errors decide by key or by a flag, never by words (design-worldwide
// 7.9; PLAN C1): a suspended account (Auth's user_banned, or the request gate's marker) opens the hold screen, a
// sign-up the database refused gets how to reach Voltrix, and a store build's refusal of more free days too, whatever
// language plainError put them in. The save errors are the catalogue's sentences, the store build's words for a plan
// that isn't active come from lib/errors.ts's key, and addFailure tells "no access" from another refusal by asking
// the database, not by comparing the sentence it shows.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import errorMap from '@/i18n/generated/data/error-map.json';
import { t } from '@/i18n/runtime';

// lib/access.ts and lib/save-error.ts read the database through lib/supabase.ts, which needs an address to load.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test';
const { cantMakeAccount, freeDaysLeft, isSuspended, noMoreFreeDays, trialLeft } = await import('@/lib/access');
const { plainError, setStoreWords } = await import('@/lib/errors');
const { accessRefused, addFailure, planNotActive, saveError } = await import('@/lib/save-error');
const { supabase } = await import('@/lib/supabase');

const sentenceOf = (key: string) =>
  Object.entries((errorMap as unknown as { exact: Record<string, string> }).exact).find(([, k]) => k === key)?.[0] as string;

// As supabase-js gives them: Auth's errors, and a PostgrestError.
const auth = (code: string, message: string, status = 400) => ({ name: 'AuthApiError', code, message, status });
const db = (message: string, code = '22023', hint: string | null = null) => ({ message, code, details: hint ? '{}' : null, hint });

test('a suspended account, by key: Auth’s user_banned and the request gate’s marker', () => {
  assert.equal(isSuspended(auth('user_banned', 'User is banned')), true);
  assert.equal(isSuspended(db('Not allowed', 'P0001', null)), false);
  assert.equal(isSuspended({ message: 'blocked', code: '42501', details: 'voltrix_suspended', hint: null }), true);
  assert.equal(isSuspended(auth('invalid_credentials', 'Invalid login credentials')), false);
});

test('a sign-up the database refused, by key', () => {
  assert.equal(cantMakeAccount(auth('unexpected_failure', 'Database error saving new user', 500)), true);
  assert.equal(cantMakeAccount(auth('weak_password', 'Password should be at least 8 characters.', 422)), false);
  assert.equal(cantMakeAccount(null), false);
});

test('more free days a store build can’t offer, by key, only in a store build', () => {
  const ended = db(sentenceOf('errors.server.planEndedSubscribeAgain'));
  setStoreWords(false);
  try {
    assert.equal(noMoreFreeDays(ended), false, 'the web build shows the database’s sentence');
    setStoreWords(true);
    assert.equal(noMoreFreeDays(ended), true);
    assert.equal(noMoreFreeDays(db('x', '22023', 'vt:errors.server.planEndedSubscribeAgain')), true);
    assert.equal(noMoreFreeDays(db(sentenceOf('errors.server.freeTrialEndedSubscribe'))), true, 'a trial that ended too');
    assert.equal(noMoreFreeDays(db(sentenceOf('errors.server.voltrixCoachPlanIsnt'))), false);
  } finally {
    setStoreWords(false);
  }
});

test('days left are plurals, with the last day its own words', () => {
  assert.equal(trialLeft(0), 'Last day');
  assert.equal(trialLeft(1), '1 day left');
  assert.equal(trialLeft(10), '10 days left');
  assert.equal(trialLeft(-2), 'Last day');
  assert.equal(freeDaysLeft(0), 'Last free day');
  assert.equal(freeDaysLeft(1), '1 free day left');
  assert.equal(freeDaysLeft(14), '14 free days left');
});

test('the save errors are the catalogue’s sentences; others go through plainError', () => {
  assert.equal(saveError({ code: '23514', message: 'new row violates check constraint' }), t('coach.start.save.tooLong'));
  assert.equal(saveError({ code: '23503', message: 'still referenced' }, { inUse: true }), t('coach.start.save.inUse'));
  assert.notEqual(saveError({ code: '23503', message: 'still referenced' }), t('coach.start.save.inUse'));
  assert.equal(
    planNotActive(),
    'Your Voltrix Coach plan isn’t active. Keep going free to add clients, workouts and sessions again.',
  );
});

test('addFailure asks the database for access: no access gives the plan sentence, access the refusal’s own', async () => {
  const rpc = supabase.rpc.bind(supabase);
  const answer = (data: unknown) => {
    (supabase as unknown as { rpc: unknown }).rpc = async () => ({ data, error: null });
  };
  const refused = db(sentenceOf('errors.server.requestWithdrawn'), '42501');
  try {
    answer(false);
    assert.equal(await addFailure(refused), planNotActive());
    assert.equal(await accessRefused(), planNotActive());
    answer(true);
    assert.equal(await addFailure(refused), t('errors.server.requestWithdrawn'));
    const other = db('permission denied for table clients', '42501');
    assert.equal(await addFailure(other), plainError(other, t('coach.start.save.refused')));
    assert.equal(await accessRefused(), t('coach.start.save.refused'));
  } finally {
    (supabase as unknown as { rpc: unknown }).rpc = rpc;
  }
});
