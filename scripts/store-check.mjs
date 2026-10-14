#!/usr/bin/env node
// The store workflows' checks on a finished app, with no npm packages and no downloads. Each command exits 0 when the
// check passes and 1 with a plain message when it doesn't.
//
//   node scripts/store-check.mjs permissions --app client --apk app.apk [--aapt2 <path to aapt2>]
//     The Android permissions the app asks for must all be in store/permissions-<app>.txt, which is what the Data
//     safety form and Google Play's permission rules were answered for. With --aapt2, Android's own tool reads the
//     manifest too, and the two readings must agree.
//   node scripts/store-check.mjs pages --apk app.apk
//     Google Play's 16 KB page rule: every 64-bit native library is built for 16 KB pages, and stored in the APK
//     where a 16 KB phone can load it straight from the file.
//   node scripts/store-check.mjs signer --file app-release.aab --expect AA:BB:... [--apksigner <path>]
//     The file is signed with the expected certificate (SHA-256), and never with the public React Native test key.
//     Bundles are read with keytool, APKs with apksigner.
//   node scripts/store-check.mjs play-signer --file voltrix.apk --expect AA:BB:... [--apksigner <path>]
//     For Google Play's own copy of an app, which can carry more than one of Play's keys: the certificate Google Play
//     reports is one of the signers, and none is the test key. Prints every signer's SHA-256, for the App Links file.
//   node scripts/store-check.mjs privacy [--app client]
//     The iPhone privacy manifest in config/stores.js matches store/app-privacy.md (for both apps, or one), and lists
//     every "required reason" API that the app's libraries say they use (their PrivacyInfo.xcprivacy files in
//     node_modules; the pods CocoaPods downloads are only seen in the EAS build log).
//   node scripts/store-check.mjs ios --app client --dir apps/client/ios
//     After "expo prebuild --platform ios": the generated privacy manifest, the export answer, iPhone only, the
//     push entitlement, and the call ringtone (ring_ios.wav, in the app and under the 30 seconds an iPhone plays).
//
// scripts/tests/store-check.test.mjs tests every check, including that each one fails when it should.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

export const APPS = { client: 'com.voltrix.client', coach: 'com.voltrix.coach' };
// The key every React Native and Expo project ships for debug builds (android/app/debug.keystore). Anyone can sign
// with it, so a store build or an App Links file must never use it.
export const DEBUG_KEY =
  'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C';
// The iPhone call ringtone (config/push.js, supabase/functions/send-push/apns.ts).
export const IOS_RING = 'ring_ios.wav';

export class CheckError extends Error {}

// ---------- Reading an APK (a zip file) ----------

export function readZip(buffer) {
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new CheckError('Not a zip file (no end of central directory).');
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) throw new CheckError('The zip file is damaged.');
    const method = buffer.readUInt16LE(at + 10);
    const compressedSize = buffer.readUInt32LE(at + 20);
    const nameLength = buffer.readUInt16LE(at + 28);
    const extraLength = buffer.readUInt16LE(at + 30);
    const commentLength = buffer.readUInt16LE(at + 32);
    const local = buffer.readUInt32LE(at + 42);
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength);
    const dataOffset = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    entries.set(name, { name, method, compressedSize, dataOffset });
    at += 46 + nameLength + extraLength + commentLength;
  }
  const read = (name) => {
    const entry = entries.get(name);
    if (!entry) return null;
    const raw = buffer.subarray(entry.dataOffset, entry.dataOffset + entry.compressedSize);
    if (entry.method === 0) return raw;
    if (entry.method === 8) return inflateRawSync(raw);
    throw new CheckError(`${name} uses an unknown zip compression (${entry.method}).`);
  };
  return { entries, read };
}

// ---------- Android's binary XML (AndroidManifest.xml inside an APK) ----------

const ANDROID_NAME = 0x01010003;
const ANDROID_MAX_SDK = 0x01010271;

