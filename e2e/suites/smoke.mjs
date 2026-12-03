// The smoke run (DESIGN 12.1), for each app: start signed out, pass the language gate, sign in through the form,
// reach Realtime (the inbox channel joined and the app's catch-up call that only follows SUBSCRIBED), open every tab,
// switch language, switch to ar-XB and back. Every step must be ready with a clean console and nothing loaded from
// anywhere else.
//
// The language steps need the app's languages (an `i18n` script in apps/<app>/package.json); without one they are
// reported as not there yet, never as passed. With languages, the start is the language gate (design-worldwide 2.1),
// with the browser's language (en-ZA, so English) or the run's ?locale= preselected; Continue keeps it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { layoutCheck } from '../checks/layout.mjs';
import { loadFixtures } from '../fake/server.mjs';
import { ids, people } from '../fixtures/base.mjs';
import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { isKnown, serveApp, stateUrl } from '../lib/harness.mjs';
import { appDir } from '../lib/paths.mjs';

export const name = 'smoke';

const WHO = {
  coach: { email: people.thandi, id: ids.thandi },
  client: { email: people.sipho, id: ids.sipho },
};

const hasLanguages = (app) => Boolean(JSON.parse(readFileSync(join(appDir(app), 'package.json'), 'utf8')).scripts?.i18n);

