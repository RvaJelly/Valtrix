/// <reference types="node" />
// The hold screen's reasons and emails (components/hold-screen.tsx; PLAN X1, design-worldwide 7.5): every reason code
// the database accepts (private.reason_ok, read from the migrations) is one of the Owner centre's reasons
// (lib/owner-rules.ts) and has its sentence in the person's language (shared.hold.reason.<code>); the words the Suspend
// sheet suggests for a code are that sentence's English, so the screen shows them once, not again under "Note from
// Voltrix"; and the emails to Voltrix keep English subjects with their code in brackets. The same file in both apps.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { inEnglish, t, type Key } from '@/i18n/runtime';
import { curly } from '@/lib/error-lookup';
import { REASONS } from '@/lib/owner-rules';

const KEYS = en.keys as readonly string[];
const MIGRATIONS = new URL('../../../supabase/migrations/', import.meta.url);
const CATALOGUE = new URL('../../../i18n/en/shared/hold.json', import.meta.url);

// The codes of the last private.reason_ok the migrations define.
function reasonCodes(): string[] {
  let codes: string[] = [];
  for (const name of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(new URL(name, MIGRATIONS), 'utf8');
    const m = /create (?:or replace )?function private\.reason_ok\([\s\S]*?p_code in \(([\s\S]*?)\)/i.exec(sql);
    if (m) codes = [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
  }
  return codes;
}
const CODES = reasonCodes();

// The hold screen's key for a code: child_safety → shared.hold.reason.childSafety.
const keyOf = (code: string) => `shared.hold.reason.${code.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())}` as Key;
const argsOf = (code: string) => (code === 'underage' ? { age: 18 } : undefined);

test('the database’s reason codes are the Owner centre’s, and each has its sentence', () => {
  assert.equal(CODES.length, 17);
  assert.deepEqual([...CODES].sort(), REASONS.map((r) => r.code).sort());
  for (const code of CODES) assert.ok(KEYS.includes(keyOf(code)), `no ${keyOf(code)}`);
});

test('the words the Suspend sheet suggests are the sentence’s English', () => {
  for (const r of REASONS) {
    if (r.code === 'other') {
      // The owner writes these; the sentence points to the note below it.
      assert.equal(r.suspended, '');
      continue;
    }
    assert.equal(inEnglish(() => t.plain(keyOf(r.code), argsOf(r.code) as never)), curly(r.suspended), r.code);
  }
});

test('the emails to Voltrix keep English subjects with a code', () => {
  const catalogue = JSON.parse(readFileSync(CATALOGUE, 'utf8')) as Record<string, { text: string; translate?: boolean }>;
  const subjects: [string, string][] = [
    ['subject.suspended', '[hold-suspended]'],
    ['subject.blocked', '[hold-blocked]'],
    ['subject.information', '[my-information]'],
  ];
  for (const [key, code] of subjects) {
    assert.equal(catalogue[key].translate, false, key);
    assert.ok(t.plain(`shared.hold.${key}` as Key).endsWith(code), key);
  }
});
