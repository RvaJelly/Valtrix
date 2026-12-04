// What the formats states of both apps share (PLAN F5; design-worldwide 2.3, 2.8, 4.1, 12.2): no rows, no RPCs. The
// phone's record with formats chosen, and the steps that hold Settings › Units and formats and the on-device check
// page to what they promise. A step that finds the page wrong says so on the page's console, so the sweep's console
// check (e2e/checks/layout.mjs) fails that state with the reason, without stopping the run. A step never throws, so
// the same states open on a build without the page (english --base) and record what that build shows.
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

// Whether an element shows up within a few seconds.
function shows(locator, state = 'visible') {
  return locator.waitFor({ state, timeout: 5000 }).then(
    () => true,
    () => false,
  );
}

// A press or typing on an element by its test id; an element that never shows is reported, not waited on.
export async function click(page, id) {
  const el = page.locator(`[data-testid="${id}"]`).first();
  if (await shows(el)) await el.click();
  else await complain(page, `formats: no ${id} to press`);
}
export async function fill(page, id, text) {
  const el = page.locator(`[data-testid="${id}"]`).first();
  if (await shows(el)) await el.fill(text);
  else await complain(page, `formats: no ${id} to type in`);
}

// Runs a choice and checks that the example line changed with it.
export async function follows(page, what, step) {
  const line = page.locator(EXAMPLE);
  if (!(await shows(line))) return complain(page, 'formats: no example line');
  const before = await line.innerText();
  await step();
  const changed = await page.waitForFunction(([sel, old]) => document.querySelector(sel)?.innerText !== old, [EXAMPLE, before], { timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (!changed) await complain(page, `formats: the example line did not follow ${what}: ${before}`);
}

// Checks that the kept line (2.8) is shown, or not.
export async function keptLine(page, shown) {
  if (!(await shows(page.locator(EXAMPLE)))) return complain(page, 'formats: no example line');
  if (!(await shows(page.locator(KEPT), shown ? 'visible' : 'detached'))) await complain(page, `formats: the kept line is ${shown ? 'missing' : 'still shown'}`);
}

// The on-device checks (src/app/i18n-check.tsx): a test export's checks.json carries every vector of golden.json with
// the format pack of every locale their prefs name, whatever languages the build lists (i18n/tools/lib/app.mjs), so
// every vector runs and passes: none fails and none shows "Not run". The zone checks pass too.
const golden = JSON.parse(readFileSync(join(REPO, 'i18n', 'tests', 'fixtures', 'cldr', 'golden.json'), 'utf8'));
const vectors = golden.vectors.map((v) => v.id);

export async function checksPass(page) {
  // The page shows Loading until every vector has run, and the screen is ready only after that.
  if (!(await shows(page.locator('[data-testid="check-summary"]')))) return complain(page, 'i18n-check: no summary (no checks.json in this build?)');
  const ids = (suffix) => page.locator(`[data-testid$="-${suffix}"]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  const failed = await ids('fail');
  if (failed.length) await complain(page, `i18n-check: ${failed.length} failed: ${failed.slice(0, 20).join(', ')}`);
  const notRun = await ids('notRun');
  if (notRun.length) await complain(page, `i18n-check: ${notRun.length} not run: ${notRun.slice(0, 20).join(', ')}`);
  const passed = new Set(await ids('pass'));
  const missing = vectors.filter((id) => !passed.has(`check-${id}-pass`));
  if (missing.length) await complain(page, `i18n-check: ${missing.length} of ${vectors.length} vectors did not pass: ${missing.slice(0, 20).join(', ')}`);
  if (!passed.has('check-zone-works-pass')) await complain(page, 'i18n-check: zoneWorks() is false');
}
