// Tests the installable web app files in each app's public/ folder (the Microsoft Store app is made from them):
// the manifest agrees with the store listing and has what Microsoft asks for, index.html links the manifest and
// registers the service worker, the service worker leaves everything but page loads alone and answers a page load
// with no connection with its offline page, in English or in the language the app posted to it, and the deploy
// workflow serves the language bundles as JSON.
//
//   node --test scripts/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const listings = JSON.parse(readFileSync(join(ROOT, 'store', 'listings', 'en.json'), 'utf8'));
const APPS = ['client', 'coach'];
const read = (app, file) => readFileSync(join(ROOT, 'apps', app, 'public', file), 'utf8');

test('manifest: the store listing name and description, standalone, colours and icons', () => {
  for (const app of APPS) {
    const manifest = JSON.parse(read(app, 'manifest.webmanifest'));
    const listing = listings.apps[app].microsoft;
    assert.equal(manifest.name, listing.title, app);
    assert.equal(manifest.short_name, listing.shortTitle, app);
    assert.equal(manifest.description, listing.shortDescription, app);
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.display, 'standalone');
    assert.deepEqual(manifest.categories, ['health', 'fitness']);
    // The colour the window and splash start in is the app's own background (index.html), so opening never flashes.
    const background = read(app, 'index.html').match(/html,\s*body\s*\{\s*background:\s*(#[0-9A-Fa-f]{6});/)[1];
    assert.equal(manifest.background_color.toUpperCase(), background.toUpperCase(), app);
    assert.equal(manifest.theme_color.toUpperCase(), background.toUpperCase(), app);
    for (const size of [192, 512])
      for (const purpose of ['any', 'maskable']) {
        const icon = manifest.icons.find((i) => i.sizes === `${size}x${size}` && i.purpose === purpose);
        assert.ok(icon, `${app}: no ${size} ${purpose} icon`);
        const png = readFileSync(join(ROOT, 'apps', app, 'public', icon.src));
        assert.equal(png.toString('latin1', 1, 4), 'PNG');
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size], icon.src);
      }
  }
});

test('index.html links the manifest and registers the service worker', () => {
  for (const app of APPS) {
    const html = read(app, 'index.html');
    assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest" \/>/);
    assert.match(html, /navigator\.serviceWorker\.register\('\/sw\.js'\)/);
    assert.ok(statSync(join(ROOT, 'apps', app, 'public', 'sw.js')).size > 0);
  }
});

// Runs sw.js the way a browser would, with just the parts of the service worker world it uses. `caches` is a small
// Cache Storage (fakeCaches), or left out as in a browser that has none.
function loadWorker(app, { fetch, caches }) {
  const listeners = {};
  const preload = { enabled: false, enable: async () => (preload.enabled = true) };
  const self = {
    addEventListener: (type, fn) => (listeners[type] = fn),
    skipWaiting: () => (self.skipped = true),
    registration: { navigationPreload: preload },
    location: new URL('https://app.getvoltrix.app/sw.js'),
  };
  vm.runInNewContext(read(app, 'sw.js'), { self, fetch, Response, console, ...(caches ? { caches } : {}) });
  return { listeners, self, preload };
}

// Cache Storage with what sw.js uses: open().put() and match() with a cacheName. `broken` makes every call fail.
function fakeCaches({ broken = false } = {}) {
  const stores = new Map();
  const fail = () => Promise.reject(new Error('The operation is insecure.'));
  return {
    stores,
    open: async (name) => {
      if (broken) return fail();
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { put: async (key, response) => void store.set(String(key), await response.text()) };
    },
    match: async (key, { cacheName } = {}) => {
      if (broken) return fail();
      const text = stores.get(cacheName)?.get(String(key));
      return text === undefined ? undefined : new Response(text);
    },
  };
}

