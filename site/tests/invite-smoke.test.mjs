// The invite page's script, as built (with the store links baked in front of it), run against a small fake
// page: what each phone sees, in which language, and what the buttons do. Playwright checks the real page.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import vm from 'node:vm';

import { buildTo, configWith } from './helpers.mjs';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/141.0 Safari/537.36';
const APK = 'https://github.com/RvaJelly/Valtrix/releases/latest/download/voltrix.apk';
const PLAY = 'https://play.google.com/store/apps/details?id=com.voltrix.client';

const WEB = 'https://app.getvoltrix.app';

const now = buildTo();
// Before the web app had its address (webUrl null): iPhone visitors read "on its way". Kept so that the fallback
// stays right if the web address is ever taken out of config.json.
const noWeb = buildTo({ configFile: configWith((c) => (c.client.webUrl = null)) });
const launched = buildTo({
  configFile: configWith((c) => {
    c.client.playUrl = PLAY;
    c.client.appStoreId = '6700000001';
    c.client.opensInviteLinks = true;
  }),
});

const computers = buildTo({
  configFile: configWith((c) => {
    c.client.msStoreUrl = 'https://apps.microsoft.com/detail/9NVOLTRIX000';
    c.client.webUrl = 'https://app.getvoltrix.app';
  }),
});

const scriptOf = (site) => {
  const page = site.read('i/index.html');
  const src = /<script src="([^"]+)"><\/script>/.exec(page)[1];
  return site.read(src.slice(1));
};

class FakeElement {
  constructor(id, attrs = {}) {
    this.id = id;
    this.attrs = { ...attrs };
    this.hidden = attrs.hidden ?? false;
    this.textContent = attrs.text ?? '';
    this.href = '/';
    this.value = '';
    this.className = '';
    this.children = [];
    this.listeners = {};
  }
  getAttribute(name) {
    return this.attrs[name] ?? null;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }
  addEventListener(type, fn) {
    this.listeners[type] = fn;
  }
  appendChild(child) {
    this.children.push(child);
    child.parent = this;
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((c) => c !== child);
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  select() {}
}

// Runs the built script for one visit and returns what the visitor sees.
// holdLanguages: language files answer only when release() is called, like on a slow connection.
async function visit(
  site,
  { path, ua, langs = ['en-ZA'], search = '', failLanguages = false, holdLanguages = false, clipboard = true },
) {
  const els = {};
  const el = (id, attrs) => (els[id] = new FakeElement(id, attrs));
  el('lang-pick', { hidden: true });
  el('lang');
  el('title', { 'data-t': 'title', text: 'Your trainer invited you' });
  el('lead', { 'data-t': 'lead' });
  el('code-box', { hidden: true });
  el('code');
  el('copy', { 'data-t': 'copy' });
  el('get', { hidden: true });
  el('note', { hidden: true });
  el('open', { hidden: true, 'data-t': 'open' });
  el('direct', { hidden: true, 'data-t': 'noPlay' });
  el('qr', { hidden: true });
  el('qr-code');
  el('quiet', { 'data-t': 'quiet' });
  const translated = Object.values(els).filter((e) => e.attrs['data-t']);
  const banner = new FakeElement('banner', { content: 'app-id=6700000001' });
  const root = { className: '', lang: 'en', dir: 'ltr' };
  const head = new FakeElement('head');
  const body = new FakeElement('body');
  const fetched = [];
  let copied = null;
  let navigated = null;
  let qrSource = null;
  let releaseLanguages;
  const held = new Promise((r) => (releaseLanguages = r));

  const context = {
    location: {
      pathname: path,
      search,
      host: 'getvoltrix.app',
      protocol: 'https:',
      set href(v) {
        navigated = v;
      },
    },
    navigator: {
      userAgent: ua,
      languages: langs,
      language: langs[0],
      maxTouchPoints: ua === IPAD ? 5 : 0,
      clipboard: clipboard
        ? {
            writeText: async (s) => {
              copied = s;
            },
          }
        : undefined,
    },
    document: {
      title: 'Your trainer invited you · Voltrix',
      readyState: 'complete',
      documentElement: root,
      head,
      body,
      getElementById: (id) => els[id] ?? null,
      querySelectorAll: (q) => (q === '[data-t]' ? translated : []),
      querySelector: (q) => (q === 'meta[name="apple-itunes-app"]' ? banner : null),
      createElement: (tag) => new FakeElement(tag),
      createElementNS: (ns, tag) => new FakeElement(tag, { ns }),
      execCommand: (cmd) => {
        if (cmd !== 'copy') return false;
        copied = body.children.find((c) => c.id === 'textarea')?.value ?? null;
        return true;
      },
    },
    fetch: async (url) => {
      fetched.push(url);
      if (holdLanguages) await held;
      if (failLanguages) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => JSON.parse(site.read(url.slice(1))) };
    },
    setTimeout,
    clearTimeout,
    console,
  };
  context.window = context;
  vm.createContext(context);
  // A <script> added to <head> (the QR library) runs as soon as it's added, like in a browser.
  head.appendChild = (script) => {
    qrSource = script.src;
    vm.runInContext(site.read(script.src.slice(1)), context);
    setTimeout(() => script.onload?.(), 0);
    return script;
  };
  vm.runInContext(scriptOf(site), context);
  await new Promise((r) => setTimeout(r, 30));

