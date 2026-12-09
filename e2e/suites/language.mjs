// The language suite (PLAN F4, design-worldwide 2 and 5.2), for each app and each --locale L:
//   gate       a signed-out start with no language saved shows the gate before Welcome, with the browser's
//              language (navigator.languages = L) selected and first in Suggested, in L and its direction;
//   switch     a row on the gate switches the app at once (no reload), and the gate stays until Continue;
//   reload     the language on the gate survives a reload; after Continue the gate is gone and the choice survives
//              another;
//   rows       every row of the gate's list lays out in L's direction, a language of the other direction included:
//              marked with its language, its check mark and badge at the end, both names from the same start;
//   settings   Settings › Language: a row switches at once and the screen stays open; the choice is sent to the
//              account (never a pseudo-locale) and survives a reload;
//   mirror     at 1280 px: switching between a left-to-right language and ar-XB mirrors the web at once, the
//              header's back chevron points the way the language reads (right in ar-XB) on its side, the sidebar
//              sits on the language's starting side, and back;
//   42703      a database without the language columns: signing in through the form still opens the app with
//              today's profile and its Terms columns, and nothing is sent;
//   invite     (Voltrix) a trainer's invite naming a language this build does not list (`/i/<code>?l=af`): the gate
//              keeps the browser's language, and a row picked there switches at once and stays, after a reload too.
// Then once, for Voltrix (the client app), a build in which Afrikaans is listed (a git worktree in e2e/.cache with
// test-only Afrikaans translations of the language texts): a trainer's invite `/i/<code>?l=af` puts Afrikaans first in
// Suggested and selects it; another row picked with the invite pending switches at once and stays, after a reload
// too; a test build's ?locale= switch wins over the invite (en-XA and ar-XB, in their direction); a browser set to
// Afrikaans gets it preselected; Home's offer card asks in Afrikaans and Switch changes the app at once.
//
// Every step must be ready with a clean console and nothing loaded from anywhere else. The suite needs the apps'
// languages (an `i18n` script in apps/<app>/package.json); without one it reports them as not there yet.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { layoutCheck } from '../checks/layout.mjs';
import { loadFixtures } from '../fake/server.mjs';
import { ids, people } from '../fixtures/base.mjs';
import { languageSaved } from '../fixtures/shared-language.mjs';
import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { exportApp } from '../lib/export.mjs';
import { isKnown, serveApp } from '../lib/harness.mjs';
import { missingColumns } from '../lib/hooks.mjs';
import { CACHE, REPO, appDir } from '../lib/paths.mjs';
import { serveDir } from '../lib/serve.mjs';

export const name = 'language';

const WHO = {
  coach: { email: people.thandi, id: ids.thandi },
  client: { email: people.sipho, id: ids.sipho },
};
const PSEUDO = ['en-XA', 'ar-XB'];
const dirOf = (code) => (code === 'ar-XB' ? 'rtl' : 'ltr');
// What the browser says its languages are, for a run in L (the harness's context is en-ZA).
const browserLanguages = (L) => (L === 'en' ? ['en-ZA'] : [L]);
// A language in the other direction, or another one in the same.
const otherLanguage = (L) => (L === 'en' ? 'en-XA' : 'en');
const mirrorOf = (L) => (dirOf(L) === 'rtl' ? 'en' : 'ar-XB');
const INVITE = 'K7QM2XJ9';

const hasLanguages = (app, repo = REPO) => Boolean(JSON.parse(readFileSync(join(appDir(app, repo), 'package.json'), 'utf8')).scripts?.i18n);

// A database from before Release C: selecting locale, locale_chosen_at or formats answers 42703.
const noLanguageColumns = missingColumns('profiles', ['locale', 'locale_chosen_at', 'formats']);

