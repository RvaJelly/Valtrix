// What the blocks states of both apps share (PLAN X1; design-worldwide 5.4, 6.4, 7.5, 7.9): the hold screens, the page
// for someone who is not the owner, the email code, the change-email sheet, sign-out everywhere else, a refused
// sign-up, the verified sheet and the links from Voltrix's emails. No rows and no RPC handlers of its own: the base
// fixtures' people and functions, with the server answering otherwise through hooks (e2e/lib/hooks.mjs) where a hold
// needs it, the sign-in service through page routes (authAnswers) where a code or an address needs it, and what a phone
// kept through `storage`.
//
// A step never throws: an element that never shows is reported on the page's console, so the sweep's console check
// (e2e/checks/layout.mjs) fails that state with the reason, and the same states open on the train base for the English
// diff.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { TEST_CODE } from '../fake/auth.mjs';
import { CLOCK, Refusal } from '../fake/server.mjs';
import { REPO } from '../lib/paths.mjs';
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

// ---------- The sign-in service answering otherwise ----------

// Answers of Supabase's sign-in service that the fake's (fake/auth.mjs) does not give, for one page: a page route
// sees /auth/v1/<path> before the fake's route for the whole browser does (Playwright runs a page's routes first).
// `answer(body)` gives { status, body } to answer with (the fake's CORS header too), or { forward } to pass the
// request on to the fake with that body in place of the app's. A preflight goes to the fake as it is.
export async function authAnswers(page, path, method, answer) {
  await page.route(
    (url) => url.pathname === `/auth/v1/${path}`,
    async (route) => {
      const req = route.request();
      if (req.method() !== method) return route.fallback();
      const out = answer(req.postDataJSON() ?? {});
      if (out.forward) return route.fallback({ postData: JSON.stringify(out.forward) });
      return route.fulfill({
        status: out.status,
        headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify(out.body),
      });
    },
  );
}

// Supabase's answer when a code is tried too often (status 429, as GoTrue sends it).
export const tooOften = () => ({
  status: 429,
  body: { code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' },
});

// Supabase's answer to a new address that another account has (GoTrue's email_exists).
export const addressTaken = () => ({
  status: 422,
  body: { code: 422, error_code: 'email_exists', msg: 'A user with this email address has already been registered' },
});

// The code typed is taken as the right one: the request goes on to the fake with the one code it knows, so the
// fake's sign-in service does what Supabase does with a right code. The fake finds a person by their current address
// only, so a code for a new one (email_change) names `current`, the address it replaces.
export const rightCode = (current) => (body) => ({ forward: { ...body, email: current, token: TEST_CODE } });

// The first of two codes for a new address confirmed (Supabase's secure email change): a user and no session, so the
// sheet asks for the code sent to the current address.
export const firstOfTwo = (user) => () => ({ status: 200, body: { user } });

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

// The header's back button (on a page opened by its address: the tabs lie under it): the coach web header's arrow by
// its test id ((app)/_layout.tsx webBack, whose spoken name is the language's coach.frame.backSpoken, so /back/i
// finds it in English only), else React Navigation's own, named "Go back" by the library in every locale.
export async function goBack(page) {
  const back = page
    .locator('[data-testid="header-back"]')
    .or(page.getByRole('link', { name: /back/i }))
    .or(page.getByRole('button', { name: /back/i }))
    .first();
  if (await shows(back)) await back.click();
  else await complain(page, 'blocks: no back button');
}

// A dialog the app raised (window.confirm or window.alert on the web; the harness answers No and records it). Outside
// English (the page's ?locale=), a dialog of a link from Voltrix's emails must be in the page's language: its message
// is never the English of a shared.account.links dialog, as it was when the link opened the app before the language
// was active (lib/auth-links.ts waits for it).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return linkDialogsInLanguage(page, s);
    await page.waitForTimeout(100);
  }
  await complain(page, `blocks: no dialog ${what}`);
}

// The locale the page was opened in: the ?locale= of its address (lib/harness.mjs stateUrl), which the app keeps when
// it takes a link out of the address (lib/links.ts). A signed-out screen's route leaves the query behind, so then the
// language the page reads in, which the app took from that ?locale= at start (<html lang>, i18n/direction.tsx
// setDocumentLanguage); English without either. (The page's clock, lib/browser.mjs, leaves no navigation entry to
// read the first address from.)
async function pageLocale(page) {
  const { href, lang } = await page.evaluate(() => ({ href: window.location.href, lang: document.documentElement.lang }));
  return new URL(href).searchParams.get('locale') ?? (lang || 'en');
}