// One app's smoke run in one locale. Returns { steps, failures }.
export async function smokeApp(browser, app, origin, { locale = 'en', width = 390, log = () => {}, known = [] } = {}) {
  const who = WHO[app];
  // shared-language: set_my_language, which the app calls once a language chosen on the gate meets the account.
  const fixtures = await loadFixtures(hasLanguages(app) ? ['base', 'shared-language'] : ['base']);
  const s = await openScreen(browser, { origin, fixtures, as: null, width });
  const { page, fake, seen } = s;
  const steps = [];
  const failures = [];
  const url = (path) => stateUrl(origin, path, locale);
  // A step: run it, wait for the screen, then the console and requests since the last step must be clean.
  const step = async (label, fn) => {
    let note = '';
    try {
      note = (await fn()) ?? '';
    } catch (e) {
      failures.push({ check: 'smoke', element: label, detail: e.message.split('\n')[0] });
    }
    const ready = await waitReady(page, fake);
    if (!ready.ready) failures.push({ check: 'ready', element: label, detail: `not ready after ${ready.ms} ms` });
    const bad = (await layoutCheck(page, seen)).filter((f) => (f.check === 'console' || f.check === 'request') && !isKnown(known, app, f));
    for (const f of bad) failures.push({ ...f, element: `${label}: ${f.element}` });
    seen.console.length = 0;
    seen.errors.length = 0;
    seen.outside.length = 0;
    const path = new URL(page.url()).pathname;
    steps.push({ label, path, note });
    log(`  ${app} ${locale}: ${label} -> ${path}${note ? ` (${note})` : ''}`);
  };
  try {
    await step('start', async () => {
      await page.goto(url('/'));
    });

    if (hasLanguages(app)) {
      await step('language gate', async () => {
        const go = page.locator('[data-testid="language-continue"]');
        await go.waitFor({ timeout: 10000 });
        // The browser's language (en-ZA: English) or the run's ?locale= is the one selected.
        const want = locale;
        const row = page.locator(`[data-testid="language-suggested-${want}"], [data-testid="language-${want}"]`).first();
        await row.waitFor({ timeout: 10000 });
        if ((await row.getAttribute('aria-checked')) !== 'true') throw new Error(`${want} is not the language selected on the gate`);
        await go.click();
        await go.waitFor({ state: 'detached', timeout: 10000 });
        return `${want} kept`;
      });
    }

    await step('sign in', async () => {
      const have = page.getByRole('button', { name: 'I already have an account' });
      if (locale === 'en' && (await have.count())) await have.first().click();
      else await page.goto(url('/sign-in'));
      await page.locator('input[type="email"]').waitFor({ timeout: 10000 });
      await page.locator('input[type="email"]').fill(who.email);
      await page.locator('input[type="password"]').fill('password');
      const token = page.waitForResponse((r) => r.url().includes('/auth/v1/token?grant_type=password'), { timeout: 10000 });
      const button = page.getByRole('button', { name: 'Sign in', exact: true });
      if (locale === 'en' && (await button.count())) await button.first().click();
      else await page.locator('input[type="password"]').press('Enter');
      const res = await token;
      if (res.status() !== 200) throw new Error(`sign-in answered ${res.status()}`);
      await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15000 });
    });

    await step('realtime', async () => {
      const topic = `inbox:${who.id}`;
      const deadline = Date.now() + 10000;
      const joined = () => fake.realtime.log.some((l) => l.type === 'joined' && l.topic.endsWith(topic));
      // lib/chat-live.tsx calls my_inbox_since only from the channel's SUBSCRIBED callback.
      const caughtUp = () => fake.requests.some((r) => r.path.startsWith('/rest/v1/rpc/my_inbox_since') && r.status === 200);
      while (Date.now() < deadline && !(joined() && caughtUp())) await page.waitForTimeout(100);
      if (!joined()) throw new Error(`the ${topic} channel was never joined`);
      if (!caughtUp()) throw new Error(`${topic} joined, but the app never reached SUBSCRIBED (no my_inbox_since call)`);
      if (fake.realtime.log.some((l) => l.type === 'refused')) throw new Error('a channel was refused');
      return `${topic} SUBSCRIBED`;
    });

    const tabs = await page.locator('a[role="tab"]').evaluateAll((els) =>
      els.filter((e) => e.checkVisibility()).map((e) => ({ href: e.getAttribute('href'), text: e.textContent.trim() })),
    );
    if (!tabs.length) failures.push({ check: 'smoke', element: 'tabs', detail: 'no tab bar after signing in' });
    for (const tab of tabs) {
      await step(`tab ${tab.href}`, async () => {
        await page.locator(`a[role="tab"][href="${tab.href}"]`).first().click();
        await page.waitForURL((u) => u.pathname === tab.href, { timeout: 10000 });
      });
    }

    if (!hasLanguages(app)) {
      steps.push({ label: 'switch language', note: `not there yet: apps/${app}/package.json has no i18n script` });
      steps.push({ label: 'ar-XB and back', note: `not there yet: apps/${app}/package.json has no i18n script` });
      log(`  ${app} ${locale}: languages not there yet (no i18n script in apps/${app}/package.json)`);
    } else {
      await step('switch language', async () => {
        await page.goto(url('/settings'));
        const row = page.locator('[data-testid="settings-language"]');
        await row.waitFor({ timeout: 10000 });
        await row.click();
        await page.locator('[data-testid="language-all"]').waitFor({ timeout: 10000 });
        // Afrikaans when this build lists it (a language with translations); otherwise another language it lists.
        const af = page.locator('[data-testid="language-af"]');
        const code = (await af.count()) ? 'af' : locale === 'en' ? 'en-XA' : 'en';
        await page.locator(`[data-testid="language-${code}"]`).click();
        await page.waitForFunction((c) => document.documentElement.lang === c, code, { timeout: 10000 });
        return code;
      });
      await step('ar-XB and back', async () => {
        await page.goto(stateUrl(origin, '/', 'ar-XB'));
        await page.waitForFunction(() => document.documentElement.dir === 'rtl', null, { timeout: 10000 });
        await waitReady(page, fake);
        await page.goto(stateUrl(origin, '/', locale === 'ar-XB' ? 'en' : locale));
        await page.waitForFunction(() => document.documentElement.dir !== 'rtl', null, { timeout: 10000 });
        return 'rtl, then ltr';
      });
    }
  } finally {
    await s.context.close();
  }
  return { steps, failures };
}

// h: { apps, locales, known, log }.
export async function run(h) {
  const failures = [];
  const browser = await launch();
  try {
    for (const app of h.apps) {
      const served = await serveApp(app, { log: h.verbose ? h.log : null });
      try {
        for (const locale of h.locales) {
          const r = await smokeApp(browser, app, served.origin, { locale, log: h.log, known: h.known });
          for (const f of r.failures) failures.push({ ...f, app, locale });
        }
      } finally {
        await served.close();
      }
    }
  } finally {
    await browser.close();
  }
  return { ok: failures.length === 0, failures, known: [] };
}