function stringPool(buf, off) {
  const headerSize = buf.readUInt16LE(off + 2);
  const count = buf.readUInt32LE(off + 8);
  const utf8 = (buf.readUInt32LE(off + 16) & 0x100) !== 0;
  const stringsStart = off + buf.readUInt32LE(off + 20);
  const out = [];
  for (let i = 0; i < count; i++) {
    let p = stringsStart + buf.readUInt32LE(off + headerSize + i * 4);
    if (utf8) {
      p += buf[p] & 0x80 ? 2 : 1; // length in characters, then in bytes
      let n = buf[p++];
      if (n & 0x80) n = ((n & 0x7f) << 8) | buf[p++];
      out.push(buf.toString('utf8', p, p + n));
    } else {
      let n = buf.readUInt16LE(p);
      p += 2;
      if (n & 0x8000) {
        n = ((n & 0x7fff) << 16) | buf.readUInt16LE(p);
        p += 2;
      }
      out.push(buf.toString('utf16le', p, p + n * 2));
    }
  }
  return out;
}

// Every element of the manifest, with its attributes by name (android:name is "name").
export function readBinaryXml(buf) {
  if (buf.readUInt16LE(0) !== 0x0003) throw new CheckError('AndroidManifest.xml is not Android binary XML.');
  let pool = [];
  let ids = [];
  const elements = [];
  for (let off = buf.readUInt16LE(2); off < buf.length; ) {
    const type = buf.readUInt16LE(off);
    const size = buf.readUInt32LE(off + 4);
    if (size < 8) throw new CheckError('AndroidManifest.xml is damaged.');
    if (type === 0x0001) pool = stringPool(buf, off);
    else if (type === 0x0180) for (let p = off + 8; p < off + size; p += 4) ids.push(buf.readUInt32LE(p));
    else if (type === 0x0102) {
      const name = pool[buf.readUInt32LE(off + 20)];
      const attributeStart = buf.readUInt16LE(off + 24);
      const attributeSize = buf.readUInt16LE(off + 26);
      const attributeCount = buf.readUInt16LE(off + 28);
      const attributes = {};
      for (let i = 0; i < attributeCount; i++) {
        const a = off + 16 + attributeStart + i * attributeSize;
        const nameIndex = buf.readUInt32LE(a + 4);
        const raw = buf.readUInt32LE(a + 8);
        const valueType = buf[a + 15];
        const data = buf.readUInt32LE(a + 16);
        // Attribute names are found by resource id first, because a shrunk app can blank them in the string pool.
        const id = ids[nameIndex];
        const key =
          id === ANDROID_NAME
            ? 'name'
            : id === ANDROID_MAX_SDK
              ? 'maxSdkVersion'
              : pool[nameIndex] || `#${id ?? nameIndex}`;
        attributes[key] = raw !== 0xffffffff ? pool[raw] : valueType === 0x03 ? pool[data] : data;
      }
      elements.push({ name, attributes });
    }
    off += size;
  }
  return elements;
}

export function apkManifest(apkBuffer) {
  const xml = readZip(apkBuffer).read('AndroidManifest.xml');
  if (!xml) throw new CheckError('The APK has no AndroidManifest.xml.');
  const elements = readBinaryXml(xml);
  const manifest = elements.find((e) => e.name === 'manifest');
  return { package: manifest?.attributes.package, elements };
}

// ---------- permissions ----------

