// site/config.json: who runs Voltrix, and every store link and app ID the site uses. Everything that doesn't
// exist yet is null (or an empty list), and the site hides what it has no value for. This file checks the
// values strictly, so a typo fails the build instead of going live, and lists what is still missing.
import { readFileSync } from 'node:fs';

// The public Android debug key every React Native / Expo project ships with: never in assetlinks.json.
export const TEST_KEY =
  'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C';
const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

class ConfigError extends Error {}

function fail(path, message) {
  throw new ConfigError(`site/config.json: ${path} ${message}`);
}

function text(value, path, { optional = false } = {}) {
  if (value === null || value === undefined) {
    if (optional) return null;
    fail(path, 'is required.');
  }
  if (typeof value !== 'string' || !value.trim()) fail(path, 'must be text (or null while it does not exist).');
  if (value !== value.trim()) fail(path, 'has spaces at the start or end.');
  return value;
}

// A misspelt key ("playURL") would otherwise be ignored without a word: every key must be one the site reads.
function onlyKeys(value, path, keys) {
  const extra = Object.keys(value).filter((k) => !keys.includes(k));
  if (extra.length)
    fail(
      path || 'the file',
      `has ${extra.map((k) => `"${k}"`).join(', ')}, which the site doesn't know. Check the spelling.`,
    );
}

function httpsUrl(value, path, test, why) {
  const v = text(value, path, { optional: true });
  if (v === null) return null;
  let url;
  try {
    url = new URL(v);
  } catch {
    fail(path, `is not a web address: ${v}`);
  }
  if (url.protocol !== 'https:') fail(path, `must start with https:// (${v}).`);
  if (test && !test(v, url)) fail(path, `${why} (${v}).`);
  return v;
}

function readApp(raw, path, { client }) {
  if (!raw || typeof raw !== 'object') fail(path, 'is missing.');
  onlyKeys(raw, path, [
    'name',
    'package',
    'bundleId',
    'playUrl',
    'appStoreId',
    'msStoreUrl',
    'webUrl',
    'apkUrl',
    'playSigningSha256',
    ...(client ? ['opensInviteLinks'] : []),
  ]);
  const pkg = text(raw.package, `${path}.package`);
  if (!PACKAGE.test(pkg)) fail(`${path}.package`, `is not an Android package name (${pkg}).`);
  const bundleId = text(raw.bundleId, `${path}.bundleId`);
  if (!PACKAGE.test(bundleId.toLowerCase())) fail(`${path}.bundleId`, `is not an iPhone bundle ID (${bundleId}).`);
  const playPage = `https://play.google.com/store/apps/details?id=${pkg}`;
  const fingerprints = raw.playSigningSha256 ?? [];
  if (!Array.isArray(fingerprints)) fail(`${path}.playSigningSha256`, 'must be a list (empty until Play exists).');
  const sha = fingerprints.map((f, i) => {
    const fp = text(f, `${path}.playSigningSha256[${i}]`).toUpperCase();
    if (!FINGERPRINT.test(fp)) fail(`${path}.playSigningSha256[${i}]`, `is not a SHA-256 fingerprint (${f}).`);
    if (fp === TEST_KEY) fail(`${path}.playSigningSha256[${i}]`, 'is the public test key, which must never be listed.');
    return fp;
  });
  if (new Set(sha).size !== sha.length) fail(`${path}.playSigningSha256`, 'lists the same fingerprint twice.');
  const appStoreId = raw.appStoreId === null || raw.appStoreId === undefined ? null : String(raw.appStoreId);
  if (appStoreId !== null && !/^[0-9]{6,12}$/.test(appStoreId)) {
    fail(`${path}.appStoreId`, `must be the App Store number only, like 1234567890 (${appStoreId}).`);
  }
  const app = {
    name: text(raw.name, `${path}.name`),
    package: pkg,
    bundleId,
    playUrl: httpsUrl(raw.playUrl, `${path}.playUrl`, (v) => v === playPage, `must be exactly ${playPage}`),
    appStoreId,
    msStoreUrl: httpsUrl(
      raw.msStoreUrl,
      `${path}.msStoreUrl`,
      (_, u) => u.hostname === 'apps.microsoft.com',
      'must be a Microsoft Store address on apps.microsoft.com',
    ),
    webUrl: httpsUrl(
      raw.webUrl,
      `${path}.webUrl`,
      (v) => !v.endsWith('/') && !/[?#]/.test(v),
      'must have no / at the end',
    ),
    apkUrl: httpsUrl(raw.apkUrl, `${path}.apkUrl`, (_, u) => u.pathname.endsWith('.apk'), 'must end in .apk'),
    playSigningSha256: sha,
  };
  if (client) {
    if (raw.opensInviteLinks !== undefined && typeof raw.opensInviteLinks !== 'boolean') {
      fail(`${path}.opensInviteLinks`, 'must be true or false.');
    }
    app.opensInviteLinks = raw.opensInviteLinks === true;
  }
  return app;
}

// The checked config, with defaults filled in.
export function parseConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('', 'is not a JSON object.');
  onlyKeys(raw, '', ['domain', 'business', 'client', 'coach', 'appleTeamId']);
  const domain = text(raw.domain, 'domain');
  if (!HOST.test(domain)) fail('domain', `is not a domain name (${domain}).`);
  const b = raw.business;
  if (!b || typeof b !== 'object') fail('business', 'is missing.');
  onlyKeys(b, 'business', ['name', 'registration', 'address', 'email', 'phone', 'informationOfficer']);
  const email = text(b.email, 'business.email', { optional: true });
  if (email !== null) {
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))
      fail('business.email', `is not an email address (${email}).`);
    // Only a Voltrix mailbox goes on the website: never a personal or free email address.
    if (!email.toLowerCase().endsWith(`@${domain}`))
      fail('business.email', `must be an address @${domain} (${email}).`);
  }
  const phone = text(b.phone, 'business.phone', { optional: true });
  if (phone !== null && !/^\+?[0-9][0-9 ()-]{6,19}$/.test(phone)) {
    fail('business.phone', `is not a phone number (${phone}). Use digits, spaces and a leading +.`);
  }
  const business = {
    name: text(b.name, 'business.name'),
    registration: text(b.registration, 'business.registration', { optional: true }),
    // Null while the company has no address for service that is not the owner's home (never his home).
    address: text(b.address, 'business.address', { optional: true }),
    email,
    phone,
    informationOfficer: text(b.informationOfficer, 'business.informationOfficer', { optional: true }),
  };
  const teamId = raw.appleTeamId === null || raw.appleTeamId === undefined ? null : raw.appleTeamId;
  if (teamId !== null && (typeof teamId !== 'string' || !/^[A-Z0-9]{10}$/.test(teamId))) {
    fail('appleTeamId', `must be Apple's 10-character Team ID in capitals (${teamId}).`);
  }
  return {
    domain,
    origin: `https://${domain}`,
    business,
    client: readApp(raw.client, 'client', { client: true }),
    coach: readApp(raw.coach, 'coach', { client: false }),
    appleTeamId: teamId,
  };
}

