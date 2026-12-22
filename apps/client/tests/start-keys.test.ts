/// <reference types="node" />
// Signing in and signing up recognise the database's and Auth's refusals by key, never by English words (design-worldwide
// 7.9; PLAN K1): plainError gives a refusal in the person's language, and sign-in.tsx and sign-up.tsx compare what it
// gave with isWords(), which knows the sentence in English and in the language shown. A suspended account (Auth's
// user_banned, or the request gate's marker) opens the hold screen; a sign-up the database refused gets how to reach
// Voltrix.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { RLM } from '@/i18n/generated/core/bidi';
import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { CANT_MAKE_ACCOUNT, errorKey, isWords, plainError, SUSPENDED } from '@/lib/errors';

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

// As supabase-js gives them: Auth's errors, and the request gate's PostgrestError.
const auth = (code: string, message: string, status = 400) => ({ name: 'AuthApiError', code, message, status });
const banned = auth('user_banned', 'User is banned');
const gate = { message: 'blocked', code: '42501', details: 'voltrix_suspended', hint: null };
const wrong = auth('invalid_credentials', 'Invalid login credentials');
const refused = auth('unexpected_failure', 'Database error saving new user', 500);
const weak = auth('weak_password', 'Password should be at least 8 characters.', 422);

// What sign-in.tsx and sign-up.tsx decide from an error.
const suspended = (error: unknown) => isWords(plainError(error), SUSPENDED);
const cantMake = (error: unknown) => isWords(plainError(error), CANT_MAKE_ACCOUNT);

function checks() {
  assert.equal(suspended(banned), true, 'Auth’s user_banned');
  assert.equal(suspended(gate), true, 'the request gate’s marker');
  assert.equal(suspended(wrong), false);
  assert.equal(suspended(refused), false);
  assert.equal(cantMake(refused), true, 'Database error saving new user');
  assert.equal(cantMake(weak), false);
  assert.equal(cantMake(banned), false);
}

test('sign-in and sign-up decide by key in English', () => {
  checks();
  assert.equal(errorKey(banned), 'errors.app.suspended');
  assert.equal(errorKey(refused), 'errors.app.cantMakeAccount');
});

test('and in another language, where the sentences are not the English ones', () => {
  const rtl = {
    v: 1,
    locale: 'ar-XB',
    dir: 'rtl' as const,
    hash: en.hash,
    messages: en.messages.map((m) => (typeof m === 'string' ? RLM + m : [RLM, ...m])),
    format: en.format,
  };
  activate('ar-XB', rtl as never, { formats: null, device: NO_DEVICE });
  try {
    assert.notEqual(plainError(banned), SUSPENDED);
    assert.notEqual(plainError(refused), CANT_MAKE_ACCOUNT);
    checks();
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
});