// store/permissions-<app>.txt: one permission per line, {package} for the app's id, notes after #.
export function readAllowList(text, pkg) {
  const allowed = new Set();
  for (const line of text.split('\n')) {
    const name = line.replace(/#.*/, '').trim();
    if (!name) continue;
    if (!/^[\w.{}]+$/.test(name)) throw new CheckError(`"${name}" in the permission list isn't a permission name.`);
    allowed.add(name.replace('{package}', pkg));
  }
  return allowed;
}

export function requestedPermissions(elements) {
  return [
    ...new Set(
      elements
        .filter((e) => e.name === 'uses-permission' || e.name === 'uses-permission-sdk-23')
        .map((e) => e.attributes.name),
    ),
  ].sort();
}

// The output of "aapt2 dump permissions": uses-permission: name='android.permission.CAMERA' (maxSdkVersion=...)
export function parseAapt2Permissions(text) {
  return [...new Set([...text.matchAll(/^uses-permission(?:-sdk-23)?: name='([^']+)'/gm)].map((m) => m[1]))].sort();
}

export function checkPermissions({ app, apkBuffer, allowText, blocked = [], aapt2Text }) {
  const pkg = APPS[app];
  const { package: found, elements } = apkManifest(apkBuffer);
  if (found !== pkg) throw new CheckError(`This APK is ${found}, not ${pkg}.`);
  const allowed = readAllowList(allowText, pkg);
  const asked = requestedPermissions(elements);
  if (!asked.includes('android.permission.INTERNET'))
    throw new CheckError('No INTERNET permission was found, so the manifest was not read properly.');
  if (aapt2Text !== undefined) {
    const theirs = parseAapt2Permissions(aapt2Text);
    if (theirs.join() !== asked.join())
      throw new CheckError(
        `aapt2 reads different permissions: ${theirs.join(', ')} (this script read ${asked.join(', ')}).`,
      );
  }
  const errors = [];
  for (const name of blocked)
    if (allowed.has(name))
      errors.push(`${name} is blocked in config/stores.js but allowed in store/permissions-${app}.txt.`);
  for (const name of asked)
    if (!allowed.has(name))
      errors.push(
        `The app asks for ${name}, which store/permissions-${app}.txt doesn't allow. Find which library adds it; block it in config/stores.js, or add it to the list (and to the store forms) if the app really needs it.`,
      );
  if (errors.length) throw new CheckError(errors.join('\n'));
  const unused = [...allowed].filter((name) => !asked.includes(name));
  return { asked, unused };
}

// ---------- 16 KB pages ----------

const PAGE = 16384;

// The alignment of each loadable segment of a 64-bit ELF file (a native library).
export function elfLoadAlignments(buf) {
  if (buf.readUInt32BE(0) !== 0x7f454c46) throw new CheckError('Not an ELF file.');
  if (buf[4] !== 2) return null; // 32-bit: 16 KB phones are all 64-bit
  if (buf[5] !== 1) throw new CheckError('Big-endian ELF files are not expected in an Android app.');
  const phoff = Number(buf.readBigUInt64LE(32));
  const phentsize = buf.readUInt16LE(54);
  const phnum = buf.readUInt16LE(56);
  const out = [];
  for (let i = 0; i < phnum; i++) {
    const p = phoff + i * phentsize;
    if (buf.readUInt32LE(p) === 1) out.push(Number(buf.readBigUInt64LE(p + 48))); // PT_LOAD: p_align
  }
  return out;
}

export function checkPages(apkBuffer) {
  const zip = readZip(apkBuffer);
  const errors = [];
  let checked = 0;
  for (const entry of zip.entries.values()) {
    const m = entry.name.match(/^lib\/(arm64-v8a|x86_64)\/[^/]+\.so$/);
    if (!m) continue;
    checked++;
    const aligns = elfLoadAlignments(zip.read(entry.name));
    if (!aligns) {
      errors.push(`${entry.name} is a 32-bit library in a 64-bit folder.`);
      continue;
    }
    const small = aligns.filter((a) => a < PAGE);
    if (small.length) errors.push(`${entry.name} is built for ${Math.min(...small)}-byte pages, not 16 KB.`);
    if (entry.method === 0 && entry.dataOffset % PAGE !== 0)
      errors.push(`${entry.name} is stored ${entry.dataOffset % PAGE} bytes off a 16 KB boundary in the APK.`);
  }
  if (errors.length) throw new CheckError(errors.join('\n'));
  return { checked };
}

// ---------- Signer ----------

export function normalizeFingerprint(value) {
  const hex = String(value ?? '')
    .replace(/[:\s]/g, '')
    .toUpperCase();
  if (!/^[0-9A-F]{64}$/.test(hex)) throw new CheckError(`"${value}" isn't a SHA-256 fingerprint.`);
  return hex.match(/../g).join(':');
}

// keytool -printcert -jarfile prints "SHA256: AA:BB:..." for each signer; apksigner prints
// "Signer #1 certificate SHA-256 digest: aabb...".
export function signerFingerprints(text) {
  const keytool = [...text.matchAll(/SHA-?256:\s*([0-9A-Fa-f:]{95})/g)].map((m) => m[1]);
  const apksigner = [...text.matchAll(/certificate SHA-256 digest:\s*([0-9a-fA-F]{64})/g)].map((m) => m[1]);
  return [...new Set([...keytool, ...apksigner].map(normalizeFingerprint))];
}

export function checkSigner(text, expect) {
  const found = signerFingerprints(text);
  if (!found.length) throw new CheckError('The file is not signed (no certificate found).');
  if (found.includes(DEBUG_KEY))
    throw new CheckError('The file is signed with the public React Native test key. A store build must never be.');
  const want = normalizeFingerprint(expect);
  if (found.length !== 1 || found[0] !== want)
    throw new CheckError(`The file is signed with ${found.join(' and ')}, not the expected ${want}.`);
  return want;
}

// Google Play's own copy of an app can be signed by more than one of Play's keys: new apps get "hybrid" signing with
// three keys, and a newer key signs alongside an older one for older phones. So the certificate Google Play reports
// must be among the signers rather than the only one. Returns every signer, for the App Links file.
export function checkPlaySigner(text, expect) {
  const found = signerFingerprints(text);
  if (!found.length) throw new CheckError('The file is not signed (no certificate found).');
  if (found.includes(DEBUG_KEY))
    throw new CheckError('The file is signed with the public React Native test key. A store build must never be.');
  const want = normalizeFingerprint(expect);
  if (!found.includes(want))
    throw new CheckError(`The file is signed with ${found.join(' and ')}, and none of them is Google Play's ${want}.`);
  return found;
}

// ---------- Apple: privacy manifest ----------

// Labels used in store/app-privacy.md, as Apple's identifiers (NSPrivacyCollectedDataType<id>).
const APPLE_TYPES = {
  'Contact Info: Name': ['Name'],
  'Contact Info: Email Address': ['EmailAddress'],
  'Contact Info: Phone Number': ['PhoneNumber'],
  'Contact Info: Physical Address': ['PhysicalAddress'],
  'Contact Info: Other User Contact Info': ['OtherUserContactInfo'],
  'Health & Fitness: Health': ['Health'],
  'Health & Fitness: Fitness': ['Fitness'],
  'Financial Info': ['PaymentInfo', 'CreditInfo', 'OtherFinancialInfo'],
  'Financial Info: Payment Info': ['PaymentInfo'],
  'Financial Info: Credit Info': ['CreditInfo'],
  'Financial Info: Other Financial Info': ['OtherFinancialInfo'],
  'Location: Precise Location': ['PreciseLocation'],
  'Location: Coarse Location': ['CoarseLocation'],
  'Sensitive Info': ['SensitiveInfo'],
  Contacts: ['Contacts'],
  'User Content: Emails or Text Messages': ['EmailsOrTextMessages'],
  'User Content: Photos or Videos': ['PhotosorVideos'],
  'User Content: Audio Data': ['AudioData'],
  'User Content: Gameplay Content': ['GameplayContent'],
  'User Content: Customer Support': ['CustomerSupport'],
  'User Content: Other User Content': ['OtherUserContent'],
  'Browsing History': ['BrowsingHistory'],
  'Search History': ['SearchHistory'],
  'Identifiers: User ID': ['UserID'],
  'Identifiers: Device ID': ['DeviceID'],
  Purchases: ['PurchaseHistory'],
  'Usage Data: Product Interaction': ['ProductInteraction'],
  'Usage Data: Advertising Data': ['AdvertisingData'],
  'Usage Data: Other Usage Data': ['OtherUsageData'],
  Diagnostics: ['CrashData', 'PerformanceData', 'OtherDiagnosticData'],
  Surroundings: ['EnvironmentScanning'],
  Body: ['Hands', 'Head'],
  'Other Data Types': ['OtherDataTypes'],
};

// The answers in store/app-privacy.md for one app: the types marked Yes, and the types marked No.
export function readAppPrivacy(markdown, pkg) {
  const section = markdown.split(/^## /m).find((part) => part.split('\n')[0].includes(`(${pkg})`));
  if (!section) throw new CheckError(`store/app-privacy.md has no section for ${pkg}.`);
  const yes = new Set();
  const no = new Set();
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim());
    if (cells.length < 4 || !/^(Yes|No)$/.test(cells[2])) continue;
    let category = '';
    for (const part of cells[1].split(/,\s*/)) {
      // "Contact Info: Physical Address, Other User Contact Info": the category carries on to the next names.
      const label = part.includes(':') || !category || APPLE_TYPES[part] ? part : `${category}: ${part}`;
      if (part.includes(':')) category = part.split(':')[0];
      const ids = APPLE_TYPES[label];
      if (!ids) throw new CheckError(`store/app-privacy.md: "${label}" isn't one of Apple's data types.`);
      for (const id of ids) (cells[2] === 'Yes' ? yes : no).add(id);
    }
  }
  return { yes, no };
}

// A small reader for Apple's XML property lists (enough for privacy manifests, Info.plist and entitlements).
export function readPlist(xml) {
  const tokens = [
    ...xml.replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)(\w+)[^>]*?(\/?)>([^<]*)/g),
  ];
  let i = 0;
  const unescape = (s) =>
    s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  function value() {
    const [, close, tag, selfClose, text] = tokens[i++];
    if (close) throw new CheckError(`Unexpected </${tag}> in the property list.`);
    if (tag === 'plist') {
      const inner = value();
      i++; // </plist>
      return inner;
    }
    if (tag === 'true' || tag === 'false') return tag === 'true';
    if (selfClose) return tag === 'dict' ? {} : tag === 'array' ? [] : '';
    if (tag === 'string' || tag === 'integer' || tag === 'real' || tag === 'date' || tag === 'data') {
      i++; // the closing tag
      return tag === 'integer' || tag === 'real' ? Number(text) : unescape(text);
    }
    if (tag === 'array') {
      const out = [];
      while (!(tokens[i][1] && tokens[i][2] === 'array')) out.push(value());
      i++;
      return out;
    }
    if (tag === 'dict') {
      const out = {};
      while (!(tokens[i][1] && tokens[i][2] === 'dict')) {
        const [, , keyTag, , key] = tokens[i++];
        if (keyTag !== 'key') throw new CheckError('A property list dict has a value without a key.');
        i++; // </key>
        out[unescape(key)] = value();
      }
      i++;
      return out;
    }
    throw new CheckError(`Unexpected <${tag}> in the property list.`);
  }
  return value();
}

