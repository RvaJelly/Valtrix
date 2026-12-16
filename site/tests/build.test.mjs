// What the build writes: the pages, the rules Cloudflare Pages reads, the App Links files only once the apps'
// IDs exist, the list of what is still missing, and pages that keep to the site's promises (no inline code,
// nothing loaded from anywhere else, no em-dashes, only Voltrix email addresses).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { TEST_KEY, parseConfig } from '../lib/config.mjs';
import { headersFor, parseHeaders, parseRedirects, startServer } from '../lib/serve.mjs';
import { SITE, buildTo, configWith, textOf } from './helpers.mjs';

const site = buildTo();
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
const htmlFiles = site.files.filter((f) => f.endsWith('.html'));

describe('the default build (no store IDs yet)', () => {
  test('writes every page, the language files and the Pages rules', () => {
    for (const f of [
      'index.html',
      'terms.html',
      'privacy.html',
      'health-and-safety.html',
      'community-rules.html',
      'support.html',
      'delete-account.html',
      '404.html',
      'i/index.html',
      'i/l/index.json',
      'i/l/en.json',
      'i/l/af.json',
      'i/l/ar.json',
      '_headers',
      '_redirects',
      'robots.txt',
      'sitemap.xml',
      'fonts/OFL-Inter.txt',
      'fonts/OFL-ChakraPetch.txt',
    ]) {
      assert.ok(site.files.includes(f), `${f} is missing`);
    }
    assert.deepEqual(site.pages, [
      '/',
      '/terms',
      '/privacy',
      '/health-and-safety',
      '/community-rules',
      '/support',
      '/delete-account',
    ]);
  });

  test('writes no App Links files while the IDs are missing', () => {
    assert.equal(
      site.files.some((f) => f.startsWith('.well-known/')),
      false,
    );
    assert.equal(existsSync(join(site.out, '.well-known')), false);
  });

  test('lists everything still missing before launch', () => {
    const all = site.warnings.join('\n');
    for (const words of [
      'business.address is empty',
      'business.phone is empty',
      'Voltrix Coach: no Google Play link',
      'Voltrix Coach: no App Store ID',
      'Voltrix: no Google Play link',
      'Voltrix: no App Store ID',
      'no assetlinks.json',
      'no apple-app-site-association',
      'opensInviteLinks is false',
    ]) {
      assert.ok(all.includes(words), `no warning about "${words}"`);
    }
    // The business email is filled in (hello@getvoltrix.app, since 16 December 2026), so it is not on the list.
    assert.ok(!all.includes('business.email'), 'the email is no longer missing');
    assert.ok(!all.includes('Email:'));
    // With the web app's address set, invite links send iPhone visitors there; the home page still says "on its way".
    assert.ok(
      all.includes(
        'Voltrix: no App Store ID yet, so the home page says "on its way" on iPhone, and invite links send iPhone visitors to the web app.',
      ),
    );
    assert.ok(all.includes('Voltrix Coach: no App Store ID yet, so the home page says "on its way" on iPhone.'));
  });

  test('shows the business email as a link on every page that gives it, and no "coming soon" note for it', () => {
    for (const f of ['index.html', 'support.html', 'delete-account.html', 'terms.html', 'privacy.html']) {
      const page = site.read(f);
      assert.ok(page.includes('href="mailto:hello@getvoltrix.app'), f);
      assert.ok(!textOf(page).includes('email address will be shown here'), f);
      assert.ok(!textOf(page).includes('very soon'), f);
      assert.ok(!page.includes('contact-soon'), f);
      assert.ok(!page.includes('tel:'), `${f}: no phone number yet`);
    }
    const home = site.read('index.html');
    assert.ok(home.includes('<a href="mailto:hello@getvoltrix.app">hello@getvoltrix.app</a>'), 'in the company card');
    const support = site.read('support.html');
    assert.ok(support.includes('href="mailto:hello@getvoltrix.app"'));
    assert.ok(
      site.read('delete-account.html').includes('mailto:hello@getvoltrix.app?subject=Delete%20my%20Voltrix%20account'),
    );
  });

  test('the company card ends with the address line while the registered address is withheld', () => {
    const line = 'Our registered address will be shown here before public launch.';
    for (const f of ['index.html', 'terms.html', 'privacy.html', 'support.html', 'delete-account.html']) {
      const text = textOf(site.read(f));
      assert.equal(text.split(line).length - 1, 1, `${f}: the line once, in the card`);
    }
    assert.ok(
      textOf(site.read('index.html')).includes(
        'Information Officer Ryan van Antwerp Email hello@getvoltrix.app Our registered address will be shown here before public launch.',
      ),
    );
    for (const f of ['health-and-safety.html', 'community-rules.html', '404.html']) {
      assert.ok(!textOf(site.read(f)).includes(line), `${f} has no company card`);
    }
  });

  test('both apps can be opened on the web from the home page', () => {
    const home = site.read('index.html');
    const web = [...home.matchAll(/<a class="btn btn-secondary" href="([^"]+)">Open on the web<\/a>/g)].map(
      (m) => m[1],
    );
    assert.deepEqual(web.sort(), ['https://app.getvoltrix.app', 'https://coach.getvoltrix.app']);
    // The web buttons sit beside the APK, which stays the Android download until Google Play.
    assert.ok(textOf(home).includes('Voltrix for iPhone is on its way.'));
  });

  test('--strict refuses to build while anything is missing', () => {
    assert.throws(() => buildTo({ strict: true }), /Not ready for launch/);
  });

  test('the same input builds the same files, byte for byte', () => {
    const again = buildTo();
    assert.deepEqual(again.files, site.files);
    for (const f of site.files) assert.equal(again.read(f), site.read(f), f);
  });

  test('the sitemap lists the public pages and never an invite', () => {
    const map = site.read('sitemap.xml');
    for (const p of site.pages) assert.ok(map.includes(`<loc>https://getvoltrix.app${p}</loc>`), p);
    assert.ok(!map.includes('/i/'));
    assert.ok(site.read('robots.txt').includes('Sitemap: https://getvoltrix.app/sitemap.xml'));
  });

  test('the Android download is the APK on the home page and the invite page', () => {
    const apk = 'https://github.com/RvaJelly/Valtrix/releases/latest/download/voltrix.apk';
    const coachApk = 'https://github.com/RvaJelly/Valtrix/releases/latest/download/voltrix-coach.apk';
    const home = site.read('index.html');
    assert.ok(home.includes(`href="${apk}"`));
    assert.ok(home.includes(`href="${coachApk}"`));
    assert.ok(textOf(home).includes('Voltrix isn’t on Google Play yet. Your phone may ask you to allow the install.'));
    assert.ok(textOf(home).includes('Voltrix for iPhone is on its way.'));
    assert.ok(!home.includes('apps.apple.com'));
    assert.ok(!home.includes('play.google.com'));
    const invite = site.read('i/index.html');
    assert.ok(invite.includes(`href="${apk}"`), 'the no-script line links the APK');
  });

  test('the support page’s answers say the same as the download buttons', () => {
    const text = textOf(site.read('support.html'));
    assert.ok(
      text.includes('Voltrix and Voltrix Coach aren’t on Google Play yet, so you download them from this website'),
    );
    assert.ok(text.includes('Voltrix and Voltrix Coach for iPhone are on their way.'));
    assert.ok(!text.includes('play.google.com'));
  });
});