// The app's message after a language load (src/i18n/offline.web.ts).
async function post(listeners, data, origin = 'https://app.getvoltrix.app') {
  const waits = [];
  listeners.message({ data, origin, waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
}

async function dispatchFetch(listeners, request, preloadResponse) {
  let responded = null;
  listeners.fetch({ request, preloadResponse, respondWith: (p) => (responded = p) });
  return responded && (await responded);
}

test('service worker: leaves everything but page loads alone', async () => {
  for (const app of APPS) {
    const calls = [];
    const { listeners } = loadWorker(app, { fetch: async (r) => (calls.push(r), new Response('page')) });
    for (const mode of ['cors', 'no-cors', 'same-origin']) {
      const response = await dispatchFetch(listeners, { mode, url: 'https://x.supabase.co/rest/v1/profiles' });
      assert.equal(response, null, `${app}: a ${mode} request was answered by the service worker`);
    }
    assert.equal(calls.length, 0);
  }
});

test('service worker: page loads come from the network; with no connection, the offline page', async () => {
  for (const app of APPS) {
    let online = true;
    const { listeners, self, preload } = loadWorker(app, {
      fetch: async () => {
        if (!online) throw new TypeError('Failed to fetch');
        return new Response('the app', { headers: { 'Content-Type': 'text/html' } });
      },
    });
    listeners.install({});
    assert.ok(self.skipped);
    const waits = [];
    listeners.activate({ waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    assert.ok(preload.enabled, 'navigation preload is on');

    const page = { mode: 'navigate', url: 'https://app.getvoltrix.app/' };
    assert.equal(await (await dispatchFetch(listeners, page, Promise.resolve(undefined))).text(), 'the app');
    // The browser's own early request (navigation preload) is used when there is one.
    const early = new Response('early');
    assert.equal(await dispatchFetch(listeners, page, Promise.resolve(early)), early);

    online = false;
    const offline = await dispatchFetch(listeners, page, Promise.resolve(undefined));
    assert.match(offline.headers.get('Content-Type'), /^text\/html/);
    assert.equal(offline.headers.get('Cache-Control'), 'no-store');
    const html = await offline.text();
    const name = app === 'coach' ? 'Voltrix Coach' : 'Voltrix';
    assert.match(html, /<h1>No connection<\/h1>/);
    assert.ok(html.includes(`${name} couldn’t reach the internet.`), html);
    assert.match(html, /<button type="button" onclick="location.reload\(\)">Try again<\/button>/);
    assert.match(html, /addEventListener\('online'/);
    assert.ok(!/—/.test(html), 'no long dashes');
    // A failed early request counts as no connection too.
    const failed = await dispatchFetch(listeners, page, Promise.reject(new TypeError('Failed to fetch')));
    assert.match(await failed.text(), /No connection/);
  }
});

const OFFLINE = async () => {
  throw new TypeError('Failed to fetch');
};
const PAGE = { mode: 'navigate', url: 'https://app.getvoltrix.app/' };
const offlineHtml = async (listeners) => (await dispatchFetch(listeners, PAGE, Promise.resolve(undefined))).text();
// Test words, not translations: right to left, with characters that must not become markup.
const ARABIC = {
  type: 'offline-page',
  lang: 'ar',
  dir: 'rtl',
  title: 'لا يوجد اتصال',
  body: 'تعذّر على <b>Voltrix</b> الوصول إلى الإنترنت & "حاول" مرة أخرى.',
  button: 'حاول مرة أخرى',
};

test('service worker: the offline page in the language the app posted, with its lang and dir', async () => {
  for (const app of APPS) {
    const caches = fakeCaches();
    const { listeners } = loadWorker(app, { fetch: OFFLINE, caches });
    // Nothing posted yet: English, as before, and nothing is stored by reading.
    const english = await offlineHtml(listeners);
    assert.match(english, /^<!DOCTYPE html>\n<html lang="en">\n/);
    assert.match(english, /<h1>No connection<\/h1>/);
    assert.equal(caches.stores.size, 0, 'reading the words made no cache');

    await post(listeners, ARABIC);
    const html = await offlineHtml(listeners);
    assert.match(html, /^<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n/);
    assert.ok(html.includes('<h1>لا يوجد اتصال</h1>'), html);
    assert.ok(
      html.includes('<p>تعذّر على &lt;b&gt;Voltrix&lt;/b&gt; الوصول إلى الإنترنت &amp; &quot;حاول&quot; مرة أخرى.</p>'),
      'the texts are escaped',
    );
    assert.ok(html.includes('<button type="button" onclick="location.reload()">حاول مرة أخرى</button>'));
    // The same page otherwise: theme, reload when back online, no store of anything else.
    assert.match(html, /addEventListener\('online'/);
    assert.deepEqual([...caches.stores.keys()], ['voltrix-offline-page']);
    const kept = JSON.parse([...caches.stores.get('voltrix-offline-page').values()][0]);
    assert.deepEqual(Object.keys(kept).sort(), ['body', 'button', 'dir', 'lang', 'title']);

    // A later language replaces it; a left-to-right one gets no dir attribute, like English.
    await post(listeners, { ...ARABIC, lang: 'af', dir: 'ltr', title: 'Geen verbinding', body: 'Probeer weer.', button: 'Probeer weer' });
    const af = await offlineHtml(listeners);
    assert.match(af, /^<!DOCTYPE html>\n<html lang="af">\n/);
    assert.match(af, /<h1>Geen verbinding<\/h1>/);
  }
});

test('service worker: posted words that are not the app\'s offline page change nothing', async () => {
  for (const app of APPS) {
    const caches = fakeCaches();
    const { listeners } = loadWorker(app, { fetch: OFFLINE, caches });
    for (const data of [
      null,
      'offline-page',
      { ...ARABIC, type: 'something-else' },
      { ...ARABIC, lang: 'ar"><script>alert(1)</script>' },
      { ...ARABIC, lang: '' },
      { ...ARABIC, dir: 'up' },
      { ...ARABIC, title: '' },
      { ...ARABIC, body: 42 },
      { ...ARABIC, button: 'x'.repeat(501) },
    ])
      await post(listeners, data);
    await post(listeners, ARABIC, 'https://elsewhere.example');
    assert.equal(caches.stores.size, 0);
    assert.match(await offlineHtml(listeners), /<html lang="en">[\s\S]*<h1>No connection<\/h1>/);
  }
});

test('service worker: English when Cache Storage is missing or fails', async () => {
  for (const app of APPS) {
    for (const caches of [undefined, fakeCaches({ broken: true })]) {
      const { listeners } = loadWorker(app, { fetch: OFFLINE, caches });
      if (caches) await post(listeners, ARABIC);
      assert.match(await offlineHtml(listeners), /<html lang="en">[\s\S]*<h1>No connection<\/h1>/);
    }
    // Words kept by an older worker that no longer read as words are ignored too.
    const caches = fakeCaches();
    const { listeners } = loadWorker(app, { fetch: OFFLINE, caches });
    const cache = await caches.open('voltrix-offline-page');
    await cache.put('/offline-page-words.json', new Response('{"lang":"ar","dir":"sideways"}'));
    assert.match(await offlineHtml(listeners), /<h1>No connection<\/h1>/);
  }
});

test('the app posts the offline page\'s words after each language load (offline.web.ts), the same file in both apps', () => {
  const web = (app) => readFileSync(join(ROOT, 'apps', app, 'src', 'i18n', 'offline.web.ts'), 'utf8');
  assert.equal(web('client'), web('coach'));
  const src = web('client');
  for (const key of ['shared.offline.title', 'shared.offline.body', 'shared.offline.button']) assert.ok(src.includes(`'${key}'`), key);
  assert.match(src, /type: 'offline-page'/);
  assert.match(src, /postMessage\(latest\)/);
  // The English the worker falls back to is the catalogue's.
  const en = JSON.parse(readFileSync(join(ROOT, 'i18n', 'en', 'shared', 'offline.json'), 'utf8'));
  for (const app of APPS) {
    const sw = read(app, 'sw.js');
    assert.ok(sw.includes(`title: '${en.title.text}'`), app);
    assert.ok(sw.includes(`button: '${en.button.text}'`), app);
    assert.ok(en.body.text.includes(`{Voltrix Coach} other {Voltrix}} couldn’t reach the internet.`));
    assert.ok(sw.includes('couldn’t reach the internet. Check your Wi-Fi or mobile data, then try again.`'), app);
  }
  for (const app of APPS) assert.match(read(app, 'index.html'), /sw\.js keeps only that page's words in the app's language/);
});

test('web deploy: runs for translation changes and serves the language bundles as JSON', async (t) => {
  const yamlFrom = join(ROOT, 'apps', 'coach', 'node_modules', 'yaml');
  if (!existsSync(yamlFrom)) {
    t.skip('apps/coach/node_modules is not installed (npm ci in apps/coach)');
    return;
  }
  const YAML = createRequire(join(ROOT, 'apps', 'coach', 'package.json'))('yaml');
  const workflow = YAML.parse(readFileSync(join(ROOT, '.github', 'workflows', 'web-deploy.yml'), 'utf8'));
  assert.ok(workflow.on.push.paths.includes('i18n/**'));
  for (const path of ['apps/client/**', 'apps/coach/**']) assert.ok(workflow.on.push.paths.includes(path), path);
  const steps = Object.values(workflow.jobs).flatMap((job) => job.steps ?? []);
  const step = steps.find((s) => s.name === 'Add the caching rules');
  assert.ok(step, 'the _headers step');
  const dir = mkdtempSync(join(tmpdir(), 'web-headers-'));
  let text;
  try {
    execFileSync('bash', ['-e', '-c', step.run], { cwd: dir });
    text = readFileSync(join(dir, '_headers'), 'utf8');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.match(text, /^\/assets\/src\/i18n\/generated\/bundles\/\*\n {2}Content-Type: application\/json; charset=utf-8$/m);
  // What Cloudflare Pages would send, read the way the website's own server reads _headers.
  const { headersFor, parseHeaders } = await import('../../site/lib/serve.mjs');
  const rules = parseHeaders(text);
  const bundle = headersFor(rules, '/assets/src/i18n/generated/bundles/af.4f1c2b9e0d.i18n');
  assert.equal(bundle.get('content-type'), 'application/json; charset=utf-8');
  // A language's small peek bundle (bundles/peek/, DESIGN 1.12) too.
  const peek = headersFor(rules, '/assets/src/i18n/generated/bundles/peek/af.2cb99382e9.i18n');
  assert.equal(peek.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(headersFor(rules, '/sw.js').get('cache-control'), 'no-cache');
  assert.equal(headersFor(rules, '/assets/index-abc123.js').get('content-type'), undefined);
});

// A real web build, when one is given (DESIGN 9.1): WEB_EXPORT is the folder `npx expo export --platform web` wrote
// with the harness's settings (EXPO_PUBLIC_I18N_PSEUDO=1, e2e/lib/export.mjs), and Playwright comes from
// e2e/node_modules. The app opened in ar-XB posts its offline page's words to the service worker; then, with the site
// down and the browser offline, a page load gets the offline page in those words with lang="ar-XB" and dir="rtl". In
// English, the same page left to right. Skipped without WEB_EXPORT: the store workflow runs these tests with no build.
//
//   WEB_EXPORT=<folder> PLAYWRIGHT_BROWSERS_PATH=... node --test scripts/tests/web-app.test.mjs
const WEB_EXPORT = process.env.WEB_EXPORT;
// The site goes down: it stops listening and cuts the connections still open, as a stopped server does (the app may
// be in the middle of a request; server.close() alone would wait for it).
const takeDown = (served) => {
  const closed = served.close();
  served.server.closeAllConnections();
  return closed;
};
test(
  'a web build: the offline page in the language on screen, right to left in ar-XB',
  { skip: !WEB_EXPORT && 'WEB_EXPORT is not set (a web export made with EXPO_PUBLIC_I18N_PSEUDO=1)' },
  async () => {
    assert.ok(existsSync(join(WEB_EXPORT, 'sw.js')), `${WEB_EXPORT} is a web export with the service worker`);
    const { launch } = await import('../../e2e/lib/browser.mjs');
    const { serveDir } = await import('../../e2e/lib/serve.mjs');
    const browser = await launch();
    try {
      for (const [locale, dir] of [
        ['ar-XB', 'rtl'],
        ['en', 'ltr'],
      ]) {
        const served = await serveDir(WEB_EXPORT);
        const context = await browser.newContext({ serviceWorkers: 'allow' });
        try {
          const page = await context.newPage();
          const bundles = [];
          page.on('request', (r) => {
            if (r.url().includes('/bundles/')) bundles.push(new URL(r.url()).pathname);
          });
          await page.goto(locale === 'en' ? `${served.origin}/` : `${served.origin}/?locale=${locale}`);
          // The words the worker keeps, once the app has posted them for this language.
          let words = null;
          for (let i = 0; i < 120 && words?.lang !== locale; i++) {
            await page.waitForTimeout(250);
            words = await page.evaluate(async () => {
              const r = await caches.match('/offline-page-words.json', { cacheName: 'voltrix-offline-page' });
              return r ? r.json() : null;
            });
          }
          assert.equal(words?.lang, locale, `${locale}: the app posted the offline page's words`);
          assert.equal(words.dir, dir, locale);
          if (locale !== 'en') {
            // Its bundle is served from where web-deploy.yml's _headers rule names.
            assert.ok(bundles.some((p) => /^\/assets\/src\/i18n\/generated\/bundles\/[^/]+\.i18n$/.test(p)), JSON.stringify(bundles));
            assert.notEqual(words.title, 'No connection', 'the words are the language’s, not English');
          }
          const state = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
          assert.equal(state, 'activated');

          await takeDown(served);
          await context.setOffline(true);
          await page.goto(`${served.origin}/home`);
          const shown = await page.evaluate(() => ({
            lang: document.documentElement.getAttribute('lang'),
            dir: getComputedStyle(document.documentElement).direction,
            rtl: document.documentElement.getAttribute('dir') === 'rtl',
            title: document.querySelector('h1')?.textContent,
            body: document.querySelector('p')?.textContent,
            button: document.querySelector('button')?.textContent,
          }));
          assert.deepEqual(
            shown,
            { lang: locale, dir, rtl: dir === 'rtl', title: words.title, body: words.body, button: words.button },
            locale,
          );
        } finally {
          await context.close();
          await takeDown(served);
        }
      }
    } finally {
      await browser.close();
    }
  },
);