export function loadConfig(file) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new ConfigError(`site/config.json can't be read: ${e.message}`);
  }
  return parseConfig(raw);
}

// The details the apps' Business details card shows, in the shape of BUSINESS in legal-content.ts.
export function businessForLegal(config) {
  const b = config.business;
  return {
    name: b.name,
    registration: b.registration,
    address: b.address,
    email: b.email,
    phone: b.phone,
    website: config.domain,
    informationOfficer: b.informationOfficer,
  };
}

// What is still missing before launch, in plain words. `appBusiness` is BUSINESS from the apps' legal-content.ts.
export function launchWarnings(config, appBusiness) {
  const out = [];
  const { business, client, coach } = config;
  if (!business.email) out.push('Email: business.email is empty, so the pages say our email address is coming soon.');
  if (!business.address) out.push('Address: business.address is empty (withheld until an address for service is filed), so the legal pages say the registered address will be shown before public launch.');
  if (!business.phone) out.push('Phone: business.phone is empty, so no phone number is shown.');
  for (const app of [coach, client]) {
    if (!app.playUrl) out.push(`${app.name}: no Google Play link yet, so Android visitors get the APK.`);
    if (!app.appStoreId) {
      out.push(
        `${app.name}: no App Store ID yet, so the home page says "on its way" on iPhone${app === client && app.webUrl ? ', and invite links send iPhone visitors to the web app' : ''}.`,
      );
    }
  }
  if (!client.playSigningSha256.length) {
    out.push(
      'App Links: no Play app-signing fingerprints, so no assetlinks.json (invite links open the page, not the app).',
    );
  }
  if (!config.appleTeamId) out.push('Universal Links: no Apple Team ID, so no apple-app-site-association.');
  if (!client.opensInviteLinks) {
    out.push(
      'client.opensInviteLinks is false: "Open it" opens Voltrix at its start with the code copied, until a version that opens /i/ links is out.',
    );
  }
  if (
    appBusiness &&
    (!appBusiness.name || appBusiness.registration !== business.registration)
  ) {
    out.push(
      "The apps' Business details (BUSINESS in legal-content.ts) don't match this config yet: the apps still show their private-testing line.",
    );
  }
  return out;
}

export { ConfigError };