  const shown = (e) => (e.hidden ? null : e.href);
  return {
    els,
    root,
    fetched,
    qrSource,
    banner,
    get copied() {
      return copied;
    },
    get navigated() {
      return navigated;
    },
    // What the page shows right now.
    get code() {
      return els['code-box'].hidden ? null : els.code.textContent;
    },
    get get() {
      return shown(els.get);
    },
    get getText() {
      return els.get.textContent;
    },
    get open() {
      return shown(els.open);
    },
    get direct() {
      return shown(els.direct);
    },
    get note() {
      return els.note.hidden ? null : els.note.textContent;
    },
    get title() {
      return els.title.textContent;
    },
    get revealed() {
      return !/\bwait\b/.test(root.className);
    },
    // The browser tab's title.
    get docTitle() {
      return context.document.title;
    },
    release: async () => {
      releaseLanguages();
      await new Promise((r) => setTimeout(r, 20));
    },
    click: async (id, event = {}) => {
      let prevented = false;
      els[id].listeners.click?.({ preventDefault: () => (prevented = true), ...event });
      await new Promise((r) => setTimeout(r, 20));
      return prevented;
    },
  };
}

const af = JSON.parse(now.read('i/l/af.json'));
const ar = JSON.parse(now.read('i/l/ar.json'));
const en = JSON.parse(now.read('i/l/en.json'));

