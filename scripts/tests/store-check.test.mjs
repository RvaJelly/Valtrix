// Tests scripts/store-check.mjs on small APKs, native libraries and iPhone projects made here, so each check is seen
// to pass on a good app and to fail on each kind of bad one. The signing test makes a throwaway upload key with the
// same keytool command as make-upload-key.yml, signs a file with it and deletes it again (skipped without Java).
//
//   node --test scripts/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import {
  APPS,
  CheckError,
  DEBUG_KEY,
  IOS_RING,
  checkIos,
  checkPages,
  checkPermissions,
  checkPrivacy,
  checkPlaySigner,
  checkSigner,
  loadStoreConfig,
  parseAapt2Permissions,
  readAllowList,
  readAppPrivacy,
  readBinaryXml,
  readPlist,
  signerFingerprints,
  wavSeconds,
} from '../store-check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..', '..');
const SCRIPT = join(here, '..', 'store-check.mjs');
const configs = loadStoreConfig(ROOT);
// Folders the tests make; removed when they finish.
const tempFiles = [];

// ---------- Making test files ----------

// Android binary XML with a manifest and its uses-permission elements, as aapt2 writes it.
function binaryManifest(pkg, permissions, { utf8 = false, blankNames = false } = {}) {
  const strings = [
    blankNames ? '' : 'name',
    'package',
    'manifest',
    'uses-permission',
    'maxSdkVersion',
    pkg,
    ...permissions,
  ];
  const index = (s) => strings.indexOf(s);
  const encoded = strings.map((s) => {
    if (utf8) {
      const bytes = Buffer.from(s, 'utf8');
      return Buffer.concat([Buffer.from([s.length, bytes.length]), bytes, Buffer.from([0])]);
    }
    const head = Buffer.alloc(2);
    head.writeUInt16LE(s.length);
    return Buffer.concat([head, Buffer.from(s, 'utf16le'), Buffer.alloc(2)]);
  });
  let data = Buffer.concat(encoded);
  if (data.length % 4) data = Buffer.concat([data, Buffer.alloc(4 - (data.length % 4))]);
  const offsets = Buffer.alloc(strings.length * 4);
  let at = 0;
  encoded.forEach((e, i) => {
    offsets.writeUInt32LE(at, i * 4);
    at += e.length;
  });
  const poolHeader = Buffer.alloc(28);
  poolHeader.writeUInt16LE(0x0001, 0);
  poolHeader.writeUInt16LE(28, 2);
  poolHeader.writeUInt32LE(28 + offsets.length + data.length, 4);
  poolHeader.writeUInt32LE(strings.length, 8);
  poolHeader.writeUInt32LE(utf8 ? 0x100 : 0, 16);
  poolHeader.writeUInt32LE(28 + offsets.length, 20);
  const pool = Buffer.concat([poolHeader, offsets, data]);
  // Resource ids for the first strings: android:name, then none for "package".
  const resmap = Buffer.alloc(8 + 8);
  resmap.writeUInt16LE(0x0180, 0);
  resmap.writeUInt16LE(8, 2);
  resmap.writeUInt32LE(16, 4);
  resmap.writeUInt32LE(0x01010003, 8);
  resmap.writeUInt32LE(0, 12);
  const element = (name, attributes) => {
    const chunk = Buffer.alloc(36 + attributes.length * 20);
    chunk.writeUInt16LE(0x0102, 0);
    chunk.writeUInt16LE(16, 2);
    chunk.writeUInt32LE(chunk.length, 4);
    chunk.writeInt32LE(-1, 16);
    chunk.writeUInt32LE(index(name), 20);
    chunk.writeUInt16LE(20, 24);
    chunk.writeUInt16LE(20, 26);
    chunk.writeUInt16LE(attributes.length, 28);
    attributes.forEach(([key, value], i) => {
      const a = 36 + i * 20;
      chunk.writeInt32LE(-1, a);
      chunk.writeUInt32LE(key, a + 4);
      chunk.writeUInt32LE(index(value), a + 8);
      chunk.writeUInt16LE(8, a + 12);
      chunk.writeUInt8(0x03, a + 15);
      chunk.writeUInt32LE(index(value), a + 16);
    });
    return chunk;
  };
  const end = () => {
    const chunk = Buffer.alloc(24);
    chunk.writeUInt16LE(0x0103, 0);
    chunk.writeUInt16LE(16, 2);
    chunk.writeUInt32LE(24, 4);
    return chunk;
  };
  const body = [element('manifest', [[index('package'), pkg]])];
  for (const permission of permissions) body.push(element('uses-permission', [[0, permission]]), end());
  body.push(end());
  const all = Buffer.concat([pool, resmap, ...body]);
  const header = Buffer.alloc(8);
  header.writeUInt16LE(0x0003, 0);
  header.writeUInt16LE(8, 2);
  header.writeUInt32LE(8 + all.length, 4);
  return Buffer.concat([header, all]);
}

