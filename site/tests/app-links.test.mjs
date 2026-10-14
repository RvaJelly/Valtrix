// The invite link from both ends (design-reach 3.4): the App Links and Universal Links files the build writes name
// the apps exactly as the apps name themselves (app.json), the client app claims exactly the links the site
// serves the invite page for (config/links.js), the coach app claims none, and the app reads the code in a link
// exactly as the invite page does.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { parseConfig } from '../lib/config.mjs';
import { parseRedirects } from '../lib/serve.mjs';
import { REPO, SITE, buildTo, configWith, loadInviteCore, loadTsModule } from './helpers.mjs';

const require = createRequire(import.meta.url);
const FP = 'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89';

// The app's settings as a build sees them: app.json run through app.config.js and config/ (links.js among them).
function appConfig(app) {
  const root = join(REPO, 'apps', app);
  const base = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
  return require(join(root, 'app.config.js'))({ config: base, projectRoot: root });
}

const config = parseConfig(JSON.parse(readFileSync(join(SITE, 'config.json'), 'utf8')));
const client = appConfig('client');
const coach = appConfig('coach');

describe('the apps and site/config.json name the same apps', () => {
  test('package names and bundle ids match app.json', () => {
    assert.equal(config.client.package, client.android.package);
    assert.equal(config.client.bundleId, client.ios.bundleIdentifier);
    assert.equal(config.coach.package, coach.android.package);
    assert.equal(config.coach.bundleId, coach.ios.bundleIdentifier);
  });

  test('with the IDs filled in, assetlinks.json and apple-app-site-association name the client app', () => {
    const full = buildTo({
      configFile: configWith((c) => {
        c.client.playSigningSha256 = [FP];
        c.appleTeamId = 'ABCDE12345';
      }),
    });
    const links = JSON.parse(full.read('.well-known/assetlinks.json'));
    assert.deepEqual(
      links.map((l) => l.target.package_name),
      [client.android.package],
    );
    const aasa = JSON.parse(full.read('.well-known/apple-app-site-association'));
    assert.deepEqual(aasa.applinks.details[0].appIDs, [`ABCDE12345.${client.ios.bundleIdentifier}`]);
    assert.deepEqual(
      aasa.applinks.details[0].components.map((c) => c['/']),
      ['/i/*'],
    );
  });
});

describe('Voltrix claims exactly the invite links', () => {
  test('the iPhone associated domain is the site', () => {
    assert.deepEqual(client.ios.associatedDomains, [`applinks:${config.domain}`]);
  });

  test('Android verifies https://<site>/i/ links, and only those', () => {
    const https = client.android.intentFilters.filter((f) => f.data?.some((d) => d.scheme === 'https'));
    assert.equal(https.length, 1);
    assert.equal(https[0].autoVerify, true);
    assert.deepEqual(https[0].action, 'VIEW');
    assert.deepEqual([...https[0].category].sort(), ['BROWSABLE', 'DEFAULT']);
    assert.deepEqual(https[0].data, [{ scheme: 'https', host: config.domain, pathPrefix: '/i/' }]);
  });

  test('the site serves the invite page at every link the app claims', () => {
    const rules = parseRedirects(readFileSync(join(SITE, '_redirects'), 'utf8'));
    const invite = rules.filter((r) => r.to === '/i/' && r.status === 200).map((r) => r.from);
    assert.ok(invite.includes('/i/:code'), invite.join(', '));
  });

  test('Voltrix Coach claims no links, and both apps know where invite links start', () => {
    assert.equal(coach.ios.associatedDomains, undefined);
    assert.equal(coach.android.intentFilters, undefined);
    for (const app of [client, coach]) {
      const base = app.extra.inviteBase;
      // null until the site is live (RYAN: config/links.js), then the site's own /i/ address.
      assert.ok(base === null || base === `https://${config.domain}/i/`, String(base));
    }
  });

  test('the other settings are kept', () => {
    assert.ok(client.plugins.length > 5);
    assert.equal(client.extra.storeBuild, false);
    assert.equal(client.scheme, 'voltrix');
  });
});

describe('the app reads a link’s code like the invite page', () => {
  const site = loadInviteCore();
  const app = loadTsModule('apps/client/src/lib/invite-code.ts');
  const samples = [
    'K7QM2XJ9',
    'k7qm-2xj9',
    'K7QM2XJ9/',
    'K7QM%202XJ9',
    'K7QM-2XJ9.',
    'K7QM-2XJ9).',
    'K7QM-2XJ9%E2%80%9D',
    'KOQM-2XJl',
    '',
    'bad',
    'K7QM',
    'K7QM2XJ9U',
    '%E0%A4%A',
    'K7QM.2XJ9',
  ];

  test('for links as people really send them', () => {
    for (const s of samples) assert.equal(app.codeFromLink(s.split('/')[0]), site.codeFromPath(`/i/${s}`), s);
  });

  test('for 20,000 random links', () => {
    const pool = [...'0123456789ABCDEFGHJKMNPQRSTVWXYZabcdeiloOIL -_.,!?)"”%/2E8'];
    let seed = 11;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 20000; i++) {
      const length = 6 + Math.floor(random() * 8);
      let s = '';
      for (let j = 0; j < length; j++) s += pool[Math.floor(random() * pool.length)];
      assert.equal(app.codeFromLink(s.split('/')[0]), site.codeFromPath(`/i/${s}`), JSON.stringify(s));
    }
  });
});
