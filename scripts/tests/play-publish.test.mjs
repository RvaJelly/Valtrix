// Runs scripts/play-publish.mjs against a fake Google Play (sign-in, edits, bundles, tracks, commit, generated APKs),
// as the store workflow does: a child process with PLAY_SERVICE_ACCOUNT_JSON in its environment. The service account
// key is made fresh for each run and never saved.
//
//   node --test scripts/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createVerify, generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAY_LANGUAGES, fingerprint, playLanguage, readListings, readNotes } from '../play-publish.mjs';
import { loadAll } from '../../i18n/tools/lib/catalog.mjs';
import { Compiler } from '../../i18n/tools/lib/compile.mjs';
import { listing, notes } from '../../i18n/tools/lib/targets/store.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = join(here, '..', '..');
const SCRIPT = join(here, '..', 'play-publish.mjs');
const PKG = 'com.voltrix.client';
const TITLE = 'Voltrix: Personal Training';
const TOKEN = 'fake-access-token-' + randomBytes(8).toString('hex');

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PRIVATE_PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });

// ---------- The fake Play ----------

function fakePlay() {
  const state = {
    draftApp: false, // a never-published app: only draft releases
    draftRuleAt: 'track', // where Play refuses a non-draft release: 'track' or 'commit'
    managedPublishing: false, // commit needs changesNotSentForReview
    tracks: { internal: [{ versionCodes: ['1003'], status: 'completed' }], production: [] },
    bundles: [{ versionCode: 1003 }],
    apks: [{ versionCode: 7 }],
    defaultLanguage: 'en-GB',
    // The listings Play has, by Play language: the default language's, typed into Play Console, and German, with a
    // promo video set there. A committed edit adds what it sent.
    listings: {
      'en-GB': { language: 'en-GB', ...play(TITLE, 'Client en') },
      'de-DE': { language: 'de-DE', ...play('Voltrix (de, by hand)', 'By hand'), video: 'https://example.com/v' },
    },
    nextUploadCode: 1010,
    edits: new Map(),
    deleted: [],
    committed: [],
    calls: [],
    tokenRequests: [],
    flaky: 0, // answer 503 to this many GETs first
    generatedAfter: 0, // answer "not ready" to this many generatedApks calls first
    apkBytes: randomBytes(4096),
    certificateHash: Buffer.alloc(32, 0xab).toString('base64'),
    missingApp: false,
  };
  const send = (res, status, body, type = 'application/json') => {
    res.writeHead(status, { 'content-type': type });
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  };
  const error = (res, status, message) => send(res, status, { error: { code: status, message, status: 'FAILED' } });
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const url = new URL(req.url, 'http://x');
    state.calls.push({ method: req.method, path: url.pathname, query: url.search, type: req.headers['content-type'] });

    if (url.pathname === '/token') {
      const form = new URLSearchParams(body.toString());
      state.tokenRequests.push(form);
      const [h, c, s] = form.get('assertion').split('.');
      const ok = createVerify('RSA-SHA256').update(`${h}.${c}`).verify(publicKey, Buffer.from(s, 'base64url'));
      if (!ok || form.get('grant_type') !== 'urn:ietf:params:oauth:grant-type:jwt-bearer')
        return send(res, 400, { error: 'invalid_grant' });
      return send(res, 200, { access_token: TOKEN, expires_in: 3599, token_type: 'Bearer' });
    }
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return error(res, 401, 'Request had invalid credentials.');
    if (req.method === 'GET' && state.flaky > 0) {
      state.flaky--;
      return error(res, 503, 'Backend Error');
    }
    const upload = url.pathname.startsWith('/upload/');
    const path = url.pathname.replace(/^\/upload/, '');
    const m = path.match(/^\/androidpublisher\/v3\/applications\/([^/]+)(\/.*)$/);
    if (!m) return error(res, 404, 'Not found');
    const [, pkg, rest] = m;
    if (pkg !== PKG || state.missingApp) return error(res, 404, `Package not found: ${pkg}.`);

    if (req.method === 'POST' && rest === '/edits') {
      const id = 'edit-' + (state.edits.size + 1);
      state.edits.set(id, { tracks: {}, bundles: [], listings: {}, has: structuredClone(state.listings), open: true });
      return send(res, 200, { id, expiryTimeSeconds: '9999999999' });
    }
    const e = rest.match(/^\/edits\/([^/:]+)(.*)$/);
    if (e) {
      const [, id, sub] = e;
      const edit = state.edits.get(id);
      if (!edit || !edit.open) return error(res, 400, 'This Edit has been deleted.');
      if (req.method === 'DELETE' && sub === '') {
        edit.open = false;
        state.deleted.push(id);
        return send(res, 204, '', 'text/plain');
      }
      if (req.method === 'GET' && sub === '/details') return send(res, 200, { defaultLanguage: state.defaultLanguage });
      if (req.method === 'GET' && sub === '/tracks')
        return send(res, 200, {
          kind: 'androidpublisher#tracksListResponse',
          tracks: Object.entries(state.tracks).map(([track, releases]) => ({ track, releases })),
        });
      if (req.method === 'GET' && sub === '/bundles') return send(res, 200, { bundles: state.bundles });
      if (req.method === 'GET' && sub === '/apks') return send(res, 200, { apks: state.apks });
      if (req.method === 'POST' && sub === '/bundles') {
        if (!upload || url.searchParams.get('uploadType') !== 'media') return error(res, 400, 'Media upload expected.');
        if (req.headers['content-type'] !== 'application/octet-stream') return error(res, 400, 'Wrong content type.');
        const bundle = { versionCode: state.nextUploadCode, sha256: 'x', size: body.length, bytes: body };
        edit.bundles.push(bundle);
        return send(res, 200, { versionCode: bundle.versionCode, sha256: bundle.sha256 });
      }
      const t = sub.match(/^\/tracks\/(\w+)$/);
      if (req.method === 'PUT' && t) {
        const track = JSON.parse(body.toString());
        if (state.draftApp && state.draftRuleAt === 'track' && track.releases.some((r) => r.status !== 'draft'))
          return error(res, 400, 'Only releases with status draft may be created on draft app.');
        edit.tracks[t[1]] = track;
        return send(res, 200, track);
      }
      if (req.method === 'GET' && sub === '/listings')
        return send(res, 200, { kind: 'androidpublisher#listingsListResponse', listings: Object.values(edit.has) });
      const l = sub.match(/^\/listings\/([^/]+)$/);
      if ((req.method === 'PATCH' || req.method === 'PUT') && l) {
        const language = decodeURIComponent(l[1]);
        const sent = JSON.parse(body.toString());
        if (sent.language !== language) return error(res, 400, 'The language in the body is not the one in the path.');
        // Whether PATCH creates a listing is not documented, so the fake takes the stricter reading: PATCH changes a
        // listing Play has (the fields sent only), PUT creates or replaces one.
        if (req.method === 'PATCH' && !edit.has[language]) return error(res, 404, `No listing for language ${language}.`);
        const listing = req.method === 'PATCH' ? { ...edit.has[language], ...sent } : sent;
        for (const [field, max] of Object.entries({ title: 30, shortDescription: 80, fullDescription: 4000 }))
          if (Array.from(listing[field] ?? '').length > max) return error(res, 400, `The ${field} is too long.`);
        edit.has[language] = listing;
        edit.listings[language] = listing;
        return send(res, 200, listing);
      }
      if (req.method === 'POST' && sub === ':commit') {
        const statuses = Object.values(edit.tracks).flatMap((track) => track.releases.map((r) => r.status));
        if (state.draftApp && state.draftRuleAt === 'commit' && statuses.some((s) => s !== 'draft'))
          return error(res, 400, 'Only releases with status draft may be created on draft app.');
        if (state.managedPublishing && url.searchParams.get('changesNotSentForReview') !== 'true')
          return error(
            res,
            400,
            'Changes cannot be sent for review automatically. Please set the query parameter changesNotSentForReview to true.',
          );
        edit.open = false;
        Object.assign(state.listings, edit.listings);
        state.committed.push({ id, tracks: edit.tracks, bundles: edit.bundles, listings: edit.listings });
        return send(res, 200, { id });
      }
    }
    const g = rest.match(/^\/generatedApks\/(\d+)(?:\/downloads\/([^/:]+):download)?$/);
    if (req.method === 'GET' && g) {
      if (g[2]) {
        if (g[2] !== 'universal-1' || url.searchParams.get('alt') !== 'media') return error(res, 404, 'No such APK.');
        return send(res, 200, state.apkBytes, 'application/octet-stream');
      }
      if (state.generatedAfter > 0) {
        state.generatedAfter--;
        return send(res, 200, { generatedApks: [{ certificateSha256Hash: state.certificateHash }] });
      }
      return send(res, 200, {
        generatedApks: [
          {
            certificateSha256Hash: state.certificateHash,
            generatedSplitApks: [{ downloadId: 'split-1' }],
            generatedUniversalApk: { downloadId: 'universal-1' },
          },
        ],
      });
    }
    return error(res, 404, `No fake for ${req.method} ${url.pathname}`);
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve({ state, server, root: `http://127.0.0.1:${server.address().port}` })),
  );
}