// A 64-bit (or 32-bit) ELF header with loadable segments of the given alignments.
function elf(alignments, { bits = 64 } = {}) {
  const buf = Buffer.alloc(64 + alignments.length * 56);
  buf.writeUInt32BE(0x7f454c46, 0);
  buf[4] = bits === 64 ? 2 : 1;
  buf[5] = 1;
  buf.writeBigUInt64LE(64n, 32);
  buf.writeUInt16LE(56, 54);
  buf.writeUInt16LE(alignments.length, 56);
  alignments.forEach((align, i) => {
    buf.writeUInt32LE(1, 64 + i * 56);
    buf.writeBigUInt64LE(BigInt(align), 64 + i * 56 + 48);
  });
  return buf;
}

// A zip file; stored entries can be placed on a boundary (as zipalign -P 16 does) or deliberately off it.
function zip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data, deflate = false, align = 0, misalign = 0 } of files) {
    const body = deflate ? deflateRawSync(data) : data;
    const nameBytes = Buffer.from(name);
    let extra = 0;
    if (align) {
      const start = offset + 30 + nameBytes.length;
      extra = (align - (start % align)) % align;
    }
    extra += misalign;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(deflate ? 8 : 0, 8);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(extra, 28);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(deflate ? 8 : 0, 10);
    head.writeUInt32LE(body.length, 20);
    head.writeUInt32LE(data.length, 24);
    head.writeUInt16LE(nameBytes.length, 28);
    head.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([head, nameBytes]));
    parts.push(local, nameBytes, Buffer.alloc(extra), body);
    offset += 30 + nameBytes.length + extra + body.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length, 8);
  end.writeUInt16LE(central.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

const allowText = (app) => readFileSync(join(ROOT, 'store', `permissions-${app}.txt`), 'utf8');
const BASE = [
  'android.permission.INTERNET',
  'android.permission.CAMERA',
  'android.permission.ACCESS_COARSE_LOCATION',
  'com.voltrix.client.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
];
const apkWith = (pkg, permissions, options) =>
  zip([{ name: 'AndroidManifest.xml', data: binaryManifest(pkg, permissions, options), deflate: true }]);

// ---------- Permissions ----------

test('reads the permissions from Android binary XML (UTF-16 and UTF-8 string pools)', () => {
  for (const utf8 of [false, true]) {
    const elements = readBinaryXml(binaryManifest('com.voltrix.client', BASE, { utf8 }));
    assert.equal(elements[0].attributes.package, 'com.voltrix.client');
    assert.deepEqual(
      elements.filter((e) => e.name === 'uses-permission').map((e) => e.attributes.name),
      BASE,
    );
  }
  // A shrunk app can blank attribute names; the resource id still says android:name.
  const blank = readBinaryXml(binaryManifest('com.voltrix.client', BASE, { blankNames: true }));
  assert.equal(blank[1].attributes.name, BASE[0]);
});

test('permissions: allowed ones pass, anything else fails with the reason', () => {
  const ok = checkPermissions({
    app: 'client',
    apkBuffer: apkWith('com.voltrix.client', BASE),
    allowText: allowText('client'),
  });
  assert.deepEqual(ok.asked, [...BASE].sort());
  assert.ok(ok.unused.includes('android.permission.POST_NOTIFICATIONS'));
  for (const extra of ['android.permission.READ_MEDIA_IMAGES', 'android.permission.ACCESS_FINE_LOCATION']) {
    assert.throws(
      () =>
        checkPermissions({
          app: 'client',
          apkBuffer: apkWith('com.voltrix.client', [...BASE, extra]),
          allowText: allowText('client'),
        }),
      new RegExp(`asks for ${extra.replace(/\./g, '\\.')}, which store/permissions-client.txt doesn't allow`),
    );
  }
  assert.throws(
    () =>
      checkPermissions({ app: 'coach', apkBuffer: apkWith('com.voltrix.client', BASE), allowText: allowText('coach') }),
    /This APK is com\.voltrix\.client, not com\.voltrix\.coach/,
  );
  // A manifest that reads as having no INTERNET was not read properly.
  assert.throws(
    () =>
      checkPermissions({
        app: 'client',
        apkBuffer: apkWith('com.voltrix.client', ['android.permission.CAMERA']),
        allowText: allowText('client'),
      }),
    /not read properly/,
  );
  // A permission allowed by the list but blocked in config/stores.js is a mistake in the list.
  assert.throws(
    () =>
      checkPermissions({
        app: 'client',
        apkBuffer: apkWith('com.voltrix.client', BASE),
        allowText: allowText('client') + '\nandroid.permission.READ_MEDIA_IMAGES\n',
        blocked: configs.client.BLOCKED_PERMISSIONS,
      }),
    /READ_MEDIA_IMAGES is blocked in config\/stores\.js but allowed/,
  );
});

test('permissions: Android own reading (aapt2) must agree', () => {
  const aapt2 = (list) =>
    `package: com.voltrix.client\n${list.map((p) => `uses-permission: name='${p}'`).join('\n')}\nuses-permission-sdk-23: name='${list[0]}'\n`;
  assert.deepEqual(parseAapt2Permissions(aapt2(BASE)), [...BASE].sort());
  const apkBuffer = apkWith('com.voltrix.client', BASE);
  checkPermissions({ app: 'client', apkBuffer, allowText: allowText('client'), aapt2Text: aapt2(BASE) });
  assert.throws(
    () =>
      checkPermissions({
        app: 'client',
        apkBuffer,
        allowText: allowText('client'),
        aapt2Text: aapt2([...BASE, 'android.permission.RECORD_AUDIO']),
      }),
    /aapt2 reads different permissions/,
  );
});

test('the permission lists in the repository allow nothing that config/stores.js blocks', () => {
  for (const [app, pkg] of Object.entries(APPS)) {
    const allowed = readAllowList(allowText(app), pkg);
    for (const name of configs[app].BLOCKED_PERMISSIONS) assert.ok(!allowed.has(name), `${app} allows ${name}`);
    assert.ok(allowed.has(`${pkg}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`));
    assert.ok(allowed.has('android.permission.INTERNET'));
  }
  assert.throws(() => readAllowList('android.permission.CAMERA, oops', 'x'), CheckError);
});

// ---------- 16 KB pages ----------

test('pages: 16 KB libraries stored on 16 KB boundaries pass; anything else fails', () => {
  const good = [
    { name: 'AndroidManifest.xml', data: Buffer.alloc(10) },
    { name: 'lib/arm64-v8a/libgood.so', data: elf([16384, 16384]), align: 16384 },
    { name: 'lib/x86_64/libgood.so', data: elf([65536]), align: 16384 },
    { name: 'lib/armeabi-v7a/libold.so', data: elf([4096], { bits: 32 }), align: 4 }, // 32-bit is not checked
    { name: 'lib/arm64-v8a/libpacked.so', data: elf([16384]), deflate: true }, // compressed: unpacked on install
  ];
  assert.deepEqual(checkPages(zip(good)), { checked: 3 });
  assert.throws(
    () => checkPages(zip([...good, { name: 'lib/arm64-v8a/libold.so', data: elf([16384, 4096]), align: 16384 }])),
    /libold\.so is built for 4096-byte pages/,
  );
  assert.throws(
    () =>
      checkPages(zip([...good, { name: 'lib/arm64-v8a/libloose.so', data: elf([16384]), align: 16384, misalign: 4 }])),
    /libloose\.so is stored \d+ bytes off a 16 KB boundary/,
  );
  assert.throws(
    () => checkPages(zip([...good, { name: 'lib/arm64-v8a/lib32.so', data: elf([4096], { bits: 32 }), align: 16384 }])),
    /32-bit library in a 64-bit folder/,
  );
  assert.throws(() => checkPages(Buffer.from('not a zip')), /Not a zip file/);
});

// ---------- Signer ----------

const KEYTOOL = `Signer #1:\n\nCertificate #1:\nOwner: CN=Voltrix\nCertificate fingerprints:\n\t SHA1: 11:22\n\t SHA256: ${'AB:'.repeat(31)}AB\nSignature algorithm name: SHA384withRSA\n`;
const APKSIGNER = `Signer #1 certificate DN: CN=Android\nSigner #1 certificate SHA-256 digest: ${'cd'.repeat(32)}\nSigner #1 certificate SHA-1 digest: 1234\n`;

test('signer: the expected certificate passes; the test key, another key or none fail', () => {
  assert.equal(checkSigner(KEYTOOL, 'ab'.repeat(32)), `${'AB:'.repeat(31)}AB`);
  assert.equal(checkSigner(APKSIGNER, `${'CD:'.repeat(31)}CD`), `${'CD:'.repeat(31)}CD`);
  assert.throws(() => checkSigner(KEYTOOL, 'cd'.repeat(32)), /not the expected/);
  assert.throws(() => checkSigner(`SHA256: ${DEBUG_KEY}`, DEBUG_KEY), /public React Native test key/);
  assert.throws(() => checkSigner('jar is unsigned.', 'ab'.repeat(32)), /not signed/);
  assert.throws(() => checkSigner(KEYTOOL, 'nope'), /isn't a SHA-256 fingerprint/);
  assert.deepEqual(signerFingerprints(KEYTOOL + APKSIGNER).length, 2);
});

// apksigner on an APK signed by a newer key for Android 13 and later, as Google Play's hybrid signing does.
const PLAY_APK = `${APKSIGNER}Signer (minSdkVersion=33, maxSdkVersion=2147483647) certificate DN: CN=Android\nSigner (minSdkVersion=33, maxSdkVersion=2147483647) certificate SHA-256 digest: ${'ef'.repeat(32)}\n`;

test("play-signer: Google Play's certificate among several signers passes; the test key or another key fails", () => {
  const cd = `${'CD:'.repeat(31)}CD`;
  const ef = `${'EF:'.repeat(31)}EF`;
  assert.deepEqual(checkPlaySigner(PLAY_APK, 'cd'.repeat(32)), [cd, ef]);
  assert.deepEqual(checkPlaySigner(PLAY_APK, ef), [cd, ef]);
  assert.deepEqual(checkPlaySigner(APKSIGNER, cd), [cd]);
  // The plain signer check still wants exactly one, so it can't be used on Google Play's copy.
  assert.throws(() => checkSigner(PLAY_APK, cd), /not the expected/);
  assert.throws(() => checkPlaySigner(PLAY_APK, 'ab'.repeat(32)), /none of them is Google Play's/);
  assert.throws(
    () => checkPlaySigner(`${PLAY_APK}Signer #2 certificate SHA-256 digest: ${DEBUG_KEY.replace(/:/g, '')}\n`, cd),
    /public React Native test key/,
  );
  assert.throws(() => checkPlaySigner('DOES NOT VERIFY', cd), /not signed/);
  assert.throws(() => checkPlaySigner(PLAY_APK, ''), /isn't a SHA-256 fingerprint/);
});

const hasJava = spawnSync('keytool', ['-help']).status === 0 && spawnSync('jarsigner', ['-help']).status === 0;

test(
  'signer: a real throwaway upload key, made and used the way the workflows do',
  { skip: !hasJava && 'no Java' },
  () => {
    const dir = mkdtempSync(join(tmpdir(), 'upload-key-'));
    try {
      const password = randomBytes(24).toString('base64url');
      const keystore = join(dir, 'upload.p12');
      // The same command as .github/workflows/make-upload-key.yml.
      execFileSync(
        'keytool',
        [
          '-genkeypair',
          '-storetype',
          'PKCS12',
          '-keystore',
          keystore,
          '-alias',
          'upload',
          '-keyalg',
          'RSA',
          '-keysize',
          '4096',
          '-validity',
          '10000',
          '-dname',
          'CN=Voltrix upload key',
          '-storepass:env',
          'PW',
          '-keypass:env',
          'PW',
        ],
        { env: { ...process.env, PW: password }, stdio: 'pipe' },
      );
      const listing = execFileSync(
        'keytool',
        ['-list', '-v', '-keystore', keystore, '-storepass:env', 'PW', '-alias', 'upload'],
        {
          env: { ...process.env, PW: password },
          encoding: 'utf8',
        },
      );
      const [fingerprint] = signerFingerprints(listing);
      // Sign a bundle-shaped file (a zip) with it, as Gradle does.
      const bundle = join(dir, 'app-release.aab');
      writeFileSync(bundle, zip([{ name: 'base/manifest/AndroidManifest.xml', data: randomBytes(64), deflate: true }]));
      execFileSync(
        'jarsigner',
        ['-keystore', keystore, '-storepass:env', 'PW', '-storetype', 'PKCS12', bundle, 'upload'],
        {
          env: { ...process.env, PW: password },
          stdio: 'pipe',
        },
      );
      const run = (expect) =>
        spawnSync(process.execPath, [SCRIPT, 'signer', '--file', bundle, '--expect', expect], { encoding: 'utf8' });
      const good = run(fingerprint);
      assert.equal(good.status, 0, good.stderr);
      assert.match(good.stdout, new RegExp(`Signed with ${fingerprint}`));
      const bad = run('ab'.repeat(32));
      assert.equal(bad.status, 1);
      assert.match(bad.stderr, /not the expected/);
      const none = run('');
      assert.equal(none.status, 1);
      assert.match(none.stderr, /--expect is empty/);
      assert.ok(!(good.stdout + bad.stderr).includes(password));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

// ---------- Apple ----------

test('privacy: config/stores.js agrees with store/app-privacy.md and with the APIs the libraries use', () => {
  const markdown = readFileSync(join(ROOT, 'store', 'app-privacy.md'), 'utf8');
  const client = readAppPrivacy(markdown, 'com.voltrix.client');
  assert.ok(client.yes.has('SensitiveInfo') && client.no.has('PreciseLocation') && client.no.has('CrashData'));
  const coach = readAppPrivacy(markdown, 'com.voltrix.coach');
  assert.ok(coach.yes.has('OtherFinancialInfo') && coach.no.has('CustomerSupport') && coach.no.has('Hands'));
  const libraryFiles = { client: [], coach: [] };
  checkPrivacy({ root: ROOT, configs, libraryFiles: { client: [privacyFile()], coach: [privacyFile()] } });
  // The form says something the manifest doesn't.
  assert.throws(
    () =>
      checkPrivacy({
        root: ROOT,
        configs,
        markdown: markdown.replace(
          '| Search History                        | No ',
          '| Search History                        | Yes',
        ),
        libraryFiles: { client: [privacyFile()], coach: [privacyFile()] },
      }),
    /client: store\/app-privacy\.md says SearchHistory is collected/,
  );
  // A library starts using an API for a reason the app's manifest doesn't list.
  assert.throws(
    () =>
      checkPrivacy({
        root: ROOT,
        configs,
        libraryFiles: {
          client: [privacyFile('NSPrivacyAccessedAPICategoryActiveKeyboards', '54BD.1')],
          coach: [privacyFile()],
        },
      }),
    /ActiveKeyboards for reason 54BD\.1, which config\/stores\.js \(ACCESSED_APIS\) doesn't list/,
  );
  assert.throws(() => checkPrivacy({ root: ROOT, configs, libraryFiles }), /no library privacy manifests found/);
});

function privacyFile(api = 'NSPrivacyAccessedAPICategoryUserDefaults', reason = 'CA92.1') {
  const dir = mkdtempSync(join(tmpdir(), 'privacy-'));
  tempFiles.push(dir);
  const file = join(dir, 'PrivacyInfo.xcprivacy');
  writeFileSync(
    file,
    `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">\n<dict>\n<key>NSPrivacyAccessedAPITypes</key>\n<array>\n<dict>\n<key>NSPrivacyAccessedAPIType</key>\n<string>${api}</string>\n<key>NSPrivacyAccessedAPITypeReasons</key>\n<array><string>${reason}</string></array>\n</dict>\n</array>\n<key>NSPrivacyTracking</key>\n<false/>\n</dict>\n</plist>\n`,
  );
  return file;
}
test.after(() => tempFiles.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

// Writes a value as an XML property list (the way expo prebuild does).
function plist(value) {
  const write = (v) =>
    Array.isArray(v)
      ? `<array>${v.map(write).join('')}</array>`
      : typeof v === 'boolean'
        ? `<${v}/>`
        : typeof v === 'object'
          ? `<dict>${Object.entries(v)
              .map(([k, x]) => `<key>${k}</key>${write(x)}`)
              .join('')}</dict>`
          : `<string>${v}</string>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">${write(value)}</plist>\n`;
}

// A WAV file of the given length: 22050 samples a second, 16-bit, one channel, as the app's sounds are.
function wav(seconds) {
  const data = Math.round(seconds * 22050) * 2;
  const buf = Buffer.alloc(44 + data);
  buf.write('RIFF', 0, 'latin1');
  buf.writeUInt32LE(36 + data, 4);
  buf.write('WAVEfmt ', 8, 'latin1');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(22050, 24);
  buf.writeUInt32LE(44100, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'latin1');
  buf.writeUInt32LE(data, 40);
  return buf;
}

function iosProject(app, { privacy, info = {}, entitlements, family = '1', ring = wav(28) } = {}) {
  const config = configs[app]({ android: { package: APPS[app] }, ios: {}, plugins: [], extra: {} });
  const dir = mkdtempSync(join(tmpdir(), 'ios-'));
  tempFiles.push(dir);
  mkdirSync(join(dir, 'Voltrix'));
  mkdirSync(join(dir, 'Voltrix.xcodeproj'));
  writeFileSync(join(dir, 'Voltrix', 'PrivacyInfo.xcprivacy'), plist(privacy ?? config.ios.privacyManifests));
  writeFileSync(
    join(dir, 'Voltrix', 'Info.plist'),
    plist({ CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)', ITSAppUsesNonExemptEncryption: false, ...info }),
  );
  if (entitlements !== null)
    writeFileSync(
      join(dir, 'Voltrix', 'Voltrix.entitlements'),
      plist(entitlements ?? { 'aps-environment': 'development' }),
    );
  if (ring) writeFileSync(join(dir, 'Voltrix', 'ring_ios.wav'), ring);
  writeFileSync(
    join(dir, 'Voltrix.xcodeproj', 'project.pbxproj'),
    `buildSettings = {\n\t\t\t\tTARGETED_DEVICE_FAMILY = "${family}";\n};\nbuildSettings = {\n\t\t\t\tTARGETED_DEVICE_FAMILY = "${family}";\n};\n` +
      (ring ? '\t\t815065425ADE4375A390C511 /* ring_ios.wav in Resources */,\n' : ''),
  );
  return dir;
}

test('ios: the prebuilt iPhone project passes, and each missing part fails', () => {
  for (const app of Object.keys(APPS)) checkIos({ app, dir: iosProject(app), configs });
  assert.throws(
    () => checkIos({ app: 'client', dir: iosProject('client', { family: '1,2' }), configs }),
    /iPhone only/,
  );
  assert.throws(
    () => checkIos({ app: 'client', dir: iosProject('client', { entitlements: null }), configs }),
    /aps-environment/,
  );
  assert.throws(
    () =>
      checkIos({
        app: 'client',
        dir: iosProject('client', { info: { ITSAppUsesNonExemptEncryption: true } }),
        configs,
      }),
    /ITSAppUsesNonExemptEncryption false/,
  );
  const coachManifest = configs.coach({ android: { package: APPS.coach }, ios: {}, plugins: [], extra: {} }).ios
    .privacyManifests;
  assert.throws(
    () => checkIos({ app: 'client', dir: iosProject('client', { privacy: coachManifest }), configs }),
    /config\/stores\.js says/,
  );
  assert.throws(
    () => checkIos({ app: 'client', dir: iosProject('client', { privacy: { NSPrivacyTracking: true } }), configs }),
    /NSPrivacyTracking false/,
  );
  assert.throws(() => checkIos({ app: 'client', dir: iosProject('client', { ring: null }), configs }), /call ringtone/);
  assert.throws(
    () => checkIos({ app: 'client', dir: iosProject('client', { ring: wav(31.2) }), configs }),
    /31\.2 seconds/,
  );
});

test('ios: the call ringtone each app ships is a WAV under 30 seconds, and Android keeps its own', () => {
  for (const app of Object.keys(APPS)) {
    const sounds = join(ROOT, 'apps', app, 'assets', 'sounds');
    const seconds = wavSeconds(readFileSync(join(sounds, IOS_RING)));
    assert.ok(seconds > 20 && seconds < 30, `${app}: ${IOS_RING} is ${seconds} s`);
    // Android's calls channel keeps ring_long.wav: a channel's sound can't change once made.
    assert.ok(wavSeconds(readFileSync(join(sounds, 'ring_long.wav'))) > 30);
  }
  assert.ok(Number.isNaN(wavSeconds(Buffer.from('not a wav file'))));
});

test('plist reader: the shapes Apple and Expo write', () => {
  assert.deepEqual(readPlist(plist({ a: ['x', 'y&amp;z'], b: true, c: false, d: {} })), {
    a: ['x', 'y&z'],
    b: true,
    c: false,
    d: {},
  });
  assert.deepEqual(
    readPlist('<plist version="1.0"><dict><key>n</key><integer>3</integer><key>e</key><array/></dict></plist>'),
    {
      n: 3,
      e: [],
    },
  );
});