// One browser context on the fake, with the steps of a case. Every call of the app's RPCs is kept in `calls`.
async function session(browser, origin, { app, locale, label, as = null, storage, hooks = {}, width = 390, languages, failures, log }) {
  const calls = [];
  const rpc = hooks.rpc;
  const fixtures = await loadFixtures(['base', 'shared-language']);
  const s = await openScreen(browser, {
    origin,
    fixtures,
    as,
    storage,
    width,
    hooks: { ...hooks, rpc: (fn, args, req) => (calls.push({ fn, args }), rpc?.(fn, args, req)) },
  });
  const { page, fake, seen } = s;
  if (languages) {
    await page.addInitScript((list) => {
      Object.defineProperty(Navigator.prototype, 'languages', { configurable: true, get: () => list.slice() });
      Object.defineProperty(Navigator.prototype, 'language', { configurable: true, get: () => list[0] });
    }, languages);
  }
  const expectConsole = hooks.expectConsole ?? [];
  const step = async (what, fn) => {
    const where = `${label} ${what}`;
    let note = '';
    try {
      note = (await fn()) ?? '';
    } catch (e) {
      failures.push({ app, locale, check: 'language', element: where, detail: e.message.split('\n')[0] });
    }
    const ready = await waitReady(page, fake);
    if (!ready.ready) failures.push({ app, locale, check: 'ready', element: where, detail: `not ready after ${ready.ms} ms` });
    const bad = (await layoutCheck(page, seen, { expectConsole })).filter((f) => f.check === 'console' || f.check === 'request');
    for (const f of bad) failures.push({ ...f, app, locale, element: `${where}: ${f.element}` });
    seen.console.length = 0;
    seen.errors.length = 0;
    seen.outside.length = 0;
    log(`  ${app} ${locale}: ${where} -> ${new URL(page.url()).pathname}${note ? ` (${note})` : ''}`);
  };
  return { ...s, calls, step, close: () => s.context.close() };
}

const html = (page) => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
const waitLang = (page, code) =>
  page.waitForFunction((c) => document.documentElement.lang === c, code, { timeout: 10000 }).catch(async () => {
    throw new Error(`html lang is ${(await html(page)).lang}, not ${code}`);
  });
const path = (page) => new URL(page.url()).pathname;
function expect(ok, message) {
  if (!ok) throw new Error(message);
}
// The language stays: nothing switches it back once the screens are drawn again (the remount after a switch).
async function stays(page, fake, code) {
  await waitReady(page, fake);
  await page.waitForTimeout(1000);
  const h = await html(page);
  expect(h.lang === code, `html lang went back to ${h.lang}, not ${code}`);
}
async function checked(page, testId) {
  const row = page.locator(`[data-testid="${testId}"]`);
  await row.waitFor({ timeout: 10000 });
  return (await row.getAttribute('aria-checked')) === 'true';
}
// The code of the first row in Suggested.
const firstSuggested = (page) =>
  page.locator('[data-testid="language-suggested"] [data-testid^="language-suggested-"]').first().getAttribute('data-testid');
// A mark in the page that a reload would lose.
const mark = (page) => page.evaluate(() => (window.__languageSuiteMark = true));
const marked = (page) => page.evaluate(() => window.__languageSuiteMark === true);
const heading = (page) => page.getByRole('heading').first().textContent();

// The header's back link (React Navigation's HeaderBackButton): the visible link at the top of the screen, and
// whether its chevron is drawn mirrored (scaleX(-1)).
async function backLink(page) {
  return page.evaluate(() => {
    for (const el of document.querySelectorAll('[role="link"], a')) {
      if (!el.checkVisibility()) continue;
      const r = el.getBoundingClientRect();
      if (r.top > 80 || r.height > 60 || !r.width || el.textContent.trim()) continue;
      const mirrored = [el, ...el.querySelectorAll('*')].some((c) => {
        const t = getComputedStyle(c).transform;
        return t && t !== 'none' && new DOMMatrixReadOnly(t).a < 0;
      });
      el.setAttribute('data-e2e-back', '1');
      return { x: r.x, width: r.width, mirrored, vw: document.documentElement.clientWidth };
    }
    return null;
  });
}
// The back chevron points the way the language reads: left and on the left in ltr, right and on the right in rtl.
async function expectBack(page, dir) {
  const b = await backLink(page);
  expect(b, 'no back link in the header');
  const right = b.x + b.width / 2 > b.vw / 2;
  expect(b.mirrored === (dir === 'rtl'), `the back chevron points ${b.mirrored ? 'right' : 'left'} in ${dir}`);
  expect(right === (dir === 'rtl'), `the back link sits on the ${right ? 'right' : 'left'} in ${dir}`);
  return `chevron ${b.mirrored ? 'right' : 'left'}`;
}
// The wide window's sidebar (the tab bar beside the screens) sits on the language's starting side.
async function expectSidebar(page, dir) {
  await page.locator('a[role="tab"]').first().waitFor({ timeout: 10000 });
  const g = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('a[role="tab"]')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect());
    return { n: tabs.length, left: Math.min(...tabs.map((r) => r.left)), right: Math.max(...tabs.map((r) => r.right)), vw: document.documentElement.clientWidth };
  });
  expect(g.n > 0, 'no sidebar');
  const side = g.right <= g.vw / 2 ? 'left' : g.left >= g.vw / 2 ? 'right' : 'middle';
  expect(side === (dir === 'rtl' ? 'right' : 'left'), `the sidebar sits on the ${side} in ${dir} (${Math.round(g.left)} to ${Math.round(g.right)} of ${g.vw})`);
  return `sidebar ${side}`;
}
// A move inside the app, as the browser's back and forward buttons make: no reload.
async function goInApp(page, to) {
  await page.evaluate((p) => {
    window.history.pushState(null, '', p);
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  }, to);
  await page.waitForURL((u) => u.pathname === to, { timeout: 10000 });
}
const sends = (calls) => calls.filter((c) => c.fn === 'set_my_language');