function account(root, extra = {}) {
  return JSON.stringify({
    type: 'service_account',
    project_id: 'voltrix-play',
    private_key_id: 'key-1',
    private_key: PRIVATE_PEM,
    client_email: 'play-upload@voltrix-play.iam.gserviceaccount.com',
    token_uri: `${root}/token`,
    ...extra,
  });
}

function run(root, args, env = {}) {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [SCRIPT, ...args],
      {
        env: {
          PATH: process.env.PATH,
          PLAY_API_ROOT: root,
          PLAY_SERVICE_ACCOUNT_JSON: account(root),
          PLAY_RETRY_MS: '1',
          PLAY_POLL_MS: '1',
          ...env,
        },
      },
      (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout: stdout.trim(), stderr }),
    );
  });
}

// Nothing secret ever reaches the output.
function assertNoSecrets({ stdout, stderr }) {
  const all = stdout + stderr;
  assert.ok(!all.includes(TOKEN), 'the access token was printed');
  assert.ok(!all.includes('PRIVATE KEY'), 'the private key was printed');
  assert.ok(!all.includes(PRIVATE_PEM.split('\n')[1]), 'the private key was printed');
}

function workDir() {
  const dir = mkdtempSync(join(tmpdir(), 'play-publish-'));
  mkdirSync(join(dir, 'whats-new'));
  writeFileSync(
    join(dir, 'whats-new', 'en.txt'),
    `[${TITLE}]\nWelcome to the first release.\n\n[Voltrix Coach]\nWelcome, trainers.\n`,
  );
  writeFileSync(join(dir, 'whats-new', 'af.txt'), `[${TITLE}]\nWelkom.\n`);
  writeFileSync(join(dir, 'app-release.aab'), randomBytes(2048));
  return dir;
}