export function loadStoreConfig(root = ROOT) {
  const configs = {};
  for (const app of Object.keys(APPS)) configs[app] = require(join(root, 'apps', app, 'config', 'stores.js'));
  return configs;
}

// Every PrivacyInfo.xcprivacy that the app's libraries ship (outside their examples and tests).
export function libraryPrivacyFiles(nodeModules) {
  const out = [];
  const walk = (dir, depth) => {
    let names;
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names) {
      if (/^(example|examples|test|tests|__tests__|fixtures|android|\.bin)$/.test(name)) continue;
      const path = join(dir, name);
      if (name === 'PrivacyInfo.xcprivacy') out.push(path);
      else if (depth < 8) {
        let isDir = false;
        try {
          isDir = statSync(path).isDirectory();
        } catch {
          // a broken link
        }
        if (isDir) walk(path, depth + 1);
      }
    }
  };
  walk(nodeModules, 0);
  return out.sort();
}

export function checkPrivacy({ root = ROOT, markdown, configs = loadStoreConfig(root), libraryFiles, apps } = {}) {
  const errors = [];
  const text = markdown ?? readFileSync(join(root, 'store', 'app-privacy.md'), 'utf8');
  for (const [app, pkg] of Object.entries(APPS)) {
    if (apps && !apps.includes(app)) continue;
    const { COLLECTED, ACCESSED_APIS } = configs[app];
    const declared = new Set(COLLECTED[pkg]);
    const { yes, no } = readAppPrivacy(text, pkg);
    for (const id of yes)
      if (!declared.has(id))
        errors.push(`${app}: store/app-privacy.md says ${id} is collected; config/stores.js doesn't.`);
    for (const id of declared) {
      if (no.has(id))
        errors.push(`${app}: config/stores.js declares ${id}; store/app-privacy.md says it isn't collected.`);
      else if (!yes.has(id))
        errors.push(`${app}: config/stores.js declares ${id}, which store/app-privacy.md doesn't list.`);
    }
    const files = libraryFiles?.[app] ?? libraryPrivacyFiles(join(root, 'apps', app, 'node_modules'));
    if (!files.length) errors.push(`${app}: no library privacy manifests found (run npm ci in apps/${app} first).`);
    for (const file of files) {
      const plist = readPlist(readFileSync(file, 'utf8'));
      for (const api of plist.NSPrivacyAccessedAPITypes ?? []) {
        const listed = ACCESSED_APIS[api.NSPrivacyAccessedAPIType] ?? [];
        for (const reason of api.NSPrivacyAccessedAPITypeReasons ?? [])
          if (!listed.includes(reason))
            errors.push(
              `${app}: ${relative(root, file)} uses ${api.NSPrivacyAccessedAPIType} for reason ${reason}, which config/stores.js (ACCESSED_APIS) doesn't list.`,
            );
      }
      if (plist.NSPrivacyTracking === true) errors.push(`${app}: ${relative(root, file)} says it tracks people.`);
    }
  }
  if (errors.length) throw new CheckError(errors.join('\n'));
}