describe('every page keeps the site’s promises', () => {
  test('every tag that opens is closed, in order (a stray closing tag drops the rest of a page out of its layout)', () => {
    const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr']);
    for (const f of htmlFiles) {
      const page = site
        .read(f)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
      const open = [];
      for (const m of page.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g)) {
        const [, closing, name, selfClosing] = m;
        const tag = name.toLowerCase();
        if (tag === '!doctype' || VOID.has(tag) || selfClosing) continue;
        if (!closing) {
          open.push(tag);
          continue;
        }
        const top = open.pop();
        assert.equal(top, tag, `${f}: </${tag}> closes <${top}> (after ${open.slice(-3).join(' > ')})`);
      }
      assert.deepEqual(open, [], `${f}: left open`);
    }
  });

  test('no inline script, inline style or event handler (the CSP allows none)', () => {
    for (const f of htmlFiles) {
      const page = site.read(f);
      assert.equal(/<script(?![^>]*\ssrc=)[^>]*>/i.test(page), false, `${f}: inline <script>`);
      assert.equal(/<style[\s>]/i.test(page), false, `${f}: <style>`);
      assert.equal(/\sstyle=/i.test(page), false, `${f}: style=`);
      assert.equal(/\son[a-z]+=/i.test(page), false, `${f}: an on...= handler`);
      assert.equal(/javascript:/i.test(page), false, `${f}: javascript: link`);
    }
  });

  test('loads nothing from anywhere else', () => {
    for (const f of htmlFiles) {
      const page = site.read(f);
      for (const m of page.matchAll(/<(link|script|img|source|iframe|video|audio)\b[^>]*>/gi)) {
        if (/rel="canonical"/.test(m[0])) continue;
        for (const a of m[0].matchAll(/\s(src|href|srcset)="([^"]*)"/gi)) {
          assert.match(a[2], /^\/(?!\/)/, `${f}: ${m[0]}`);
        }
      }
    }
    const css = site.files.filter((f) => f.endsWith('.css'));
    assert.equal(css.length, 1);
    for (const m of site.read(css[0]).matchAll(/url\(([^)]*)\)/g)) {
      assert.match(m[1], /^'\/assets\/[^']+'$/, m[0]);
    }
    assert.equal(/@import/.test(site.read(css[0])), false);
  });

  test('every file a page asks for is in the build', () => {
    for (const f of [...htmlFiles, ...site.files.filter((x) => x.endsWith('.css') || x.endsWith('.js'))]) {
      for (const m of site.read(f).matchAll(/["'(](\/assets\/[^"')\s]+)/g)) {
        assert.ok(existsSync(join(site.out, m[1])), `${f} asks for ${m[1]}`);
      }
    }
  });

  test('the page script stores nothing and talks only to this site', () => {
    const src = readFileSync(join(SITE, 'src/invite.js'), 'utf8');
    for (const word of [
      'document.cookie',
      'localStorage',
      'sessionStorage',
      'indexedDB',
      'sendBeacon',
      'XMLHttpRequest',
    ]) {
      assert.equal(src.includes(word), false, word);
    }
    for (const m of src.matchAll(/fetch\(([^)]*)\)/g)) assert.equal(m[1].trim().split(',')[0], 'url');
  });

  test('every page has one h1, a title, a description, English, and ids used once', () => {
    for (const f of htmlFiles) {
      const page = site.read(f);
      assert.equal((page.match(/<h1[\s>]/g) ?? []).length, 1, `${f}: h1`);
      assert.match(page, /<html lang="en" dir="ltr">/, f);
      assert.match(page, /<title>[^<]+ · Voltrix<\/title>|<title>Voltrix: [^<]+<\/title>/, f);
      assert.match(page, /<meta name="description" content="[^"]{20,}">/, f);
      assert.match(page, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/, f);
      const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(
        ids.filter((id, i) => ids.indexOf(id) !== i),
        [],
        `${f}: an id is used twice`,
      );
      for (const m of page.matchAll(/\s(?:aria-labelledby|for)="([^"]+)"/g)) {
        assert.ok(ids.includes(m[1]), `${f}: nothing has id ${m[1]}`);
      }
      for (const m of page.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), `${f}: #${m[1]} goes nowhere`);
      for (const m of page.matchAll(/<img\b[^>]*>/g)) assert.match(m[0], /\salt="/, `${f}: ${m[0]}`);
    }
  });

  test('no em-dashes in anything people read', () => {
    const readable = [...htmlFiles, ...site.files.filter((f) => f.startsWith('i/l/'))];
    for (const f of readable) assert.equal(site.read(f).includes('—'), false, `${f} has an em-dash`);
  });

  test('only Voltrix email addresses (and the Information Regulator’s, from the Privacy Policy)', () => {
    for (const f of site.files.filter((x) => /\.(html|json|txt|xml|js)$/.test(x) && !x.includes('/qr.'))) {
      for (const m of site.read(f).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
        assert.ok(/@getvoltrix\.app$/.test(m[0]) || m[0] === 'POPIAComplaints@inforegulator.org.za', `${f}: ${m[0]}`);
      }
      assert.equal(/gmail/i.test(site.read(f)), false, f);
    }
  });

  test('the company is named on every page', () => {
    for (const f of htmlFiles) {
      const text = textOf(site.read(f));
      assert.ok(text.includes('Voltrix (Pty) Ltd'), f);
    }
    for (const f of htmlFiles.filter((x) => x !== 'i/index.html')) {
      const text = textOf(site.read(f));
      assert.ok(text.includes('Registration number 2026/807973/07'), f);
      assert.ok(!text.includes('Registered address'), f); // the registered office is never shown
    }
  });
});

