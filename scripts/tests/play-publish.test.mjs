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
import { fingerprint, playLanguage, readNotes } from '../play-publish.mjs';

const here = dirname(fileURLToPath(import.meta.url));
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
      state.edits.set(id, { tracks: {}, bundles: [], open: true });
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
        state.committed.push({ id, tracks: edit.tracks, bundles: edit.bundles });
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
  assert.deepEqual(readNotes(undefined, TITLE), []);
  // The real release notes in the repository have a block for each app.
  const repoNotes = join(here, '..', '..', 'store', 'whats-new');
  for (const title of [TITLE, 'Voltrix Coach']) assert.equal(readNotes(repoNotes, title, 'en-US')[0].language, 'en-US');
});