// The iPhone project that "expo prebuild --platform ios" made.
export function checkIos({ app, dir, configs = loadStoreConfig() }) {
  const pkg = APPS[app];
  const { COLLECTED, ACCESSED_APIS } = configs[app];
  const errors = [];
  const target = readdirSync(dir).find((name) => existsSync(join(dir, name, 'PrivacyInfo.xcprivacy')));
  if (!target) throw new CheckError(`No PrivacyInfo.xcprivacy in ${dir}: the privacy manifest wasn't made.`);
  const privacy = readPlist(readFileSync(join(dir, target, 'PrivacyInfo.xcprivacy'), 'utf8'));
  if (privacy.NSPrivacyTracking !== false) errors.push('The privacy manifest must say NSPrivacyTracking false.');
  const collected = (privacy.NSPrivacyCollectedDataTypes ?? []).map((t) => t.NSPrivacyCollectedDataType);
  const want = COLLECTED[pkg].map((id) => `NSPrivacyCollectedDataType${id}`);
  if (collected.slice().sort().join() !== want.slice().sort().join())
    errors.push(`The privacy manifest lists ${collected.join(', ')}; config/stores.js says ${want.join(', ')}.`);
  for (const type of privacy.NSPrivacyCollectedDataTypes ?? [])
    if (type.NSPrivacyCollectedDataTypeTracking !== false || type.NSPrivacyCollectedDataTypeLinked !== true)
      errors.push(`${type.NSPrivacyCollectedDataType} must be linked to the person and not used for tracking.`);
  for (const [api, reasons] of Object.entries(ACCESSED_APIS)) {
    const found = (privacy.NSPrivacyAccessedAPITypes ?? []).find((t) => t.NSPrivacyAccessedAPIType === api);
    if (!found || reasons.some((r) => !found.NSPrivacyAccessedAPITypeReasons.includes(r)))
      errors.push(`The privacy manifest is missing ${api} (${reasons.join(', ')}).`);
  }
  const info = readPlist(readFileSync(join(dir, target, 'Info.plist'), 'utf8'));
  if (info.ITSAppUsesNonExemptEncryption !== false)
    errors.push('Info.plist must say ITSAppUsesNonExemptEncryption false (config/stores.js).');
  if (info.CFBundleIdentifier !== pkg && info.CFBundleIdentifier !== '$(PRODUCT_BUNDLE_IDENTIFIER)')
    errors.push(`Info.plist has the bundle id ${info.CFBundleIdentifier}.`);
  const entitlements = join(dir, target, `${target}.entitlements`);
  const aps = existsSync(entitlements) ? readPlist(readFileSync(entitlements, 'utf8'))['aps-environment'] : undefined;
  if (!aps)
    errors.push('The push entitlement (aps-environment) is missing, so the iPhone app could get no notifications.');
  const project = readdirSync(dir).find((name) => name.endsWith('.xcodeproj'));
  const pbx = project ? readFileSync(join(dir, project, 'project.pbxproj'), 'utf8') : '';
  const families = [...pbx.matchAll(/TARGETED_DEVICE_FAMILY = "?([\d,]+)"?;/g)].map((m) => m[1]);
  if (!families.length || families.some((f) => f !== '1'))
    errors.push(`The app must be for iPhone only (TARGETED_DEVICE_FAMILY 1), not ${families.join(', ') || 'unknown'}.`);
  // send-push rings an iPhone with this sound by name (config/push.js adds it); without it, calls ring like a message.
  const ring = join(dir, target, IOS_RING);
  if (!pbx.includes(`${IOS_RING} in Resources`) || !existsSync(ring))
    errors.push(`The call ringtone (${IOS_RING}) isn't in the iPhone app, so a call would sound like a message.`);
  else {
    const seconds = wavSeconds(readFileSync(ring));
    if (!(seconds < 30))
      errors.push(
        `${IOS_RING} is ${seconds} seconds long; an iPhone plays a notification sound only under 30 seconds.`,
      );
  }
  if (errors.length) throw new CheckError(errors.join('\n'));
}