// A listing file in the layout of store/listings/<code>.json: en.json holds the apps' English Play titles, which is
// how upload finds the app; another language's titles are its own.
const play = (title, words) => ({ title, shortDescription: `${words}, short.`, fullDescription: `${words}, in full.` });
function writeListing(dir, code, edit) {
  const listing = {
    locale: code,
    apps: {
      client: { play: play(code === 'en' ? TITLE : `Voltrix (${code})`, `Client ${code}`) },
      coach: { play: play(code === 'en' ? 'Voltrix Coach' : `Voltrix Coach (${code})`, `Coach ${code}`) },
    },
  };
  edit?.(listing);
  mkdirSync(join(dir, 'listings'), { recursive: true });
  writeFileSync(join(dir, 'listings', `${code}.json`), `${JSON.stringify(listing, null, 2)}\n`);
}

const uploadArgs = (dir, title = TITLE, ...more) => [
  'upload',
  '--package',
  PKG,
  '--aab',
  join(dir, 'app-release.aab'),
  '--notes',
  join(dir, 'whats-new'),
  '--title',
  title,
  ...more,
];

const callsOf = (state) => state.calls.filter((c) => c.path !== '/token').map((c) => `${c.method} ${c.path.split(PKG)[1]}`);

// ---------- Tests ----------