async function linkDialogsInLanguage(page, s) {
  const locale = await pageLocale(page);
  if (locale === 'en') return;
  const english = linkDialogsInEnglish();
  for (const { message } of s.seen.dialogs) {
    const words = message.replace(ISOLATES, '');
    const found = english.find((d) => d.pattern.test(words));
    if (found) await complain(page, `blocks: the ${found.key} dialog is in English in ${locale}: ${JSON.stringify(message)}`);
  }
}

// The isolates a message puts around its arguments in any language (LRI, RLI, FSI and PDI, i18n/core/bidi.ts): the
// dialog's words are compared without them. Other marks stay: ar-XB's words are English inside RLM, RLO and PDF,
// which English never has.
const ISOLATES = /[\u2066-\u2069]/g;

// The dialogs of a link (lib/auth-links.ts) as the web shows them: the title, a blank line and the message
// (lib/confirm.ts notice and confirm).
const LINK_DIALOGS = ['expired', 'failed', 'switch'].map((kind) => `shared.account.links.${kind}`);

// A message of the English catalogue (i18n/en/<namespace>/<area>.json) by its key.
function englishEntry(key) {
  const [ns, area, ...rest] = key.split('.');
  const entry = JSON.parse(readFileSync(join(REPO, 'i18n', 'en', ns, `${area}.json`), 'utf8'))[rest.join('.')];
  if (!entry || typeof entry.text !== 'string') throw new Error(`blocks: no English message ${key}`);
  return entry;
}

// i18n/core's own parser and interpreter (as fake/server.mjs renders the server's sentences), so the English is the
// catalogue's, never retyped.
const { compileText } = await import(pathToFileURL(join(REPO, 'i18n', 'core', 'message.ts')).href);
const { renderText } = await import(pathToFileURL(join(REPO, 'i18n', 'core', 'render.ts')).href);
const ENGLISH = {
  locale: 'en',
  rtl: false,
  plural: (_, operand) => (operand === '1' ? 'one' : 'other'),
  formatters: { number: String, operand: String, date: String, time: String, relative: String },
  now: () => new Date(0),
};