describe('the local server behaves like Cloudflare Pages', () => {
  let server;
  let base;
  before(async () => {
    const s = await startServer(site.out, 0);
    server = s.server;
    base = `http://127.0.0.1:${s.port}`;
  });
  after(() => server.close());
  const get = (path) => fetch(base + path, { redirect: 'manual' });

  test('every link between the pages lands on a page, and every #part of it exists', async () => {
    const links = new Set();
    for (const f of htmlFiles) {
      for (const m of site.read(f).matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)) links.add(m[1]);
    }
    assert.ok(links.size >= 10, [...links].join(' '));
    for (const link of links) {
      const [path, hash] = link.split('#');
      const res = await get(path || '/');
      assert.equal(res.status, 200, link);
      const body = await res.text();
      if (hash) assert.ok(body.includes(` id="${hash}"`), `${link}: no id ${hash}`);
    }
  });

  test('an invite link serves the invite page, in any form', async () => {
    const invite = site.read('i/index.html');
    for (const path of ['/i/K7QM2XJ9', '/i/k7qm-2xj9', '/i/K7QM2XJ9/', '/I/K7QM2XJ9', '/i/bad', '/i/']) {
      const res = await get(path);
      assert.equal(res.status, 200, path);
      assert.equal(await res.text(), invite, path);
      assert.equal(res.headers.get('x-robots-tag'), 'noindex', path);
      assert.equal(res.headers.get('referrer-policy'), 'no-referrer', path);
    }
  });

  test('the invite page’s own files are not swallowed by the invite rule', async () => {
    for (const f of ['i/l/en.json', 'i/l/af.json', 'i/l/ar.json', 'i/l/index.json']) {
      const res = await get(`/${f}`);
      assert.equal(res.status, 200, f);
      assert.equal(await res.text(), site.read(f), f);
      assert.equal(res.headers.get('content-type'), 'application/json');
    }
  });

  test('clean addresses, and a 404 page for the rest', async () => {
    assert.equal((await get('/terms.html')).headers.get('location'), '/terms');
    assert.equal((await get('/index.html')).headers.get('location'), '/');
    const missing = await get('/nothing-here');
    assert.equal(missing.status, 404);
    assert.ok((await missing.text()).includes('This page doesn’t exist'));
  });
});

