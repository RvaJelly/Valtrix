// Tests the installable web app files in each app's public/ folder (the Microsoft Store app is made from them):
// the manifest agrees with the store listing and has what Microsoft asks for, index.html links the manifest and
// registers the service worker, and the service worker leaves everything but page loads alone and answers a page
// load with no connection with its offline page.
//
//   node --test scripts/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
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

// Runs sw.js the way a browser would, with just the parts of the service worker world it uses.
function loadWorker(app, { fetch }) {
  const listeners = {};
  const preload = { enabled: false, enable: async () => (preload.enabled = true) };
  const self = {
    addEventListener: (type, fn) => (listeners[type] = fn),
    skipWaiting: () => (self.skipped = true),
    registration: { navigationPreload: preload },
  };
  vm.runInNewContext(read(app, 'sw.js'), { self, fetch, Response, console });
  return { listeners, self, preload };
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