test('signs in with an RS256 token request shaped the way Google expects', async () => {
  const { state, server, root } = await fakePlay();
  try {
    const result = await run(root, ['next-version', '--package', PKG]);
    assert.equal(result.code, 0, result.stderr);
    const [h, c] = state.tokenRequests[0].get('assertion').split('.');
    const header = JSON.parse(Buffer.from(h, 'base64url'));
    const claims = JSON.parse(Buffer.from(c, 'base64url'));
    assert.deepEqual(header, { alg: 'RS256', typ: 'JWT', kid: 'key-1' });
    assert.equal(claims.iss, 'play-upload@voltrix-play.iam.gserviceaccount.com');
    assert.equal(claims.scope, 'https://www.googleapis.com/auth/androidpublisher');
    assert.equal(claims.aud, `${root}/token`);
    assert.equal(claims.exp - claims.iat, 3600);
    assert.ok(Math.abs(claims.iat - Date.now() / 1000) < 60);
    assertNoSecrets(result);
  } finally {
    server.close();
  }
});

test('next-version: one more than the highest code on any track or upload, never below the floor', async () => {
  const { state, server, root } = await fakePlay();
  try {
    state.tracks.production = [{ versionCodes: ['1005'], status: 'completed' }];
    state.bundles.push({ versionCode: 1008 }); // uploaded but on no track
    let result = await run(root, ['next-version', '--package', PKG]);
    assert.equal(result.stdout, '1009');
    result = await run(root, ['next-version', '--package', PKG, '--floor', '1200']);
    assert.equal(result.stdout, '1200');
    // Each look used its own edit and threw it away again, so nothing is left open in Play.
    assert.equal(state.deleted.length, 2);
    assert.equal(state.committed.length, 0);
    // A brand new app has nothing yet.
    state.tracks = {};
    state.bundles = [];
    state.apks = [];
    result = await run(root, ['next-version', '--package', PKG]);
    assert.equal(result.stdout, '1');
  } finally {
    server.close();
  }
});

test('next-version --json: an app Google Play has, and one it does not have yet (its first bundle goes in by hand)', async () => {
  const { state, server, root } = await fakePlay();
  try {
    let result = await run(root, ['next-version', '--package', PKG, '--floor', '1002', '--json', 'yes']);
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { versionCode: 1004, onPlay: true });
    // Until the first bundle is uploaded in Play Console, the API says "Package not found": the run gets the floor.
    state.missingApp = true;
    result = await run(root, ['next-version', '--package', PKG, '--floor', '1002', '--json', 'yes']);
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { versionCode: 1002, onPlay: false });
    assertNoSecrets(result);
    // Anything else still stops the run, such as Google being down for good.
    state.missingApp = false;
    state.flaky = 99;
    result = await run(root, ['next-version', '--package', PKG, '--json', 'yes']);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /answered 503/);
  } finally {
    server.close();
  }
});

test('next-version tries again when Google is briefly unavailable', async () => {
  const { state, server, root } = await fakePlay();
  try {
    state.flaky = 2;
    const result = await run(root, ['next-version', '--package', PKG]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.stdout, '1004');
    assert.match(result.stderr, /answered 503; trying again/);
  } finally {
    server.close();
  }
});