// The length of a WAV file in seconds (its data size over the bytes per second in its format), or NaN.
export function wavSeconds(buf) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE')
    return NaN;
  let byteRate = 0;
  for (let off = 12; off + 8 <= buf.length; ) {
    const id = buf.toString('latin1', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') byteRate = buf.readUInt32LE(off + 16);
    if (id === 'data') return byteRate ? Math.round((size / byteRate) * 100) / 100 : NaN;
    off += 8 + size + (size % 2);
  }
  return NaN;
}

// ---------- Command line ----------

function options(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--')) throw new CheckError(`Unexpected argument ${argv[i]}.`);
    out[argv[i].slice(2)] = argv[i + 1];
  }
  return out;
}

function appOption(opts) {
  if (!APPS[opts.app]) throw new CheckError('--app must be client or coach.');
  return opts.app;
}

export function main(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv;
  const opts = options(rest);
  if (command === 'permissions') {
    const app = appOption(opts);
    const { BLOCKED_PERMISSIONS } = loadStoreConfig()[app];
    const aapt2Text = opts.aapt2
      ? execFileSync(opts.aapt2, ['dump', 'permissions', opts.apk], { encoding: 'utf8' })
      : undefined;
    const { asked, unused } = checkPermissions({
      app,
      apkBuffer: readFileSync(opts.apk),
      allowText: readFileSync(join(ROOT, 'store', `permissions-${app}.txt`), 'utf8'),
      blocked: BLOCKED_PERMISSIONS,
      aapt2Text,
    });
    const notes = unused.map((name) => `Allowed but not asked for (fine, or tidy the list): ${name}`);
    return [`Permissions are all allowed (${asked.length}): ${asked.join(', ')}`, ...notes].join('\n');
  }
  if (command === 'pages') {
    const { checked } = checkPages(readFileSync(opts.apk));
    if (!checked) throw new CheckError('No 64-bit native libraries found in the APK, so nothing was checked.');
    return `All ${checked} 64-bit native libraries are ready for 16 KB pages.`;
  }
  if (command === 'signer') {
    if (!opts.expect) throw new CheckError('--expect is empty: set the fingerprint the file must be signed with.');
    const text = /\.apk$/i.test(opts.file)
      ? execFileSync(opts.apksigner || 'apksigner', ['verify', '--print-certs', opts.file], { encoding: 'utf8' })
      : execFileSync('keytool', ['-printcert', '-jarfile', opts.file], { encoding: 'utf8' });
    return `Signed with ${checkSigner(text, opts.expect)}.`;
  }
  if (command === 'play-signer') {
    if (!opts.expect) throw new CheckError('--expect is empty: set the fingerprint Google Play reported.');
    const text = execFileSync(opts.apksigner || 'apksigner', ['verify', '--print-certs', opts.file], {
      encoding: 'utf8',
    });
    return checkPlaySigner(text, opts.expect).join('\n');
  }
  if (command === 'privacy') {
    checkPrivacy({ apps: opts.app ? [appOption(opts)] : undefined });
    return 'The privacy manifests match store/app-privacy.md and list every API the libraries use.';
  }
  if (command === 'ios') {
    checkIos({ app: appOption(opts), dir: opts.dir });
    return 'The iPhone project has the privacy manifest, the export answer, iPhone only, the push entitlement and the call ringtone.';
  }
  throw new CheckError('Usage: store-check.mjs permissions|pages|signer|play-signer|privacy|ios ...');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    process.stdout.write(main() + '\n');
  } catch (error) {
    process.stderr.write((error instanceof CheckError ? error.message : `Check failed: ${error.message}`) + '\n');
    process.exit(1);
  }
}