function compiled(key) {
  const entry = englishEntry(key);
  // A reference ({@shared.account.signIn}) quotes a label: its own words, resolved the same way.
  const label = (ref) => {
    const words = compiled(ref).parts;
    if (typeof words !== 'string') throw new Error(`blocks: ${key} quotes ${ref}, which is not plain words`);
    return words;
  };
  return { parts: compileText(entry.text, entry.args, label), args: entry.args ?? {} };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Each link dialog's English as a pattern: its title and message rendered for every case of the message's selects,
// with any words in place of each other argument (the addresses of the switch dialog).
let linkEnglish = null;
function linkDialogsInEnglish() {
  if (linkEnglish) return linkEnglish;
  linkEnglish = LINK_DIALOGS.map((key) => {
    const title = renderText(compiled(`${key}.title`).parts, {}, ENGLISH, 'plain');
    const { parts, args } = compiled(`${key}.message`);
    let cases = [{}];
    const anyWords = new Map();
    for (const [name, kind] of Object.entries(args)) {
      if (kind && typeof kind === 'object' && Array.isArray(kind.code)) {
        cases = cases.flatMap((values) => kind.code.map((code) => ({ ...values, [name]: code })));
      } else {
        anyWords.set(name, `\u{F0000}${name}\u{F0001}`);
      }
    }
    const texts = cases.map((values) =>
      renderText(parts, { ...values, ...Object.fromEntries(anyWords) }, ENGLISH, 'plain'),
    );
    const source = texts
      .map((message) => {
        let pattern = escape(`${title}\n\n${message}`);
        for (const stand of anyWords.values()) pattern = pattern.split(stand).join('[\\s\\S]*');
        return pattern;
      })
      .join('|');
    return { key, pattern: new RegExp(`^(?:${source})$`) };
  });
  return linkEnglish;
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

// The moment holdClock pauses at, when the code goes out.
const SENT = new Date(CLOCK).getTime() + 12000;
// When the sweep records a screen (lib/harness.mjs RECORD_AFTER_MS after the fixtures' clock).
const RECORDED = new Date(CLOCK).getTime() + 20000;

// The page's clock set `ms` after the code went out, without running its timers: what the app reads as now when it
// checks a code or sends a new one. A state that moved it on sets it back before its act ends, so the recording moment
// is still ahead and the countdown shows the same seconds on every run (it reads the clock each second and counts
// from the newest code).
export async function sentAgo(page, ms) {
  await page.clock.setSystemTime(new Date(SENT + ms));
}

// The minute before another code may be asked for, run out (the countdown's timer runs): "Send a new code" shows.
export async function waitOutCountdown(page, id = 'email-code') {
  await page.clock.runFor(61000);
  await waitFor(page, `${id}-resend`);
}

// The page's clock paused a second before the sweep records it, so a toast raised now (it shows for 2.5 s,
// components/toast.tsx) is on the screen then. A page already past that moment is reported.
export async function justBeforeRecording(page) {
  const at = RECORDED - 1000;
  const now = await page.evaluate(() => Date.now());
  if (now >= at) return complain(page, `blocks: the page's clock is ${now - at} ms past the moment a toast is raised`);
  await page.clock.pauseAt(new Date(at));
}

// The toast the app raised (components/toast.tsx), drawn.
export async function toastShown(page) {
  await waitFor(page, 'toast');
}

// The web's confirm() answered Yes, for a step that goes on past the question (the harness answers No to a dialog).
export async function answerYes(page) {
  await page.evaluate(() => {
    window.confirm = () => true;
  });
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

// A new code asked for once the minute has run out, with the clock back at 1 s after the first one went out, so the
// recording moment is still ahead and the new one's countdown shows "0:53"; then `shown` (a test id) drawn.
export async function newCode(page, id = 'email-code', shown = `${id}-notice`) {
  await waitOutCountdown(page, id);
  await sentAgo(page, 1000);
  await click(page, `${id}-resend`);
  await waitFor(page, shown);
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

// The new address sent with the clock held (holdClock), on to the code for it.
export async function changeEmailCode(page, email) {
  await openChangeEmail(page);
  await holdClock(page);
  await fill(page, 'change-email-field', email);
  await click(page, 'change-email-send');
  await waitFor(page, 'change-email-code');
}

// Eight digits typed into the change-email sheet's code field, and the sheet's next step drawn: the field empty again
// (the next step's own), or the sheet gone.
export async function changeEmailNext(page) {
  await fill(page, 'change-email-code', '12345678');
  const moved = await page
    .waitForFunction(() => {
      const field = document.querySelector('[data-testid="change-email-code"]');
      return !field || field.value === '';
    }, null, { timeout: 10000 })
    .then(
      () => true,
      () => false,
    );
  if (!moved) await complain(page, 'blocks: the change-email sheet stayed on its code');
}

// signup_check() answering that this phone may not make an account (owner_centre.sql: a blocked device), so Sign up
// refuses with how to ask Voltrix to look again (lib/account-status.tsx withContact, the base fixtures' address). The
// fake sends a string body as it is, so the function's text result goes as JSON text.
export const phoneBlocked = answers({ signup_check: JSON.stringify('blocked') });

// Sign up as far as its refusal: the Terms ticked (the Health notice's box opens the Notice, and closing it ticks the
// box), the form filled, and the refusal under it. Fields are found by what they are, not by their words, so the
// step runs in every language.
export async function signUpRefused(page) {
  await waitFor(page, 'terms-gate');
  // The other boxes tick at once; the page's clock runs meanwhile, so no step waits on a box that opens nothing.
  const others = page.locator('[data-testid^="terms-check-"]:not([data-testid="terms-check-health"])');
  const count = await others.count();
  if (!count) return complain(page, 'blocks: no Terms boxes to tick');
  for (let i = 0; i < count; i++) await others.nth(i).click();
  await click(page, 'terms-check-health');
  const reader = byId(page, 'legal-reader');
  if (await shows(reader)) {
    await click(page, 'legal-reader-close');
    if (!(await shows(reader, 'hidden'))) await complain(page, 'blocks: the Notice stayed open');
  } else await complain(page, 'blocks: the Health notice did not open');
  await click(page, 'terms-accept');
  const name = page.locator('input[autocomplete="name"]').first();
  if (!(await shows(name))) return complain(page, 'blocks: no sign-up form after the Terms');
  await name.fill('Nomsa Dube');
  await page.locator('input[type="email"]').first().fill('nomsa@example.com');
  const password = page.locator('input[type="password"]').first();
  await password.fill('long enough');
  await password.press('Enter');
  // The refusal under the form, which stays (a sign-up that went on would leave it).
  const refused = (await shows(page.locator('[role="alert"]').first())) && (await shows(password));
  if (!refused) await complain(page, 'blocks: Sign up showed no refusal');
}

// An urgent report for the owner, as the database's inbox broadcast sends it (lib/chat-live.ts 'owner').
export function raiseUrgentReport(s, owner) {
  return s.fake.realtime.broadcast(`inbox:${owner}`, 'owner', { report_id: blockIds.report, kind: 'post', urgent: true });
}