describe('_headers and _redirects', () => {
  const headers = parseHeaders(readFileSync(join(SITE, '_headers'), 'utf8'));
  const redirects = parseRedirects(readFileSync(join(SITE, '_redirects'), 'utf8'));
  const CSP =
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests";

  test('every address gets the security headers, once', () => {
    for (const path of ['/', '/terms', '/i/K7QM2XJ9', '/i/l/af.json', '/assets/site.0123456789.css', '/404']) {
      const h = headersFor(headers, path);
      assert.equal(h.get('content-security-policy'), CSP, path);
      assert.equal(h.get('strict-transport-security'), 'max-age=31536000; includeSubDomains', path);
      assert.equal(h.get('referrer-policy'), 'no-referrer', path);
      assert.equal(h.get('x-content-type-options'), 'nosniff', path);
      assert.equal(h.get('x-frame-options'), 'DENY', path);
    }
    assert.equal(/unsafe/.test(CSP), false);
  });

  test('hashed files are kept for a year; language files for an hour; pages are not cached', () => {
    assert.equal(
      headersFor(headers, '/assets/site.0123456789.css').get('cache-control'),
      'public, max-age=31536000, immutable',
    );
    assert.equal(headersFor(headers, '/i/l/af.json').get('cache-control'), 'public, max-age=3600');
    assert.equal(headersFor(headers, '/').get('cache-control'), undefined);
    assert.equal(headersFor(headers, '/i/K7QM2XJ9').get('cache-control'), undefined);
  });

  test('pages stay on this site; the public files (like the link-preview image) may be shown elsewhere', () => {
    assert.equal(headersFor(headers, '/').get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(headersFor(headers, '/i/K7QM2XJ9').get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(headersFor(headers, '/assets/og.0123456789.jpg').get('cross-origin-resource-policy'), 'cross-origin');
  });

  test('invite links are never indexed', () => {
    assert.equal(headersFor(headers, '/i/K7QM2XJ9').get('x-robots-tag'), 'noindex');
    assert.equal(headersFor(headers, '/terms').get('x-robots-tag'), undefined);
  });

  test('the invite rule matches one code, never the page’s files', () => {
    const match = (path) => redirects.find((r) => r.re.test(path));
    for (const path of ['/i/K7QM2XJ9', '/i/k7qm-2xj9/', '/I/K7QM2XJ9', '/i/bad']) {
      const rule = match(path);
      assert.equal(rule?.to, '/i/', path);
      assert.equal(rule?.status, 200, path);
    }
    for (const path of ['/i/', '/i/l/en.json', '/i/l/index.json', '/assets/invite.0123456789.js', '/terms', '/']) {
      assert.equal(match(path), undefined, path);
    }
  });
});

describe('a build with every store ID (as at launch)', () => {
  const PLAY_FP = '14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5';
  const UPLOAD_FP = 'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89';
  const COACH_FP = '01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF';
  const full = buildTo({
    configFile: configWith((c) => {
      c.business.email = 'hello@getvoltrix.app';
      c.business.phone = '+27 53 000 0000';
      // An address for service that is not the owner's home will be filed before launch; any text stands in.
      c.business.address = 'Address for service (test value)';
      c.client.playUrl = 'https://play.google.com/store/apps/details?id=com.voltrix.client';
      c.client.appStoreId = '6700000001';
      c.client.msStoreUrl = 'https://apps.microsoft.com/detail/9NVOLTRIX000';
      c.client.playSigningSha256 = [PLAY_FP, UPLOAD_FP.toLowerCase()];
      c.client.opensInviteLinks = true;
      c.coach.playUrl = 'https://play.google.com/store/apps/details?id=com.voltrix.coach';
      c.coach.appStoreId = '6700000002';
      c.coach.playSigningSha256 = [COACH_FP];
      c.appleTeamId = 'ABCDE12345';
    }),
  });

  test('writes assetlinks.json for both apps, with their Play fingerprints', () => {
    const links = JSON.parse(full.read('.well-known/assetlinks.json'));
    assert.deepEqual(links, [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.voltrix.client',
          sha256_cert_fingerprints: [PLAY_FP, UPLOAD_FP],
        },
      },
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: 'com.voltrix.coach', sha256_cert_fingerprints: [COACH_FP] },
      },
    ]);
  });

  test('writes apple-app-site-association for the client app’s invite links', () => {
    const aasa = JSON.parse(full.read('.well-known/apple-app-site-association'));
    assert.deepEqual(aasa, {
      applinks: {
        details: [
          { appIDs: ['ABCDE12345.com.voltrix.client'], components: [{ '/': '/i/*', comment: 'Invite links' }] },
        ],
      },
    });
  });

  test('shows store buttons instead of the APK notes', () => {
    const home = full.read('index.html');
    const text = textOf(home);
    assert.ok(home.includes('href="https://play.google.com/store/apps/details?id=com.voltrix.client"'));
    assert.ok(home.includes('href="https://play.google.com/store/apps/details?id=com.voltrix.coach"'));
    assert.ok(home.includes('href="https://apps.apple.com/app/id6700000001"'));
    assert.ok(home.includes('href="https://apps.apple.com/app/id6700000002"'));
    assert.ok(home.includes('href="https://apps.microsoft.com/detail/9NVOLTRIX000"'));
    assert.ok(text.includes('No Google Play on your phone? Download the app directly'));
    assert.ok(!text.includes('isn’t on Google Play yet'));
    assert.ok(!text.includes('on its way'));
    assert.match(full.read('i/index.html'), /<meta name="apple-itunes-app" content="app-id=6700000001">/);
    const support = full.read('support.html');
    assert.ok(support.includes('href="https://play.google.com/store/apps/details?id=com.voltrix.client"'));
    assert.ok(support.includes('href="https://apps.apple.com/app/id6700000002"'));
    assert.ok(!textOf(support).includes('isn’t on Google Play yet'));
    assert.ok(!textOf(support).includes('aren’t on Google Play yet'));
    assert.ok(!textOf(support).includes('on its way'));
    assert.ok(!textOf(support).includes('on their way'));
  });

  test('shows the email address and phone number', () => {
    for (const f of ['index.html', 'support.html', 'delete-account.html', 'terms.html', 'privacy.html']) {
      const page = full.read(f);
      assert.ok(page.includes('href="mailto:hello@getvoltrix.app'), f);
      assert.ok(!textOf(page).includes('will be shown here'), f);
    }
    for (const f of ['index.html', 'support.html', 'terms.html', 'privacy.html']) {
      assert.ok(full.read(f).includes('href="tel:+27530000000"'), `${f}: the phone number can be tapped to call`);
    }
    assert.ok(
      full.read('delete-account.html').includes('mailto:hello@getvoltrix.app?subject=Delete%20my%20Voltrix%20account'),
    );
  });

  test('leaves nothing on the list: the apps carry the same Business details', () => {
    assert.deepEqual(full.warnings, []);
  });
});