describe('today: the APK on Android, the web app on iPhone and computers', () => {
  test('Android in Afrikaans: the APK, the install note, and Open it', async () => {
    const v = await visit(now, { path: '/i/k7qm-2xj9', ua: ANDROID, langs: ['af-ZA', 'en'] });
    assert.equal(v.code, 'K7QM-2XJ9');
    assert.equal(v.get, APK);
    assert.equal(v.getText, af.getApk);
    assert.equal(v.note, af.apkNote);
    assert.equal(v.open, 'voltrix://');
    assert.equal(v.els.open.textContent, af.open);
    assert.equal(v.direct, null);
    assert.equal(v.title, af.title);
    assert.equal(v.root.lang, 'af');
    assert.equal(v.root.dir, 'ltr');
    assert.equal(v.revealed, true);
    assert.equal(v.els['lang-pick'].hidden, false);
    assert.equal(v.els.lang.value, 'af');
    assert.deepEqual(v.fetched, ['/i/l/af.json']);
  });

  test('the download button copies the code, for the app to offer after the install', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID });
    assert.equal(await v.click('get'), false, 'the download goes ahead');
    assert.equal(v.copied, 'K7QM-2XJ9');
    assert.equal(v.els.copy.textContent, en.copied);
  });

  test('Open it, before the apps open invite links: copies the code and says where to paste it', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID });
    await v.click('open');
    assert.equal(v.copied, 'K7QM-2XJ9');
    assert.equal(v.note, en.openNote);
  });

  test('iPhone: the code, and Voltrix on the web with the invite in the link', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: IPHONE, langs: ['en-GB'] });
    assert.equal(v.code, 'K7QM-2XJ9');
    assert.equal(v.get, `${WEB}/i/K7QM2XJ9`);
    assert.equal(v.getText, en.getWeb);
    assert.equal(v.getText, 'Open Voltrix on the web');
    assert.equal(v.open, null, 'no app to open on iPhone yet');
    assert.equal(v.direct, null);
    assert.equal(v.note, null, 'no "on its way" note while the web app is there');
    assert.equal(v.qrSource, null);
    assert.doesNotMatch(now.read('i/index.html'), /apple-itunes-app/, 'no App Store banner without an App Store ID');
    assert.equal(await v.click('get'), false, 'the web app opens straight away');
    assert.equal(v.copied, 'K7QM-2XJ9', 'the code is copied too, in case it is needed');
  });

  test('iPhone: a language the trainer asked for goes on to the web app', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: IPHONE, langs: ['en'], search: '?l=af' });
    assert.equal(v.get, `${WEB}/i/K7QM2XJ9?l=af`);
    assert.equal(v.getText, af.getWeb);
    const phone = await visit(now, { path: '/i/K7QM2XJ9', ua: IPHONE, langs: ['af'] });
    assert.equal(phone.get, `${WEB}/i/K7QM2XJ9`, 'a language from the phone is not passed on');
  });

  test('an iPad that says it is a Mac is still an iPhone-type device', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: IPAD });
    assert.equal(v.get, `${WEB}/i/K7QM2XJ9`);
    assert.equal(v.getText, en.getWeb);
    assert.equal(v.note, null);
    assert.equal(v.qrSource, null);
  });

  test('a computer: the code large, a QR code of this link (drawn by the vendored library), and the web app', async () => {
    const v = await visit(now, { path: '/i/KOQM-2XJl', ua: DESKTOP, langs: ['de-DE', 'fr'] });
    assert.equal(v.code, 'K0QM-2XJ1');
    assert.equal(v.root.lang, 'en');
    assert.deepEqual(v.fetched, []);
    assert.match(v.qrSource, /^\/assets\/qr\.[0-9a-f]{10}\.js$/);
    assert.equal(v.els.qr.hidden, false);
    const svg = v.els['qr-code'].firstChild;
    assert.equal(svg.id, 'svg');
    assert.equal(svg.getAttribute('aria-label'), en.qrLabel);
    const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
    assert.equal(w, h);
    assert.ok(w >= 21 + 8, `QR size ${w}`);
    const path = svg.children.find((c) => c.id === 'path').getAttribute('d');
    assert.ok(path.split('M').length > 100, 'the QR code has modules');
    assert.equal(v.get, `${WEB}/i/K0QM2XJ1`, 'no Windows app yet: the web app');
    assert.equal(v.getText, en.getWeb);
    assert.equal(v.open, null);
    assert.equal(v.note, null);
  });

  test('a Mac: the web app too, and the QR code', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: MAC });
    assert.equal(v.get, `${WEB}/i/K7QM2XJ9`);
    assert.equal(v.els.qr.hidden, false);
  });

  test('a broken link: its own message, no code, no buttons', async () => {
    for (const path of ['/i/K7QM', '/i/', '/i/K7QM2XJ9U']) {
      const v = await visit(now, { path, ua: ANDROID });
      assert.equal(v.code, null, path);
      assert.equal(v.els.lead.hidden, true, path);
      assert.equal(v.note, en.bad, path);
      assert.equal(v.title, en.badTitle, path);
      assert.equal(v.get, null, path);
      assert.equal(v.open, null, path);
      assert.equal(v.direct, null, path);
      await v.click('get');
      assert.equal(v.copied, null, path);
    }
  });

  test('copy works without the clipboard API too', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: DESKTOP, clipboard: false });
    v.els.copy.listeners.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(v.els.copy.textContent, en.copied);
  });
});