// Each row of the picker's All languages: its language mark and direction, the sides of what follows its names
// (the badge and the check mark), and how far each name's words start from the row's start edge.
function pickerRows(page, dir) {
  return page.evaluate((d) => {
    const out = [];
    for (const row of document.querySelectorAll('[data-testid="language-all"] [role="radio"]')) {
      const code = row.dataset.testid.replace(/^language-/, '');
      const r = row.getBoundingClientRect();
      const [text, ...after] = row.firstElementChild.children;
      const t = text.getBoundingClientRect();
      // The own name, first: its language mark is on it or on what it holds.
      const own = text.firstElementChild;
      const mark = own.querySelector('[lang]') ?? (own.hasAttribute('lang') ? own : null);
      const names = [...text.children].map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const w = range.getBoundingClientRect();
        return { words: el.textContent, start: Math.round(d === 'rtl' ? r.right - w.right : w.left - r.left) };
      });
      out.push({
        code,
        lang: row.getAttribute('lang'),
        ownLang: mark?.getAttribute('lang') ?? null,
        dir: getComputedStyle(row).direction,
        // What follows the names sits after them in the page's direction.
        afterEnd: after.every((el) => {
          const a = el.getBoundingClientRect();
          return d === 'rtl' ? a.right <= t.left + 1 : a.left >= t.right - 1;
        }),
        names,
      });
    }
    return out;
  }, dir);
}

