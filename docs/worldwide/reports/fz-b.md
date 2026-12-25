# FZ-b. English review, coach namespace: report

- **Package.** FZ-b, Release C Train 4, wave 4.1 (docs/worldwide/PLAN.md, "FZ-a, FZ-b, FZ-c. English review").
- **Branch.** `worldwide-fz-b`, from `617f8d6`. Commits: `dbe2b45` (the English), `ecaf401` (notes, the list of
  English changes), `e1e1a01` (one entry of the list). This report is committed alone after them.
- **Handover commit.** `e1e1a01420033c798ca5870ef8881961190cc537`.
- **The gate does not pass on the handover commit by itself.** Four assertions in two coach test files pin the old
  English. Tests are code, which this package may not touch. With "The patch" (end of this report) applied, uncommitted,
  the whole gate passed. The conductor needs to take the patch with the merge.
- **Files.** The 13 catalogues of `i18n/en/coach/` and `docs/worldwide/english-changes/fz-b.json`. No code.

## 1. What changed

**Glossary's words.** "Chats" (tab and page title), "Units and formats" (page title, a reference to
`format.app.page.title`), "Bank transfer" for EFT, "Workout history" for "Workout log", "Save to your programs" for
"Save as template", "Final week", "No active subscription", "Community Rules", "Mark as active" quoted in place of
"Unpause", "clashes with" for "overlaps", "declined your invite", "You're not connected", "To train clients".