test('a missing app or a key without access gets a plain message', async () => {
  const { state, server, root } = await fakePlay();
  try {
    state.missingApp = true;
    let result = await run(root, ['next-version', '--package', PKG]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /very first bundle goes in by hand, in Play Console/);
    assertNoSecrets(result);
    result = await run(root, ['next-version', '--package', PKG], {
      PLAY_SERVICE_ACCOUNT_JSON: account(root, { private_key: generateOtherKey() }),
    });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /didn't accept the Play service account key/);
    result = await run(root, ['next-version', '--package', PKG], { PLAY_SERVICE_ACCOUNT_JSON: '' });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /PLAY_SERVICE_ACCOUNT_JSON is empty/);
    result = await run(root, ['next-version', '--package', PKG], { PLAY_SERVICE_ACCOUNT_JSON: '{"oops' });
    assert.match(result.stderr, /not valid JSON/);
    result = await run(root, ['next-version', '--package', PKG], {
      PLAY_SERVICE_ACCOUNT_JSON: account(root, { token_uri: 'http://example.com/token' }),
    });
    assert.match(result.stderr, /unexpected token_uri/);
  } finally {
    server.close();
  }
});

function generateOtherKey() {
  return generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
}

test('upload: bundle, track with release notes, commit', async () => {
  const { state, server, root } = await fakePlay();
  const dir = workDir();
  try {
    const aab = join(dir, 'app-release.aab');
    const result = await run(root, [
      'upload',
      '--package',
      PKG,
      '--aab',
      aab,
      '--track',
      'internal',
      '--notes',
      join(dir, 'whats-new'),
      '--title',
      TITLE,
      '--version-code',
      '1010',
      '--release-name',
      '1.0.0 (1010)',
    ]);
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { versionCode: 1010, track: 'internal', status: 'completed' });
    assert.equal(state.committed.length, 1);
    const [{ tracks, bundles }] = state.committed;
    assert.deepEqual(bundles[0].bytes, readFileSync(aab), 'the bundle arrived byte for byte');
    assert.deepEqual(tracks.internal, {
      track: 'internal',
      releases: [
        {
          versionCodes: ['1010'],
          status: 'completed',
          name: '1.0.0 (1010)',
          releaseNotes: [
            { language: 'af', text: 'Welkom.' },
            { language: 'en-GB', text: 'Welcome to the first release.' },
          ],
        },
      ],
    });
    const order = state.calls.filter((c) => c.path !== '/token').map((c) => `${c.method} ${c.path.split(PKG)[1]}`);
    assert.deepEqual(order, [
      'POST /edits',
      'GET /edits/edit-1/details',
      'POST /edits/edit-1/bundles',
      'PUT /edits/edit-1/tracks/internal',
      'POST /edits/edit-1:commit',
    ]);
    assertNoSecrets(result);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('upload: a never-published app gets a draft release, wherever Play says so', async () => {
  for (const where of ['track', 'commit']) {
    const { state, server, root } = await fakePlay();
    const dir = workDir();
    try {
      state.draftApp = true;
      state.draftRuleAt = where;
      const result = await run(root, [
        'upload',
        '--package',
        PKG,
        '--aab',
        join(dir, 'app-release.aab'),
        '--notes',
        join(dir, 'whats-new'),
        '--title',
        TITLE,
      ]);
      assert.equal(result.code, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).status, 'draft', where);
      assert.equal(state.committed[0].tracks.internal.releases[0].status, 'draft');
      assert.match(result.stderr, /never been published/);
    } finally {
      server.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('upload: changes sent for review by hand (managed publishing) still commit', async () => {
  const { state, server, root } = await fakePlay();
  const dir = workDir();
  try {
    state.managedPublishing = true;
    const result = await run(root, [
      'upload',
      '--package',
      PKG,
      '--aab',
      join(dir, 'app-release.aab'),
      '--title',
      TITLE,
    ]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(state.committed.length, 1);
    assert.equal(state.committed[0].tracks.internal.releases[0].releaseNotes, undefined);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('upload: a wrong version code or bad notes stop it, and the edit is thrown away', async () => {
  const { state, server, root } = await fakePlay();
  const dir = workDir();
  try {
    const aab = join(dir, 'app-release.aab');
    let result = await run(root, ['upload', '--package', PKG, '--aab', aab, '--title', TITLE, '--version-code', '999']);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /has version code 1010, not 999/);
    writeFileSync(join(dir, 'whats-new', 'en.txt'), `[${TITLE}]\n${'x'.repeat(501)}\n`);
    result = await run(root, [
      'upload',
      '--package',
      PKG,
      '--aab',
      aab,
      '--notes',
      join(dir, 'whats-new'),
      '--title',
      TITLE,
    ]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /longer than Play allows/);
    writeFileSync(join(dir, 'whats-new', 'en.txt'), `[Something else]\nHello.\n`);
    result = await run(root, [
      'upload',
      '--package',
      PKG,
      '--aab',
      aab,
      '--notes',
      join(dir, 'whats-new'),
      '--title',
      TITLE,
    ]);
    assert.match(result.stderr, /no block headed \[Voltrix: Personal Training\]/);
    assert.equal(state.committed.length, 0);
    assert.deepEqual(state.deleted, ['edit-1', 'edit-2', 'edit-3']);
    result = await run(root, ['upload', '--package', PKG, '--aab', join(dir, 'nope.aab'), '--title', TITLE]);
    assert.match(result.stderr, /No bundle at/);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('upload: the listing in each other language goes in the same edit, never the default language', async () => {
  const { state, server, root } = await fakePlay();
  const dir = workDir();
  try {
    for (const code of ['en', 'de', 'af']) writeListing(dir, code);
    // The listings folder beside --notes, as store/listings is beside store/whats-new.
    let result = await run(root, uploadArgs(dir));
    assert.equal(result.code, 0, result.stderr);
    // Play has no Afrikaans listing yet, so it is created (PUT); German is patched, and the promo video set in Play
    // Console stays.
    assert.deepEqual(state.committed[0].listings, {
      af: { language: 'af', ...play('Voltrix (af)', 'Client af') },
      'de-DE': { language: 'de-DE', ...play('Voltrix (de)', 'Client de'), video: 'https://example.com/v' },
    });
    assert.match(result.stderr, /Store listings: af, de-DE\./);
    assert.deepEqual(callsOf(state), [
      'POST /edits',
      'GET /edits/edit-1/details',
      'POST /edits/edit-1/bundles',
      'GET /edits/edit-1/listings',
      'PUT /edits/edit-1/listings/af',
      'PATCH /edits/edit-1/listings/de-DE',
      'PUT /edits/edit-1/tracks/internal',
      'POST /edits/edit-1:commit',
    ]);
    // The release notes still go with the release, as before.
    assert.equal(state.committed[0].tracks.internal.releases[0].releaseNotes.length, 2);
    assertNoSecrets(result);

    // The coach app finds its own listing in the same files (the fake has one app, so Afrikaans is there now).
    state.calls.length = 0;
    result = await run(root, uploadArgs(dir, 'Voltrix Coach'));
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(state.committed[1].listings['de-DE'], {
      language: 'de-DE',
      ...play('Voltrix Coach (de)', 'Coach de'),
      video: 'https://example.com/v',
    });
    assert.deepEqual(
      callsOf(state).filter((c) => c.includes('/listings')),
      ['GET /edits/edit-2/listings', 'PATCH /edits/edit-2/listings/af', 'PATCH /edits/edit-2/listings/de-DE'],
    );

    // An app whose default language is German: that listing is the one typed into Play Console, so it isn't sent.
    state.defaultLanguage = 'de-DE';
    result = await run(root, uploadArgs(dir));
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(Object.keys(state.committed[2].listings), ['af']);
    assert.match(result.stderr, /Store listings: af\./);

    // --listings names the folder itself.
    const elsewhere = join(dir, 'elsewhere');
    writeListing(elsewhere, 'en');
    writeListing(elsewhere, 'fr');
    result = await run(root, uploadArgs(dir, TITLE, '--listings', join(elsewhere, 'listings')));
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(Object.keys(state.committed[3].listings), ['fr-FR']);
    assert.ok(callsOf(state).includes('PUT /edits/edit-4/listings/fr-FR'), 'a new language is created');
    assert.equal(state.deleted.length, 0);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('upload: a listing Play would refuse stops it before an edit is opened', async () => {
  const { state, server, root } = await fakePlay();
  const dir = workDir();
  try {
    const cases = [
      [() => writeListing(dir, 'xx'), /listings\/xx\.json: Google Play has no listing language for "xx"/],
      // A Voltrix language Play has no listing language for (build.mjs --store never writes one).
      [() => writeListing(dir, 'nso'), /listings\/nso\.json: Google Play has no listing language for "nso"/],
      [
        () => writeListing(dir, 'de', (v) => (v.apps.client.play.title = 'x'.repeat(31))),
        /the title of Voltrix: Personal Training is longer than Play allows \(30\)/,
      ],
      [
        () => writeListing(dir, 'de', (v) => (v.apps.client.play.fullDescription = 'x'.repeat(4001))),
        /the fullDescription of Voltrix: Personal Training is longer than Play allows \(4000\)/,
      ],
      [() => writeListing(dir, 'de', (v) => (v.apps.client.play.shortDescription = ' ')), /de\.json: client has no shortDescription/],
      [() => writeListing(dir, 'de', (v) => delete v.apps.client), /de\.json has no Play listing for Voltrix: Personal Training/],
      [() => writeFileSync(join(dir, 'listings', 'de.json'), '{"oops'), /de\.json is not valid JSON/],
      [
        () => writeListing(dir, 'en', (v) => (v.apps.client.play.title = 'Voltrix')),
        /en\.json has no app whose Play title is Voltrix: Personal Training/,
      ],
      [() => rmSync(join(dir, 'listings', 'en.json')), /listings\/en\.json is missing/],
    ];
    for (const [plant, message] of cases) {
      rmSync(join(dir, 'listings'), { recursive: true, force: true });
      writeListing(dir, 'en');
      plant();
      const result = await run(root, uploadArgs(dir));
      assert.equal(result.code, 1, String(message));
      assert.match(result.stderr, message);
      assertNoSecrets(result);
    }
    // Nothing reached Play: no edit was opened, so none is left behind.
    assert.equal(state.edits.size, 0);
    assert.equal(state.committed.length, 0);
    // Play counts characters, not bytes or UTF-16 units: 30 letters fit whatever their script.
    rmSync(join(dir, 'listings'), { recursive: true, force: true });
    writeListing(dir, 'en');
    writeListing(dir, 'de', (v) => (v.apps.client.play.title = 'Ü'.repeat(15) + '𝐕'.repeat(15)));
    const result = await run(root, uploadArgs(dir));
    assert.equal(result.code, 0, result.stderr);
    assert.equal(state.committed[0].listings['de-DE'].title, 'Ü'.repeat(15) + '𝐕'.repeat(15));
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('what node i18n/tools/build.mjs --store writes is what upload reads, in every language Play takes', () => {
  const catalog = loadAll(join(REPO, 'i18n'));
  const ctx = {
    catalog,
    compiler: new Compiler(catalog.en, catalog.tr),
    fail: (message) => {
      throw new Error(message);
    },
  };
  const dir = mkdtempSync(join(tmpdir(), 'play-store-'));
  try {
    mkdirSync(join(dir, 'listings'));
    mkdirSync(join(dir, 'whats-new'));
    const en = readFileSync(join(REPO, 'store', 'listings', 'en.json'), 'utf8');
    writeFileSync(join(dir, 'listings', 'en.json'), en);
    writeFileSync(join(dir, 'whats-new', 'en.txt'), readFileSync(join(REPO, 'store', 'whats-new', 'en.txt'), 'utf8'));
    const codes = Object.keys(PLAY_LANGUAGES).sort();
    const written = new Map(codes.map((code) => [code, listing(ctx, code)]));
    for (const code of codes) {
      writeFileSync(join(dir, 'listings', `${code}.json`), `${JSON.stringify(written.get(code), null, 2)}\n`);
      writeFileSync(join(dir, 'whats-new', `${code}.txt`), notes(ctx, code));
    }
    for (const [app, { play: english }] of Object.entries(JSON.parse(en).apps)) {
      const byLanguage = (a, b) => (a.language < b.language ? -1 : 1);
      const listings = readListings(join(dir, 'listings'), english.title);
      assert.deepEqual(
        listings.sort(byLanguage),
        codes.map((code) => ({ language: PLAY_LANGUAGES[code], ...written.get(code).apps[app].play })).sort(byLanguage),
        app,
      );
      const releaseNotes = readNotes(join(dir, 'whats-new'), english.title, 'en-US');
      assert.deepEqual(releaseNotes.map((n) => n.language).sort(), ['en-US', ...codes.map((c) => PLAY_LANGUAGES[c])].sort(), app);
      for (const n of releaseNotes) assert.ok(n.text.length > 0, `${app} ${n.language}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('universal-apk waits for Play, then saves the Play-signed APK', async () => {
  const { state, server, root } = await fakePlay();
  const dir = workDir();
  try {
    state.generatedAfter = 2;
    const out = join(dir, 'voltrix.apk');
    const result = await run(root, ['universal-apk', '--package', PKG, '--version-code', '1010', '--out', out]);
    assert.equal(result.code, 0, result.stderr);
    const printed = JSON.parse(result.stdout);
    assert.equal(printed.file, out);
    assert.equal(printed.certificateSha256, Array(32).fill('AB').join(':'));
    assert.deepEqual(readFileSync(out), state.apkBytes);
    assert.match(result.stderr, /still making the universal APK/);
    // It gives up with a plain message when Play takes too long.
    state.generatedAfter = 1000;
    const late = await run(root, [
      'universal-apk',
      '--package',
      PKG,
      '--version-code',
      '1010',
      '--out',
      out,
      '--wait-minutes',
      '0',
    ]);
    assert.equal(late.code, 1);
    assert.match(late.stderr, /hasn't made the universal APK of version 1010/);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('helpers: fingerprints, languages, notes', () => {
  const hex = 'fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c';
  const expected = 'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C';
  assert.equal(fingerprint(hex), expected);
  assert.equal(fingerprint(expected), expected);
  assert.equal(fingerprint(Buffer.from(hex, 'hex').toString('base64')), expected);
  assert.equal(fingerprint(Buffer.from(hex, 'hex').toString('base64url')), expected);
  assert.throws(() => fingerprint('abc'));
  assert.equal(playLanguage('en', 'en-GB'), 'en-GB');
  assert.equal(playLanguage('en', 'af'), 'en-US');
  assert.equal(playLanguage('de'), 'de-DE');
  assert.equal(playLanguage('zu'), 'zu');
  assert.equal(playLanguage('zh-Hant'), 'zh-TW');
  assert.equal(playLanguage('nso'), null);
  assert.equal(playLanguage('xx'), null);
  // Every language Play takes is a Voltrix language other than English, each with a Play language of its own.
  const voltrix = JSON.parse(readFileSync(join(REPO, 'i18n', 'locales.json'), 'utf8'))
    .filter((l) => !l.pseudo)
    .map((l) => l.code);
  for (const code of Object.keys(PLAY_LANGUAGES)) assert.ok(voltrix.includes(code) && code !== 'en', code);
  assert.equal(new Set(Object.values(PLAY_LANGUAGES)).size, Object.keys(PLAY_LANGUAGES).length);
  assert.deepEqual(readNotes(undefined, TITLE), []);
  assert.deepEqual(readListings(undefined, TITLE), []);
  assert.deepEqual(readListings(join(tmpdir(), 'no-such-folder-' + randomBytes(4).toString('hex')), TITLE), []);
  // The real release notes in the repository have a block for each app.
  const repoNotes = join(here, '..', '..', 'store', 'whats-new');
  for (const title of [TITLE, 'Voltrix Coach']) assert.equal(readNotes(repoNotes, title, 'en-US')[0].language, 'en-US');
});