describe('without a web address: "on its way" on iPhone, the QR code alone on computers', () => {
  test('iPhone: on its way, the code still shown, nothing to download', async () => {
    const v = await visit(noWeb, { path: '/i/K7QM2XJ9', ua: IPHONE, langs: ['en-GB'] });
    assert.equal(v.code, 'K7QM-2XJ9');
    assert.equal(v.get, null);
    assert.equal(v.open, null);
    assert.equal(v.note, en.soon);
    assert.equal(
      v.note,
      'Voltrix for iPhone is on its way. Your code lasts 30 days. After that, ask your trainer for a new one.',
    );
    assert.equal(v.qrSource, null);
  });

  test('an iPad that says it is a Mac is still an iPhone-type device', async () => {
    const v = await visit(noWeb, { path: '/i/K7QM2XJ9', ua: IPAD });
    assert.equal(v.note, en.soon);
    assert.equal(v.qrSource, null);
  });

  test('a computer: the code and the QR code, no button', async () => {
    const v = await visit(noWeb, { path: '/i/K7QM2XJ9', ua: DESKTOP });
    assert.equal(v.code, 'K7QM-2XJ9');
    assert.equal(v.els.qr.hidden, false);
    assert.equal(v.get, null);
  });
});

describe('languages', () => {
  test('?l= in the link wins over the phone’s languages', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['af-ZA'], search: '?l=ar' });
    assert.equal(v.root.lang, 'ar');
    assert.equal(v.root.dir, 'rtl');
    assert.equal(v.title, ar.title);
    assert.equal(v.getText, ar.getApk);
  });

  test('an unknown ?l= falls back to the phone’s languages', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['af'], search: '?l=xx' });
    assert.equal(v.root.lang, 'af');
  });

  test('when a language file can’t be fetched, the page shows in English and still works', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['ar'], failLanguages: true });
    assert.equal(v.root.lang, 'en');
    assert.equal(v.root.dir, 'ltr');
    assert.equal(v.title, en.title);
    assert.equal(v.get, APK);
    assert.equal(v.revealed, true);
  });

  test('the browser tab’s title follows the language, and says when a link is broken', async () => {
    let v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, search: '?l=ar' });
    assert.equal(v.docTitle, `${ar.title} · Voltrix`);
    v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['af'] });
    assert.equal(v.docTitle, `${af.title} · Voltrix`);
    v = await visit(now, { path: '/i/K7QM', ua: ANDROID });
    assert.equal(v.docTitle, `${en.badTitle} · Voltrix`);
  });

  test('choosing a language with the button redraws the page in it', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['en'] });
    assert.equal(v.root.lang, 'en');
    v.els.lang.value = 'ar';
    v.els.lang.listeners.change();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(v.root.lang, 'ar');
    assert.equal(v.root.dir, 'rtl');
    assert.equal(v.els.get.textContent, ar.getApk);
    v.els.lang.value = 'en';
    v.els.lang.listeners.change();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(v.root.lang, 'en');
    assert.equal(v.root.dir, 'ltr');
    assert.equal(v.els.get.textContent, en.getApk);
  });
});

describe('a slow language file', () => {
  test('the English page, buttons and all, is ready underneath, and changes language when the file comes', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['af'], holdLanguages: true });
    assert.equal(v.revealed, false, 'hidden for a moment, so English doesn’t flash first');
    assert.equal(v.code, 'K7QM-2XJ9');
    assert.equal(v.get, APK);
    assert.equal(v.getText, en.getApk);
    assert.equal(v.note, en.apkNote);
    assert.equal(v.open, 'voltrix://');
    await v.click('get');
    assert.equal(v.copied, 'K7QM-2XJ9');
    await v.release();
    assert.equal(v.root.lang, 'af');
    assert.equal(v.getText, af.getApk);
    assert.equal(v.docTitle, `${af.title} · Voltrix`);
    assert.equal(v.revealed, true);
  });

  test('a language file that answers after a later choice is ignored', async () => {
    const v = await visit(now, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['af'], holdLanguages: true });
    v.els.lang.value = 'en';
    v.els.lang.listeners.change();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(v.root.lang, 'en');
    assert.equal(v.revealed, true);
    await v.release();
    assert.equal(v.root.lang, 'en');
    assert.equal(v.els.lang.value, 'en');
    assert.equal(v.getText, en.getApk);
    assert.equal(v.title, en.title);
  });
});