describe('config.json is checked strictly', () => {
  const base = JSON.parse(readFileSync(join(SITE, 'config.json'), 'utf8'));
  const withChange = (edit) => {
    const c = structuredClone(base);
    edit(c);
    return () => parseConfig(c);
  };

  test('the shipped config is valid', () => {
    const c = parseConfig(base);
    assert.equal(c.origin, 'https://getvoltrix.app');
    assert.equal(c.business.email, 'hello@getvoltrix.app');
    assert.equal(c.business.phone, null);
    assert.equal(c.business.address, null, 'the registered office is never shown');
    assert.equal(c.client.webUrl, 'https://app.getvoltrix.app');
    assert.equal(c.coach.webUrl, 'https://coach.getvoltrix.app');
    // Nothing else is filled in yet: no store links, no App Links IDs.
    for (const app of [c.client, c.coach]) {
      assert.equal(app.playUrl, null);
      assert.equal(app.appStoreId, null);
      assert.equal(app.msStoreUrl, null);
      assert.deepEqual(app.playSigningSha256, []);
    }
    assert.equal(c.client.opensInviteLinks, false);
    assert.equal(c.appleTeamId, null);
  });

  test('never the public test key, in any case', () => {
    assert.throws(
      withChange((c) => (c.client.playSigningSha256 = [TEST_KEY])),
      /public test key/,
    );
    assert.throws(
      withChange((c) => (c.coach.playSigningSha256 = [TEST_KEY.toLowerCase()])),
      /public test key/,
    );
  });

  for (const [what, edit, why] of [
    ['a short fingerprint', (c) => (c.client.playSigningSha256 = ['AB:CD']), /not a SHA-256/],
    ['a SHA-1 fingerprint', (c) => (c.client.playSigningSha256 = [Array(20).fill('AB').join(':')]), /not a SHA-256/],
    [
      'the same fingerprint twice',
      (c) => (c.client.playSigningSha256 = [TEST_KEY.replace('FA', 'FB'), TEST_KEY.replace('FA', 'FB')]),
      /twice/,
    ],
    [
      'a Play link for another app',
      (c) => (c.client.playUrl = 'https://play.google.com/store/apps/details?id=com.voltrix.coach'),
      /must be exactly/,
    ],
    ['an address on another domain', (c) => (c.business.email = 'hello@example.com'), /@getvoltrix\.app/],
    ['a phone number with letters', (c) => (c.business.phone = 'call us'), /not a phone number/],
    ['an APK over http', (c) => (c.client.apkUrl = 'http://example.com/voltrix.apk'), /https/],
    ['an APK link that isn’t an APK', (c) => (c.client.apkUrl = 'https://example.com/voltrix.zip'), /\.apk/],
    ['an App Store ID with "id"', (c) => (c.client.appStoreId = 'id6700000001'), /App Store number/],
    ['a lower-case Team ID', (c) => (c.appleTeamId = 'abcde12345'), /Team ID/],
    [
      'a Microsoft Store link elsewhere',
      (c) => (c.client.msStoreUrl = 'https://example.com/app'),
      /apps\.microsoft\.com/,
    ],
    ['a web address ending in /', (c) => (c.client.webUrl = 'https://web.getvoltrix.app/'), /no \//],
    ['a misspelt key', (c) => (c.client.playURL = 'https://play.google.com'), /"playURL"/],
    ['a misspelt business key', (c) => (c.business.mail = 'hello@getvoltrix.app'), /"mail"/],
    ['opensInviteLinks as text', (c) => (c.client.opensInviteLinks = 'yes'), /true or false/],
    ['no company name', (c) => (c.business.name = null), /business\.name is required/],
  ]) {
    test(`refuses ${what}`, () => assert.throws(withChange(edit), why));
  }
});

test('the build output folder holds only what the build wrote', () => {
  const onDisk = files(site.out)
    .map((f) => relative(site.out, f))
    .sort();
  assert.deepEqual(onDisk, site.files);
});
