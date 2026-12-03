// What the formats states of both apps share (PLAN F5; design-worldwide 2.3, 2.8, 4.1, 12.2): no rows, no RPCs. The
// phone's record with formats chosen, and the steps that hold Settings › Units and formats and the on-device check
// page to what they promise. A step that finds the page wrong says so on the page's console, so the sweep's console
// check (e2e/checks/layout.mjs) fails that state with the reason, without stopping the run.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO } from '../lib/paths.mjs';
import { languageSaved } from './shared-language.mjs';

export const name = 'shared-formats';

// Every format Automatic, chosen on this phone: a person who has used the page since Release C, so no kept line.
export const AUTOMATIC = { region: null, hourCycle: null, firstDay: null, digits: null };
export const automaticSaved = languageSaved('en', { formats: AUTOMATIC });

const EXAMPLE = '[data-testid="formats-example"]';
const KEPT = '[data-testid="formats-kept"]';

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

// Runs a choice and checks that the example line changed with it.
export async function follows(page, what, step) {
  const line = page.locator(EXAMPLE);
  await line.waitFor({ timeout: 10000 });
  const before = await line.innerText();
  await step();
  const changed = await page
    .waitForFunction(([sel, old]) => document.querySelector(sel)?.innerText !== old, [EXAMPLE, before], { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  if (!changed) await complain(page, `formats: the example line did not follow ${what}: ${before}`);
}

// Checks that the kept line (2.8) is shown, or not.
export async function keptLine(page, shown) {
  await page.locator(EXAMPLE).waitFor({ timeout: 10000 });
  const ok = await page
    .locator(KEPT)
    .waitFor({ state: shown ? 'visible' : 'detached', timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  if (!ok) await complain(page, `formats: the kept line is ${shown ? 'missing' : 'still shown'}`);
}

export const click = (page, id) => page.locator(`[data-testid="${id}"]`).click();
export const fill = (page, id, text) => page.locator(`[data-testid="${id}"]`).fill(text);

// The on-device checks (src/app/i18n-check.tsx): every vector in English (the only language with a format pack in a
// test export besides the pseudo-locales, which use English's) passes, the zone checks pass, and nothing fails. A
// vector of a language this build does not have shows "Not run".
const golden = JSON.parse(readFileSync(join(REPO, 'i18n', 'tests', 'fixtures', 'cldr', 'golden.json'), 'utf8'));
const english = golden.vectors.filter((v) => golden.prefs[v.prefs]?.locale === 'en').map((v) => v.id);

export async function checksPass(page) {
  const summary = page.locator('[data-testid="check-summary"]');
  const shown = await summary.waitFor({ timeout: 20000 }).then(
    () => true,
    () => false,
  );
  if (!shown) return complain(page, 'i18n-check: no summary (no checks.json in this build?)');
  const failed = await page.locator('[data-testid$="-fail"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  if (failed.length) await complain(page, `i18n-check: ${failed.length} failed: ${failed.slice(0, 20).join(', ')}`);
  const passed = new Set(await page.locator('[data-testid$="-pass"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))));
  const missing = english.filter((id) => !passed.has(`check-${id}-pass`));
  if (missing.length) await complain(page, `i18n-check: ${missing.length} English vectors did not pass: ${missing.slice(0, 20).join(', ')}`);
  if (!passed.has('check-zone-works-pass')) await complain(page, 'i18n-check: zoneWorks() is false');
}
