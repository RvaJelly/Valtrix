// What the blocks states of both apps share (PLAN X1; design-worldwide 5.4, 6.4, 7.5, 7.9): the hold screens, the
// page for someone who is not the owner, the email code, the change-email sheet, sign-out everywhere else, the
// verified sheet and the links from Voltrix's emails. No rows and no RPC handlers of its own: the base fixtures'
// people and functions, with the server answering otherwise through hooks (e2e/lib/hooks.mjs) where a hold needs
// it, and what a phone kept through `storage`.
//
// A step never throws: an element that never shows is reported on the page's console, so the sweep's console check
// (e2e/checks/layout.mjs) fails that state with the reason, and the same states open on the train base for the
// English diff.
import { CLOCK, Refusal } from '../fake/server.mjs';
import { rpc as baseRpc } from './base.mjs';
import { languageSaved } from './shared-language.mjs';

export const name = 'shared-blocks';

// Ids of this area (rule 9), for the reports a state raises.
export const PREFIX = 'b10c';
export const blockIds = {
  report: `${PREFIX}0000-0000-4000-8000-000000000001`,
};

const CONTACT = 'support@getvoltrix.app';

// ---------- The server answering otherwise ----------

// A hook that answers these functions itself, with what the database answers in the case the state shows, before
// the fixtures' handler runs (fake/postgrest.mjs calls `hooks.rpc` first; fake/server.mjs sends a thrown Refusal's
// status and body as they are, so one with status 200 is the function's result). Only for answers the base handler cannot give from rows: the app controls behind
// service_status() (maintenance, the oldest build allowed, the appeal address) and an ended login.
export function answers(map) {
  return {
    rpc(fn) {
      if (Object.hasOwn(map, fn)) throw new Refusal(200, map[fn]);
    },
  };
}

// service_status() with the owner's Controls set otherwise (20261015090000_owner_centre.sql:1056-1080).
export const service = (fields) => ({ ...baseRpc.service_status(), ...fields });

// The appeal address cleared in Controls: nobody to write to.
export const noContact = answers({ service_status: service({ contact: null }) });

// my_account_status() for a login the owner ended (owner_centre.sql:1047-1052): 'signed_out', or the blocked phone or
// email address that ended it.
export const ended = (status = 'signed_out', more = {}) =>
  answers({ my_account_status: { status, contact: CONTACT }, ...more });

// Maintenance (Owner centre, Controls), back by a time, with or without the owner's own message (written with
// straight apostrophes, as the owner types them).
export const maintenance = ({ backBy = null, message = null } = {}) =>
  answers({ service_status: service({ maintenance: true, back_by: backBy, message }) });

// This build is older than the oldest the owner allows, with or without the owner's link to the new one.
export const update = ({ url = null } = {}) =>
  answers({ service_status: service({ min_build: 99, update_required: true, update_url: url }) });

// ---------- What the phone kept ----------

// A hold remembered on a signed-out phone (lib/account-status.tsx CACHE), with English chosen on it: the screen a
// suspended person sees after Voltrix ended their login.
export function heldOnPhone(kind, ban = null, contact = CONTACT) {
  return {
    ...languageSaved('en'),
    'voltrix.hold': JSON.stringify({ kind, ban, contact }),
  };
}

// A suspension (private.account_bans), as my_account_status() answers it.
export const ban = ({ code = null, reason = null, until = null } = {}) => ({
  permanent: until === null,
  reason,
  reason_code: code,
  since: '2026-11-14T10:00:00.000Z',
  until,
});

// ---------- Steps ----------

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, state = 'visible', timeout = 10000) {
  return locator.waitFor({ state, timeout }).then(
    () => true,
    () => false,
  );
}

const byId = (page, id) => page.locator(`[data-testid="${id}"]`).first();

export async function click(page, id) {
  const el = byId(page, id);
  if (await shows(el)) await el.click();
  else await complain(page, `blocks: no ${id} to press`);
}

export async function fill(page, id, text) {
  const el = byId(page, id);
  if (await shows(el)) await el.fill(text);
  else await complain(page, `blocks: no ${id} to type in`);
}

export async function waitFor(page, id) {
  if (!(await shows(byId(page, id)))) await complain(page, `blocks: ${id} never showed`);
}

// A sheet (components/sheet.tsx) open on the page.
export async function sheetShown(page) {
  if (!(await shows(page.locator('[role="dialog"][aria-modal="true"]').first()))) await complain(page, 'blocks: no sheet open');
}

// The header's back button (React Navigation's, on a page opened by its address: the tabs lie under it).
export async function goBack(page) {
  const back = page.getByRole('link', { name: /back/i }).or(page.getByRole('button', { name: /back/i })).first();
  if (await shows(back)) await back.click();
  else await complain(page, 'blocks: no back button');
}

// A dialog the app raised (window.confirm or window.alert on the web; the harness answers No and records it).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `blocks: no dialog ${what}`);
}

// The countdown to "Send a new code" counts from the moment the code went out, so that moment is fixed: the page's
// clock jumps to 12 s after the fixtures' clock and stays there while the code is asked for. The sweep then runs the
// clock on to its recording moment (20 s after the fixtures' clock, lib/harness.mjs), so every run shows the same
// seconds ("You can ask again in 0:52"). A page already past that moment is reported, not recorded with other seconds.
export async function holdClock(page) {
  const at = new Date(CLOCK).getTime() + 12000;
  const now = await page.evaluate(() => Date.now());
  if (now >= at) return complain(page, `blocks: the page's clock is ${now - at} ms past the moment the code goes out`);
  await page.clock.pauseAt(new Date(at));
}

// Forgot password, with email codes on (base service_status: email_mode 'code'): the address, then the code page.
export async function askForCode(page, email) {
  const field = page.locator('input[type="email"]').first();
  if (!(await shows(field))) return complain(page, 'blocks: no email field');
  await holdClock(page);
  await field.fill(email);
  await field.press('Enter');
  await waitFor(page, 'email-code');
}

// A wrong code: the fake's sign-in service knows one code only (fake/auth.mjs TEST_CODE), of six digits, so any eight
// digits fail as a wrong or old code does.
export async function wrongCode(page, id = 'email-code') {
  await fill(page, id, '12345678');
  await waitFor(page, `${id}-error`);
}

// Settings, Account and password: the email row's sheet (email codes on), at its first step.
export async function openChangeEmail(page) {
  await click(page, 'account-email');
  await waitFor(page, 'change-email-field');
}

// The new address typed and sent.
export async function sendChangeEmail(page, email) {
  await openChangeEmail(page);
  await fill(page, 'change-email-field', email);
  await click(page, 'change-email-send');
}

// An urgent report for the owner, as the database's inbox broadcast sends it (lib/chat-live.ts 'owner').
export function raiseUrgentReport(s, owner) {
  return s.fake.realtime.broadcast(`inbox:${owner}`, 'owner', { report_id: blockIds.report, kind: 'post', urgent: true });
}