// The cases of one app in one locale.
async function appCases(browser, app, origin, { locale: L, failures, log }) {
  const who = WHO[app];
  const other = otherLanguage(L);
  const ctx = { app, locale: L, failures, log };

  // The gate, switching on it, and a reload before and after Continue.
  {
    const s = await session(browser, origin, { ...ctx, label: 'gate', languages: browserLanguages(L) });
    try {
      let before = '';
      await s.step('shows', async () => {
        await s.page.goto(new URL('/', origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        expect(path(s.page) === '/language', `the start opened ${path(s.page)}, not the gate`);
        const h = await html(s.page);
        expect(h.lang === L && h.dir === dirOf(L), `the gate is in ${h.lang} ${h.dir}, not ${L} ${dirOf(L)}`);
        const first = await firstSuggested(s.page);
        expect(first === `language-suggested-${L}`, `Suggested starts with ${first}, not ${L}`);
        expect(await checked(s.page, `language-suggested-${L}`), `${L} is not selected in Suggested`);
        expect(await checked(s.page, `language-${L}`), `${L} is not selected in All languages`);
        before = await heading(s.page);
        return `${L} selected`;
      });
      await s.step('switch', async () => {
        await mark(s.page);
        await s.page.locator(`[data-testid="language-${other}"]`).click();
        await waitLang(s.page, other);
        expect(await marked(s.page), 'the page reloaded');
        expect((await html(s.page)).dir === dirOf(other), `the direction is not ${dirOf(other)}`);
        expect(await checked(s.page, `language-${other}`), `${other} is not selected after choosing it`);
        expect(!(await checked(s.page, `language-${L}`)), `${L} is still selected`);
        const after = await heading(s.page);
        expect(after !== before, `the title stayed "${after}"`);
        expect(path(s.page) === '/language', 'the gate closed before Continue');
        return `${L} to ${other} at once`;
      });
      await s.step('reload before Continue', async () => {
        await s.page.reload();
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await waitLang(s.page, other);
        expect(await checked(s.page, `language-${other}`), `${other} is not selected after the reload`);
        return `${other} kept, gate open`;
      });
      await s.step('continue', async () => {
        await s.page.locator('[data-testid="language-continue"]').click();
        await s.page.locator('[data-testid="language-continue"]').waitFor({ state: 'detached', timeout: 10000 });
        expect(path(s.page) !== '/language', 'the gate is still open');
        const saved = await s.page.evaluate(() => JSON.parse(localStorage.getItem('voltrix.language') ?? 'null'));
        expect(saved?.locale === other && saved?.chosenAt, `voltrix.language is ${JSON.stringify(saved)}`);
        return `saved ${other}`;
      });
      await s.step('reload after Continue', async () => {
        await s.page.reload();
        await waitReady(s.page, s.fake);
        await waitLang(s.page, other);
        expect(!(await s.page.locator('[data-testid="language-continue"]').count()), 'the gate came back');
        expect(path(s.page) !== '/language', 'the gate came back');
        return `${other}, no gate`;
      });
    } finally {
      await s.close();
    }
  }

  // The gate's rows keep the page's direction. Each row is marked with its language so that a browser reads its
  // name with the right voice (design-worldwide 2.2), but every row lays out like the others: the check mark and the
  // badge at the end, both names starting at the start, a language of the other direction (mirrorOf) included.
  {
    const s = await session(browser, origin, { ...ctx, label: 'rows', languages: browserLanguages(L) });
    try {
      await s.step('sides', async () => {
        await s.page.goto(new URL('/', origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await waitReady(s.page, s.fake);
        const dir = (await html(s.page)).dir;
        expect(dir === dirOf(L), `the gate is ${dir}, not ${dirOf(L)}`);
        const rows = await pickerRows(s.page, dir);
        expect(rows.some((r) => r.code === mirrorOf(L)), `no ${mirrorOf(L)} row in All languages`);
        const starts = [];
        for (const r of rows) {
          expect(r.lang === r.code && r.ownLang === r.code, `the ${r.code} row is marked ${r.lang}, its name ${r.ownLang}`);
          expect(r.dir === dir, `the ${r.code} row lays out ${r.dir} in a ${dir} page`);
          expect(r.afterEnd, `the ${r.code} row's check mark or badge is not after its names in ${dir}`);
          for (const n of r.names) starts.push({ code: r.code, ...n });
        }
        const first = Math.min(...starts.map((n) => n.start));
        const off = starts.find((n) => n.start - first > 4);
        expect(!off, off && `"${off.words}" (${off.code}) starts ${off.start} px from the row's start, the others ${first}`);
        return `${rows.length} rows ${dir}, names from ${first} px`;
      });
    } finally {
      await s.close();
    }
  }

  // Settings › Language.
  {
    const s = await session(browser, origin, { ...ctx, label: 'settings', as: who.email, storage: languageSaved(L) });
    try {
      await s.step('opens', async () => {
        await s.page.goto(new URL('/settings', origin).href);
        const row = s.page.locator('[data-testid="settings-language"]');
        await row.waitFor({ timeout: 10000 });
        await row.click();
        await s.page.waitForURL((u) => u.pathname === '/settings/language', { timeout: 10000 });
        expect(await checked(s.page, `language-${L}`), `${L} is not selected on the Language page`);
        return 'Language page';
      });
      await s.step('switch', async () => {
        await mark(s.page);
        await s.page.locator(`[data-testid="language-${other}"]`).click();
        await waitLang(s.page, other);
        expect(await marked(s.page), 'the page reloaded');
        await s.page.locator(`[data-testid="language-${other}"]`).waitFor({ timeout: 10000 });
        expect(path(s.page) === '/settings/language', `the Language page closed (${path(s.page)})`);
        expect(await checked(s.page, `language-${other}`), `${other} is not selected after choosing it`);
        return `${other} at once`;
      });
      await s.step('sent', async () => {
        const sent = sends(s.calls);
        const pseudo = sent.filter((c) => PSEUDO.includes(c.args?.p_locale));
        expect(!pseudo.length, `a pseudo-locale was sent: ${JSON.stringify(pseudo[0]?.args)}`);
        if (PSEUDO.includes(other)) return 'nothing sent (pseudo-locale)';
        expect(sent.some((c) => c.args?.p_locale === other), `set_my_language was not called with ${other}`);
        const row = s.fake.db.rows('profiles').find((p) => p.id === who.id);
        expect(row?.locale === other, `the account holds ${row?.locale}, not ${other}`);
        return `account ${other}`;
      });
      await s.step('reload', async () => {
        await s.page.reload();
        await waitReady(s.page, s.fake);
        await waitLang(s.page, other);
        expect(path(s.page) === '/settings/language', `the reload opened ${path(s.page)}`);
        expect(await checked(s.page, `language-${other}`), `${other} is not selected after the reload`);
        return `${other} kept`;
      });
    } finally {
      await s.close();
    }
  }

  // Mirroring at once on a wide window, and back.
  {
    const to = mirrorOf(L);
    const s = await session(browser, origin, { ...ctx, label: 'mirror', as: who.email, storage: languageSaved(L), width: 1280 });
    try {
      await s.step('start', async () => {
        await s.page.goto(new URL('/', origin).href);
        return expectSidebar(s.page, dirOf(L));
      });
      await s.step('language page', async () => {
        await mark(s.page);
        await goInApp(s.page, '/settings/language');
        await s.page.locator(`[data-testid="language-${to}"]`).waitFor({ timeout: 10000 });
        return expectBack(s.page, dirOf(L));
      });
      await s.step(`to ${to}`, async () => {
        await s.page.locator(`[data-testid="language-${to}"]`).click();
        await waitLang(s.page, to);
        expect((await html(s.page)).dir === dirOf(to), `the direction is not ${dirOf(to)}`);
        expect(await marked(s.page), 'the page reloaded');
        await s.page.locator(`[data-testid="language-${to}"]`).waitFor({ timeout: 10000 });
        return expectBack(s.page, dirOf(to));
      });
      await s.step('sidebar', async () => {
        await s.page.locator('[data-e2e-back]').click();
        await s.page.waitForURL((u) => u.pathname === '/', { timeout: 10000 });
        expect(await marked(s.page), 'the page reloaded');
        return expectSidebar(s.page, dirOf(to));
      });
      await s.step(`back to ${L}`, async () => {
        await goInApp(s.page, '/settings/language');
        await s.page.locator(`[data-testid="language-${L}"]`).click();
        await waitLang(s.page, L);
        expect((await html(s.page)).dir === dirOf(L), `the direction is not ${dirOf(L)}`);
        expect(await marked(s.page), 'the page reloaded');
        await s.page.locator(`[data-testid="language-${L}"]`).waitFor({ timeout: 10000 });
        return expectBack(s.page, dirOf(L));
      });
      await s.step('sidebar again', async () => {
        await s.page.locator('[data-e2e-back]').click();
        await s.page.waitForURL((u) => u.pathname === '/', { timeout: 10000 });
        expect(await marked(s.page), 'the page reloaded');
        return expectSidebar(s.page, dirOf(L));
      });
    } finally {
      await s.close();
    }
  }

  // A database without the language columns (42703): sign in through the form.
  {
    const s = await session(browser, origin, { ...ctx, label: '42703', storage: languageSaved(L), hooks: noLanguageColumns });
    try {
      await s.step('sign in', async () => {
        await s.page.goto(new URL('/sign-in', origin).href);
        await s.page.locator('input[type="email"]').waitFor({ timeout: 10000 });
        await s.page.locator('input[type="email"]').fill(who.email);
        await s.page.locator('input[type="password"]').fill('password');
        const token = s.page.waitForResponse((r) => r.url().includes('/auth/v1/token?grant_type=password'), { timeout: 10000 });
        await s.page.locator('input[type="password"]').press('Enter');
        const res = await token;
        expect(res.status() === 200, `sign-in answered ${res.status()}`);
        await s.page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15000 });
      });
      await s.step('app', async () => {
        await s.page.locator('a[role="tab"]').first().waitFor({ timeout: 10000 });
        const reads = s.fake.requests.filter((r) => r.method === 'GET' && r.path.startsWith('/rest/v1/profiles?') && /select=[^&]*terms_version/.test(decodeURIComponent(r.path)));
        const refused = reads.filter((r) => /[=,]locale[,&]/.test(decodeURIComponent(r.path)) && r.status === 400);
        const today = reads.filter((r) => !/[=,]locale[,&]/.test(decodeURIComponent(r.path)) && r.status === 200);
        expect(refused.length, 'the profile was never read with the language columns');
        expect(today.length, "the profile was never read with today's columns and the Terms columns");
        expect(!sends(s.calls).length, 'set_my_language was called on a database without the language columns');
        await waitLang(s.page, L);
        return "today's profile, Terms columns, nothing sent";
      });
    } finally {
      await s.close();
    }
  }

  // Voltrix: a trainer's invite naming a language this build does not list. The gate keeps the browser's language
  // (never another one in the invite's place), and a row picked with the invite pending stays.
  if (app === 'client') {
    const s = await session(browser, origin, { ...ctx, label: 'invite', languages: browserLanguages(L) });
    try {
      await s.step(`/i/${INVITE}?l=af`, async () => {
        await s.page.goto(new URL(`/i/${INVITE}?l=af`, origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await stays(s.page, s.fake, L);
        expect((await html(s.page)).dir === dirOf(L), `the direction is not ${dirOf(L)}`);
        expect(await checked(s.page, `language-${L}`), `${L} is not selected`);
        expect(!(await s.page.locator('[data-testid="language-suggested-af"]').count()), 'Afrikaans is suggested in a build without it');
        return `${L} selected`;
      });
      await s.step('pick another', async () => {
        await s.page.locator(`[data-testid="language-${other}"]`).click();
        await waitLang(s.page, other);
        await stays(s.page, s.fake, other);
        expect(await checked(s.page, `language-${other}`), `${other} is not selected after choosing it`);
        return `${other} at once`;
      });
      await s.step('reload', async () => {
        await s.page.reload();
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await stays(s.page, s.fake, other);
        expect(await checked(s.page, `language-${other}`), `${other} is not selected after the reload`);
        return `${other} kept`;
      });
    } finally {
      await s.close();
    }
  }
}

// ---------- Afrikaans listed (Voltrix) ----------

// Test-only Afrikaans for the language texts, so a build lists the language (EXPO_PUBLIC_I18N_ALL lists every
// language with a translation). Never committed: written into a git worktree in e2e/.cache.
const AF = {
  picker: {
    title: 'Kies jou taal',
    suggested: 'Voorgestel',
    all: 'Alle tale',
    search: 'Soek tale',
    none: 'Geen taal pas by “{query}” nie.',
    machine: 'Deur masjien gemaak',
    rowLabel: '{own}, {name}',
    continue: 'Gaan voort',
    later: 'Jy kan dit later in Instellings verander.',
  },
  offer: {
    question: 'Gebruik {app, select, coach {Voltrix Coach} other {Voltrix}} in Afrikaans?',
    switch: 'Skakel oor',
    keep: 'Hou Engels',
  },
  settings: {
    row: 'Taal',
    title: 'Taal',
    machine: "Dele van hierdie vertaling is deur 'n masjien gemaak. As iets verkeerd lees, <link>laat weet ons</link>.",
  },
  start: {
    restart: 'Maak {app, select, coach {Voltrix Coach} other {Voltrix}} toe en maak dit weer oop om klaar oor te skakel',
    restartSaved: 'Jou taal is gestoor.',
  },
};

function git(args, cwd = REPO) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`);
  return r.stdout;
}

// This checkout as it is (committed or not) in e2e/.cache/language-af, with the Afrikaans texts added.
function afCheckout(app) {
  const dir = join(CACHE, 'language-af');
  const remove = () => {
    spawnSync('git', ['worktree', 'remove', '--force', dir], { cwd: REPO });
    rmSync(dir, { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: REPO });
  };
  remove();
  mkdirSync(CACHE, { recursive: true });
  git(['worktree', 'add', '--detach', dir, 'HEAD']);
  try {
    const scope = [`apps/${app}`, 'i18n'];
    const changed = git(['ls-files', '-z', '--modified', '--others', '--exclude-standard', '--', ...scope]).split('\0').filter(Boolean);
    for (const f of changed) {
      if (!existsSync(join(REPO, f))) continue;
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      copyFileSync(join(REPO, f), join(dir, f));
    }
    for (const f of git(['ls-files', '-z', '--deleted', '--', ...scope]).split('\0').filter(Boolean)) rmSync(join(dir, f), { force: true });
    for (const [area, texts] of Object.entries(AF)) {
      const english = JSON.parse(readFileSync(join(REPO, 'i18n', 'en', 'language', `${area}.json`), 'utf8'));
      const out = {};
      for (const [key, t] of Object.entries(texts)) {
        const h = createHash('sha256').update(english[key].text, 'utf8').digest('hex').slice(0, 8);
        out[key] = { t, h, by: 'review' };
      }
      mkdirSync(join(dir, 'i18n', 'tr', 'af', 'language'), { recursive: true });
      writeFileSync(join(dir, 'i18n', 'tr', 'af', 'language', `${area}.json`), `${JSON.stringify(out, null, 2)}\n`);
    }
    // A real folder of hard links (Metro needs one): no second copy on disk.
    const r = spawnSync('cp', ['-al', join(appDir(app), 'node_modules'), join(appDir(app, dir), 'node_modules')], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`could not link node_modules into ${dir}`);
  } catch (e) {
    remove();
    throw e;
  }
  return { dir, remove };
}

async function afCases(browser, origin, { failures, log }) {
  const app = 'client';
  const ctx = { app, locale: 'af', failures, log };
  // A trainer's invite naming Afrikaans, on a browser in English.
  {
    const s = await session(browser, origin, { ...ctx, label: 'invite' });
    try {
      await s.step(`/i/${INVITE}?l=af`, async () => {
        await s.page.goto(new URL(`/i/${INVITE}?l=af`, origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await s.page.locator('[data-testid="language-suggested-af"]').waitFor({ timeout: 10000 });
        const first = await firstSuggested(s.page);
        expect(first === 'language-suggested-af', `Suggested starts with ${first}, not af`);
        expect(await s.page.locator('[data-testid="language-suggested-en"]').count(), "the browser's English is not in Suggested");
        await waitLang(s.page, 'af');
        expect(await checked(s.page, 'language-suggested-af'), 'af is not selected');
        const title = await heading(s.page);
        expect(title === AF.picker.title, `the gate's title is "${title}"`);
        return 'af first and selected';
      });
      await s.step('continue', async () => {
        await s.page.locator('[data-testid="language-continue"]').click();
        await s.page.locator('[data-testid="language-continue"]').waitFor({ state: 'detached', timeout: 10000 });
        await waitLang(s.page, 'af');
        const saved = await s.page.evaluate(() => JSON.parse(localStorage.getItem('voltrix.language') ?? 'null'));
        expect(saved?.locale === 'af' && saved?.chosenAt, `voltrix.language is ${JSON.stringify(saved)}`);
        return 'saved af';
      });
    } finally {
      await s.close();
    }
  }
  // The same invite, and the person picks another row: it switches at once and stays, after a reload too, with the
  // invite still pending (Afrikaans first in Suggested).
  {
    const s = await session(browser, origin, { ...ctx, label: 'invite, another row' });
    try {
      await s.step(`/i/${INVITE}?l=af`, async () => {
        await s.page.goto(new URL(`/i/${INVITE}?l=af`, origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await waitLang(s.page, 'af');
        return 'af selected';
      });
      for (const code of ['en-XA', 'en']) {
        await s.step(`pick ${code}`, async () => {
          await s.page.locator(`[data-testid="language-${code}"]`).click();
          await waitLang(s.page, code);
          await stays(s.page, s.fake, code);
          expect(await checked(s.page, `language-${code}`), `${code} is not selected after choosing it`);
          return `${code} at once`;
        });
      }
      await s.step('reload', async () => {
        await s.page.reload();
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await stays(s.page, s.fake, 'en');
        expect(await checked(s.page, 'language-en'), 'en is not selected after the reload');
        const first = await firstSuggested(s.page);
        expect(first === 'language-suggested-af', `Suggested starts with ${first}, not af`);
        return 'en kept, af still first';
      });
      await s.step('continue', async () => {
        await s.page.locator('[data-testid="language-continue"]').click();
        await s.page.locator('[data-testid="language-continue"]').waitFor({ state: 'detached', timeout: 10000 });
        await stays(s.page, s.fake, 'en');
        const saved = await s.page.evaluate(() => JSON.parse(localStorage.getItem('voltrix.language') ?? 'null'));
        expect(saved?.locale === 'en' && saved?.chosenAt, `voltrix.language is ${JSON.stringify(saved)}`);
        return 'saved en';
      });
    } finally {
      await s.close();
    }
  }
  // A test build's ?locale= switch wins over the invite's language: the language-invite state of a sweep.
  for (const code of PSEUDO) {
    const s = await session(browser, origin, { ...ctx, label: `invite, ?locale=${code}` });
    try {
      await s.step(`/i/${INVITE}?l=af&locale=${code}`, async () => {
        await s.page.goto(new URL(`/i/${INVITE}?l=af&locale=${code}`, origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await stays(s.page, s.fake, code);
        expect((await html(s.page)).dir === dirOf(code), `the direction is not ${dirOf(code)}`);
        expect(await checked(s.page, `language-${code}`), `${code} is not selected`);
        const first = await firstSuggested(s.page);
        expect(first === 'language-suggested-af', `Suggested starts with ${first}, not af`);
        return `${code} ${dirOf(code)}, af first`;
      });
    } finally {
      await s.close();
    }
  }
  // The invite's language fails to load: the gate stays in English, says so, and asks for it once (no loop).
  {
    const s = await session(browser, origin, { ...ctx, label: 'invite, af fails', hooks: { expectConsole: [/status of 503/] } });
    let loads = 0;
    await s.page.route('**/bundles/af.*.i18n', (route) => {
      loads += 1;
      return route.fulfill({ status: 503, body: '' });
    });
    try {
      await s.step(`/i/${INVITE}?l=af`, async () => {
        await s.page.goto(new URL(`/i/${INVITE}?l=af`, origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        await s.page.getByText(/Couldn’t load .*Afrikaans.*Showing English\./).first().waitFor({ timeout: 10000 });
        await stays(s.page, s.fake, 'en');
        await s.page.waitForTimeout(1000);
        expect(loads === 1, `the Afrikaans bundle was asked for ${loads} times`);
        expect(await checked(s.page, 'language-en'), 'en is not selected');
        return 'en, said once, one load';
      });
    } finally {
      await s.close();
    }
  }
  // A browser set to Afrikaans.
  {
    const s = await session(browser, origin, { ...ctx, label: 'browser', languages: ['af-ZA', 'en-ZA'] });
    try {
      await s.step('gate', async () => {
        await s.page.goto(new URL('/', origin).href);
        await s.page.locator('[data-testid="language-continue"]').waitFor({ timeout: 10000 });
        const first = await firstSuggested(s.page);
        expect(first === 'language-suggested-af', `Suggested starts with ${first}, not af`);
        expect(await checked(s.page, 'language-suggested-af'), 'af is not selected');
        await waitLang(s.page, 'af');
        return 'af preselected';
      });
    } finally {
      await s.close();
    }
  }
  // Home's offer of the browser's language, to someone using the app in English.
  {
    const who = WHO.client;
    const s = await session(browser, origin, {
      ...ctx,
      label: 'offer',
      as: who.email,
      storage: languageSaved('en', { systemLocale: 'af-ZA' }),
      languages: ['af-ZA', 'en-ZA'],
    });
    try {
      await s.step('card', async () => {
        await s.page.goto(new URL('/', origin).href);
        const card = s.page.locator('[data-testid="language-offer"]');
        await card.waitFor({ timeout: 10000 });
        // Without the isolates around the language's name.
        const text = (await card.textContent()).replace(/[\u2066-\u2069]/g, '');
        expect(text.includes('Gebruik Voltrix in Afrikaans?'), `the card says "${text}"`);
        expect(text.includes('Use Voltrix in Afrikaans?'), `the card has no English line: "${text}"`);
        return 'asked in Afrikaans';
      });
      await s.step('switch', async () => {
        await mark(s.page);
        await s.page.locator('[data-testid="language-offer-switch"]').click();
        await waitLang(s.page, 'af');
        expect(await marked(s.page), 'the page reloaded');
        await s.page.locator('[data-testid="language-offer"]').waitFor({ state: 'detached', timeout: 10000 });
        expect(sends(s.calls).some((c) => c.args?.p_locale === 'af'), 'set_my_language was not called with af');
        return 'af at once';
      });
      await s.step('reload', async () => {
        await s.page.reload();
        await waitReady(s.page, s.fake);
        await waitLang(s.page, 'af');
        expect(!(await s.page.locator('[data-testid="language-offer"]').count()), 'the card came back');
        return 'no card';
      });
    } finally {
      await s.close();
    }
  }
}

// h: { apps, locales, known, log, verbose }.
export async function run(h) {
  const failures = [];
  const browser = await launch();
  try {
    for (const app of h.apps) {
      if (!hasLanguages(app)) {
        h.log(`  ${app}: languages not there yet (no i18n script in apps/${app}/package.json)`);
        continue;
      }
      const served = await serveApp(app, { log: h.verbose ? h.log : null });
      try {
        for (const locale of h.locales) await appCases(browser, app, served.origin, { locale, failures, log: h.log });
      } finally {
        await served.close();
      }
      if (app === 'client') {
        h.log('  client: a build with Afrikaans listed (e2e/.cache/language-af)');
        const co = afCheckout(app);
        try {
          // Built into the worktree's own cache, which goes with it: the shared e2e/.cache/export keeps only two
          // builds of each app (this checkout's and english --base's), and a third would push one of them out.
          const built = await exportApp(app, {
            repo: co.dir,
            cache: join(co.dir, 'e2e', '.cache'),
            log: h.verbose ? (s) => process.stdout.write(s) : null,
          });
          const af = await serveDir(built.dir);
          try {
            await afCases(browser, af.origin, { failures, log: h.log });
          } finally {
            await af.close();
          }
        } finally {
          co.remove();
        }
      }
    }
  } finally {
    await browser.close();
  }
  const known = failures.filter((f) => isKnown(h.known ?? [], f.app, f));
  return { ok: failures.length === known.length, failures: failures.filter((f) => !known.includes(f)), known };
}