**Sentences by kind.** "Paid in cash", "Paid by bank transfer", "Paid by card", "Paid another way" in the paid line,
the toast, the pack line and the spoken names of the buttons (which start with the button's word: "Other: paid another
way"). "Free sessions" in place of "Free a session" on Settings. The clash lines have a sentence of their own when the
other booking has no name. The app lock's failure starts with a capital for each kind of unlock.

**Other wording.** "Couldn't" for "could not" throughout coach, "Check your connection" for "Check your internet
(connection)", curly apostrophes, "Remove workout", numbers in words in two nutrition examples, "Welcome back" when the
name is unknown.

**Same English, better messages.** Real plurals in 5 messages; `{@key}` references where a sentence quotes a label
(booking, calendar, clients, home, money, nutrition, programs, records, settings, social). The notes that described the
old words were updated. Every coach message has a `fit`, and every one with arguments or up to three words has a `note`.

**English changes.** `fz-b.json` holds 476 entries: 428 on 225 coach screens, 27 of wording no harness screen shows
(`"screen": ""`), and 21 `assembled` ones (reference or plural only; the English reads the same). No client screen.

## 2. Checks

UTC, 24 to 25 December 2026, at `e1e1a01` unless said. The machine was shared (load 13 to 35).

| Check | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs` | pass: 4,477 messages, 0 errors, 0 warnings | 04:59 |
| `node i18n/tools/check.mjs --locale en` | pass: 0 errors, 13 digits warnings (2 coach, "MP4"; 15 before) | 04:59 |
| `node i18n/tools/check.mjs --twins`, `--glossary en` | pass: 153 listed, 0 differ; 0 errors, 0 warnings | 04:59 |
| `node i18n/tools/provenance.mjs --base 617f8d6 --files <the 13> --changes docs/worldwide/english-changes/fz-b.json` | pass: 97 texts, 0 neither | 04:59 |
| `npx tsc --noEmit`, `npx expo lint --no-cache` in both apps | pass | coach 05:00; client 22:38, on `ecaf401` |
| `npm test` in `apps/coach` | **fail: 406 of 410**; 410 of 410 with the patch | 04:59 |
| `npm test` in `apps/client` | pass: 355 | 22:38, on `ecaf401` |
| `node e2e/run.mjs english --base 617f8d6 --id fz-b --app coach --shard 1/2 --workers 2` | **1,186 of 1,190 the same, 4 failures**, on `ecaf401`; fixed, see below | 23:02 to 00:55 |
| `node e2e/run.mjs english --base 617f8d6 --id fz-b --app coach --screens 'money-pay*' --workers 2` | pass: 24 of 24 | 00:56 to 00:58 |
| the same, `--app coach --shard 2/2` | pass: 1,189 the same | 00:58 to 02:23 |
| the same, `--app client --shard 1/2` | pass: 980 the same | 02:23 to 03:33 |
| the same, `--app client --shard 2/2` | pass: 979 the same | 03:33 to 04:27 |
| `node e2e/run.mjs sweep --app coach --locale en,en-XA,ar-XB --width 360` for `money-*`, `records-plan*`, `calendar-*` | pass | 22:25 to about 23:02, catalogues as at handover |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | **fail** at step 2, coach `npm test` (the 4 assertions); 25 checks after it did not run | 04:56 to 04:59 |
| the same, with the patch applied and uncommitted | pass: every check, 28 min 15 s | 04:27 to 04:55 |

The four failures of coach shard 1/2 were one entry of `fz-b.json`: the accessibility tree puts a name with a colon in
single quotes (`'button "Other: paid another way"'`). `e1e1a01` corrects that entry for its three screens (`money-pay`,
`money-pay-no-show`, `money-pay-pick-day`) and changes nothing else; all their widths passed after it. The whole shard was
not run again.

## 3. Left

- The gate on the branch by itself, until the patch is taken (section 1 of "For the conductor").
- The two coach digits warnings ("MP4"): the allow-list is in `i18n/tools/lib/checks.mjs`.

## 4. For the conductor

1. Take "The patch" with this branch, or coach `npm test` and the gate fail.
2. `DIGIT_ALLOW` needs "MP4" for `coach.programs.video.error.type` and `coach.social.media.format` (and
   `client.social.media.format`).
3. `client.settings.calendar.inCoach` should take `{@coach.settings.rows.calendar.title}` for the coach app's row,
   "Calendar link", which keeps its ordinary space (FZ-c's file).
4. Coach now says "couldn't" and "Check your connection". FZ-a and FZ-c should settle alike: "could not" stood in 13
   shared and 37 client messages at the base, "Community rules" in shared and client texts, "Check your internet" in shared,
   and the client app's unlock failure starts in lower case for the same reason as the coach's did.
5. A code change, not made: `coach.money.prices.ownSpoken` says "Free a session" when a client's own price is free,
   because the page passes "Free" as the price (`prices.tsx`, about line 293). It needs a code argument (FX-b).
6. A comment in the coach client-money page (`clients/[id]/money.tsx`, line 85) still quotes "paid by Cash".
7. `e2e/snapshots/en` needs `english --write` after the merge: 225 coach screens read differently.

## The patch

`git apply` from the repository's root. Coach: 410 of 410 with it.

```diff
diff --git a/apps/coach/tests/money-words.test.ts b/apps/coach/tests/money-words.test.ts
index 212ac08..869e65b 100644
--- a/apps/coach/tests/money-words.test.ts
+++ b/apps/coach/tests/money-words.test.ts
@@ -1,7 +1,7 @@
 /// <reference types="node" />
 // The money texts of Voltrix Coach (PLAN C5) in English, region ZA: the lines the money pages put together from codes
 // and counts read as the code before Release C wrote them, apart from what docs/worldwide/english-changes/c5.json
-// lists (the owed line for money only in another currency, “Marked 1 item paid”).
+// (the owed line for money only in another currency, “Marked 1 item paid”) and fz-b.json (how something was paid) list.
 import assert from 'node:assert/strict';
 import { mock, test } from 'node:test';
 
@@ -15,7 +15,13 @@ process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
 const { itemCount, owedLine, owedWords, payCode, personOf, yearOf } = await import('@/lib/paid');
 
 type Way = 'cash' | 'eft' | 'card' | 'other';
-const WORDS: Record<Way, string> = { cash: 'Cash', eft: 'EFT', card: 'Card', other: 'Other' };
+const WORDS: Record<Way, string> = { cash: 'Cash', eft: 'Bank transfer', card: 'Card', other: 'Other' };
+const PAID: Record<Way, string> = {
+  cash: 'Paid in cash',
+  eft: 'Paid by bank transfer',
+  card: 'Paid by card',
+  other: 'Paid another way',
+};
 
 process.env.TZ = 'Africa/Johannesburg';
 applyFormats({ ...KEPT });
@@ -31,11 +37,11 @@ const eq = (actual: string, expected: string) =>
 test('pay ways: words read when used, codes for messages', () => {
   for (const m of ['cash', 'eft', 'card', 'other'] as const) {
     eq(t(`coach.money.method.${m}`), WORDS[m]);
-    eq(t('coach.money.pay.toastPaid', { method: payCode(m) }), `Paid by ${WORDS[m]}`);
+    eq(t('coach.money.pay.toastPaid', { method: payCode(m) }), PAID[m]);
   }
   eq(
     t('coach.money.pay.paidLine', { method: payCode('eft'), day: new Date(2026, 10, 2) }),
-    'Paid by EFT on 2 November',
+    'Paid by bank transfer on 2 November',
   );
   eq(t('coach.money.pay.paidLine', { method: payCode(null), day: new Date(2026, 10, 2) }), 'Paid on 2 November');
   eq(t('coach.money.client.paidLine', { method: payCode('other'), day: new Date(2026, 9, 30) }), 'Other 30 October');
@@ -93,9 +99,9 @@ test('a client money page', () => {
   eq(line({}), '4 left · 1 booked · no end date · not paid');
   eq(
     line({ remaining: 10, booked: 0, ends: 'yes', end: new Date(2027, 0, 31), paid: 'card', paidOn: new Date(2026, 10, 1) }),
-    '10 left · 0 booked · ends 31 January · paid by Card 1 November',
+    '10 left · 0 booked · ends 31 January · paid by card 1 November',
   );
-  eq(line({ state: 'ended', remaining: 5, paid: 'cash', paidOn: new Date(2026, 4, 4) }), '5 not used · paid by Cash 4 May');
+  eq(line({ state: 'ended', remaining: 5, paid: 'cash', paidOn: new Date(2026, 4, 4) }), '5 not used · paid in cash 4 May');
   eq(line({ state: 'ended', remaining: 0 }), 'All used · not paid');
   eq(
     bare(t('coach.money.client.footer', { person: personOf('Lerato'), first: 'Lerato' })),
diff --git a/apps/coach/tests/settings-keys.test.ts b/apps/coach/tests/settings-keys.test.ts
index 1b561f0..b45de2a 100644
--- a/apps/coach/tests/settings-keys.test.ts
+++ b/apps/coach/tests/settings-keys.test.ts
@@ -89,7 +89,7 @@ test('the plan line is one sentence with its own plural, as today’s English',
     `Voltrix Coach, ${isolated('$50')} a month`,
   );
   assert.equal(t('coach.settings.plan.subscribed', { build: 'store', price: '$50' }), 'Voltrix Coach, active');
-  assert.equal(t('coach.settings.plan.none', { build: 'tester' }), 'No active plan');
+  assert.equal(t('coach.settings.plan.none', { build: 'tester' }), 'No active subscription');
   assert.equal(t('coach.settings.subscription.spokenNone', { build: 'store' }), 'Early access: Free days ended');
 });
 
@@ -104,13 +104,15 @@ test('each face or fingerprint sentence is today’s English for its kind', () =
   for (const [kind, name] of Object.entries(names) as [keyof typeof names, string][]) {
     assert.equal(t('coach.settings.biometric.title', { kind }), `Unlock with ${name}`);
     assert.equal(t('coach.settings.biometric.reason', { kind }), `Turn on ${name} for Voltrix Coach`);
-    assert.equal(t('coach.settings.biometric.failed', { kind }), `${name} didn’t work, so it is still off.`);
+    // The name starts this sentence, so it has a capital here.
+    const first = name.charAt(0).toUpperCase() + name.slice(1);
+    assert.equal(t('coach.settings.biometric.failed', { kind }), `${first} didn’t work, so it is still off.`);
   }
   // A phone's other kind of unlock takes the messages' `other` branch (BiometricRow passes it as it is).
   const other = 'biometrics';
   const kind = 'other' as unknown as 'face';
   assert.equal(t('coach.settings.biometric.title', { kind }), `Unlock with ${other}`);
-  assert.equal(t('coach.settings.biometric.failed', { kind }), `${other} didn’t work, so it is still off.`);
+  assert.equal(t('coach.settings.biometric.failed', { kind }), 'Biometrics didn’t work, so it is still off.');
 });
 
 test('the reel and video limits are today’s English, each number with its unit', () => {
```