describe('at launch: the stores, and invite links that open the app', () => {
  test('Android: Google Play with the code for the app, the APK as a second way, and Open it with the code', async () => {
    const v = await visit(launched, { path: '/i/K7QM2XJ9', ua: ANDROID, search: '?l=af' });
    assert.equal(v.get, `${PLAY}&referrer=invite%3DK7QM2XJ9%26l%3Daf`);
    assert.equal(v.getText, af.getPlay);
    assert.equal(v.direct, APK);
    assert.equal(v.open, 'voltrix://i/K7QM2XJ9?l=af');
    assert.equal(v.note, null);
    await v.click('open');
    assert.equal(v.copied, null, 'the link carries the code, nothing to copy');
  });

  test('the direct download, for phones without Google Play, copies the code too', async () => {
    const v = await visit(launched, { path: '/i/K7QM2XJ9', ua: ANDROID });
    assert.equal(await v.click('direct'), false, 'the download goes ahead');
    assert.equal(v.copied, 'K7QM-2XJ9');
    assert.equal(v.els.copy.textContent, en.copied);
  });

  test('a language from the phone is not passed on (only one the trainer asked for)', async () => {
    const v = await visit(launched, { path: '/i/K7QM2XJ9', ua: ANDROID, langs: ['af'] });
    assert.equal(v.get, `${PLAY}&referrer=invite%3DK7QM2XJ9`);
    assert.equal(v.open, 'voltrix://i/K7QM2XJ9');
  });

  test('iPhone: copies the code first, then opens the App Store', async () => {
    const v = await visit(launched, { path: '/i/K7QM2XJ9', ua: IPHONE });
    assert.equal(v.get, 'https://apps.apple.com/app/id6700000001');
    assert.equal(v.note, en.iosNote);
    assert.equal(v.open, 'voltrix://i/K7QM2XJ9');
    assert.equal(await v.click('get'), true, 'the page waits for the copy');
    assert.equal(v.copied, 'K7QM-2XJ9');
    assert.equal(v.navigated, 'https://apps.apple.com/app/id6700000001');
    assert.equal(v.banner.getAttribute('content'), 'app-id=6700000001, app-argument=https://getvoltrix.app/i/K7QM2XJ9');
  });
});

describe('computers, once there is a Windows app and a web app', () => {
  test('Windows: the Microsoft Store, and the QR code for the phone', async () => {
    const v = await visit(computers, { path: '/i/K7QM2XJ9', ua: DESKTOP });
    assert.equal(v.get, 'https://apps.microsoft.com/detail/9NVOLTRIX000');
    assert.equal(v.getText, en.getMs);
    assert.equal(v.els.qr.hidden, false);
  });

  test('a Mac: never the Windows app, the web app instead', async () => {
    const v = await visit(computers, { path: '/i/K7QM2XJ9', ua: MAC });
    assert.equal(v.get, 'https://app.getvoltrix.app/i/K7QM2XJ9');
    assert.equal(v.getText, en.getWeb);
    assert.equal(v.els.qr.hidden, false);
  });
});

test('the script has the store links baked in, and nothing else of the config', () => {
  const head = scriptOf(now).split('\n')[0];
  const site = JSON.parse(head.replace(/^var VOLTRIX_SITE = /, '').replace(/;$/, ''));
  assert.deepEqual(Object.keys(site).sort(), ['client', 'en', 'languages', 'qr', 'rtl', 'strings']);
  assert.deepEqual(site.client, {
    playUrl: null,
    appStoreId: null,
    msStoreUrl: null,
    webUrl: WEB,
    apkUrl: APK,
    opensInviteLinks: false,
  });
  assert.ok(!JSON.stringify(site).includes('Registered address')); // the registered office is never shown
  assert.equal(join('/', site.strings.replace('{lang}', 'af')), '/i/l/af.json');
});
