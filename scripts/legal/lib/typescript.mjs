// The TypeScript module both apps import (apps/{coach,client}/src/components/legal/legal-content.ts): the text,
// formatted by prettier, then imported back to prove it holds exactly the model.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { TOP_KEYS } from './model.mjs';

// The exact prettier that formatted every legal-content.ts so far. Another version may lay the file out
// differently, so change this only together with a rebuild of both apps' files.
export const PRETTIER_VERSION = '3.8.1';
// The repo's prettier settings, given in full so no config file anywhere can change the result.
const PRETTIER_OPTIONS = [
  '--parser',
  'typescript',
  '--print-width',
  '120',
  '--single-quote',
  '--bracket-same-line',
  '--no-config',
  '--no-editorconfig',
];

const fail = (message) => {
  throw new Error(`legal text: ${message}`);
};

// Single-quoted literals (no string holds a straight apostrophe, a double quote or a backslash; checked).
const lit = (s) => {
  if (/['\\\n"]/.test(s)) fail('unexpected character in: ' + s);
  return `'${s}'`;
};
const val = (v) => {
  if (v === null) return 'null';
  if (typeof v === 'string') return lit(v);
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return `[${v.map(val).join(', ')}]`;
  return `{ ${Object.entries(v)
    .map(([k, x]) => `${k}: ${val(x)}`)
    .join(', ')} }`;
};

// The module's text before formatting. `j` is the model's json.
export function renderTypeScript(j) {
  if (Object.keys(j).join(',') !== TOP_KEYS.join(',')) fail('top keys ' + Object.keys(j).join(','));
  return `// The Terms of Service, the Health and Safety Notice, the Community Rules and the Privacy Policy, and the
// words on the screen everyone accepts before they use the app. The same file in Voltrix and Voltrix Coach.
//
// Final text for attorney review, ${j.TERMS_UPDATED}. It is generated from the reviewed source that also
// makes the attorney's copy, so the two always match: change the source and regenerate, never edit here.
//
// Rules for the text:
// - Plain words (the Consumer Protection Act asks for plain language). No markdown inside strings.
// - "{app}" shows as the name of the app being used: "Voltrix" or "Voltrix Coach".
// - \`important: true\` puts a block in a highlighted box (CPA s49: terms that limit what Voltrix is
//   responsible for, ask a person to accept a risk or cover a cost, or confirm a fact).
// - \`contact: true\` ends a block with the contact line (BUSINESS email, phone and website, or the honest
//   private-testing line while they are empty): every section that sends people to us has one.
// - A block titled "Part A. ...", "Part B. ..." or "Part C. ..." starts a part of the Terms.
//
// Versions: TERMS_VERSION is the day the version takes effect, 'YYYY-MM-DD' (a letter after it for a
// second version on the same day: '2026-10-11b'). The database records only versions it has published and
// keeps the newest one per account. Publishing a new one (supabase/migrations/20261011130000_terms.sql,
// section 3): add it to private.terms_versions when the builds that carry it ship, then set private.settings
// terms_version on the day it takes effect, which asks everyone to accept again. Keep the text of every
// version (git keeps this file's history).

export const TERMS_VERSION: string = ${val(j.TERMS_VERSION)};
export const TERMS_UPDATED: string = ${val(j.TERMS_UPDATED)};

export type LegalBlock = {
  title: string;
  paragraphs?: string[];
  points?: string[];
  important?: boolean;
  contact?: boolean;
};
export type LegalDoc = { id: 'terms' | 'health' | 'community'; title: string; intro: string[]; blocks: LegalBlock[] };

export const LEGAL_DOCS: LegalDoc[] = ${val(j.LEGAL_DOCS)};

// The Privacy Policy, as components/privacy-policy.tsx shows it (and the website, which runs that component).
// It isn't ticked on the acceptance screen, and it shows the version above. A section's \`after\` lines sit
// under its list; \`contact: true\` ends it with the contact line. In \`responsible\`, {name}, {registration},
// {address} and {informationOfficer} are filled in from BUSINESS, and a sentence whose detail is empty is left
// out.
export type PrivacySection = { title: string; intro?: string; points: string[]; after?: string[]; contact?: boolean };
export const PRIVACY: {
  title: string;
  intro: string[];
  sections: PrivacySection[];
  responsible: {
    title: string;
    who: string;
    whoRegistered: string;
    address: string;
    officer: string;
    ask: string;
    trainers: string;
    regulator: string;
    regulatorLines: string[];
  };
} = ${val(j.PRIVACY)};

export const ACCEPT_SCREEN: {
  title: string;
  lead: string;
  keyPoints: { title: string; body: string }[];
  important: string[];
  checks: { id: 'age' | 'terms' | 'health'; label: string }[];
  button: string;
  declineNote: string;
} = ${val(j.ACCEPT_SCREEN)};

// What changed since the version in \`from\`: shown at the top of the acceptance screen to someone signed in whose
// last accepted version is \`from\` or later and older than TERMS_VERSION, with the day this version takes
// effect. Never to a new sign-up. Each new version writes its own (no points: nothing shows).
export const WHATS_CHANGED: { from: string; title: string; points: string[] } = ${val(j.WHATS_CHANGED)};

// The Voltrix Coach Subscribe screen's short list. 'start' lines are only for a trainer starting their free
// trial, and only they contain the word "trial"; 'always' lines are for everyone. SUBSCRIPTION_SUMMARY keeps
// the plain texts for screens that hide lines with "trial" once a trial has ended.
export type SubscriptionLine = { text: string; when: 'start' | 'always' };
export const SUBSCRIPTION_LINES: SubscriptionLine[] = ${val(j.SUBSCRIPTION_LINES)};
export const SUBSCRIPTION_SUMMARY: string[] = SUBSCRIPTION_LINES.map((line) => line.text);

// Who runs Voltrix: the company, its registration, its contact details and its Information Officer. Each detail
// shows once it is filled in, and every contact line reads the email, phone and website; the address stays null
// while it is withheld (never the owner's home) and the phone until there is one. While name, address or email
// is null, the Android workflow warns on a test-group build and refuses a build for people outside the test group.
export const BUSINESS: {
  name: string | null;
  registration: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  informationOfficer: string | null;
} = ${val(j.BUSINESS)};
`;
}

// Runs prettier PRETTIER_VERSION: through npx (downloaded once, then cached), or the prettier binary named in
// the LEGAL_PRETTIER environment variable (for working offline; it must be the same version).
export function formatTypeScript(source) {
  const own = process.env.LEGAL_PRETTIER;
  const cmd = own || (process.platform === 'win32' ? 'npx.cmd' : 'npx');
  const pre = own ? [] : ['--yes', `prettier@${PRETTIER_VERSION}`];
  const run = (args, input) =>
    execFileSync(cmd, [...pre, ...args], {
      input,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: /\.(cmd|bat)$/i.test(cmd),
      maxBuffer: 64 * 1024 * 1024,
    });
  const attempt = () => {
    if (own) {
      const version = run(['--version']).trim();
      if (version !== PRETTIER_VERSION) fail(`LEGAL_PRETTIER is prettier ${version}; it must be ${PRETTIER_VERSION}`);
    }
    return run(PRETTIER_OPTIONS, source);
  };
  let error;
  for (let tries = own ? 1 : 2; tries > 0; tries -= 1) {
    try {
      return attempt();
    } catch (e) {
      if (e.message.startsWith('legal text:')) throw e;
      error = e;
      // Two builds at once (the tests run in parallel) can trip over npx's first download: wait, try again.
      if (tries > 1) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000);
    }
  }
  const detail = String(error.stderr || error.message)
    .trim()
    .split('\n')
    .slice(-3)
    .join(' ');
  fail(
    `could not run prettier ${PRETTIER_VERSION} (${own ? own : 'npx'}): ${detail}. Without internet, set ` +
      `LEGAL_PRETTIER to a prettier ${PRETTIER_VERSION} binary.`,
  );
}

// Imports the formatted module and checks that it exports exactly the model (Node 22.18 or newer reads
// TypeScript directly), and that the only @ in it are BUSINESS.email's and the Information Regulator's.
export async function checkReadsBack(formatted, j) {
  if (!process.features.typescript)
    fail(`checking legal-content.ts needs Node 22.18 or newer (this is ${process.version})`);
  const allowed = [j.BUSINESS.email, ...j.PRIVACY.responsible.regulatorLines.filter((l) => l.includes('@'))];
  let rest = formatted;
  for (const email of allowed) if (email) rest = rest.split(lit(email)).join('');
  if (/@/.test(rest)) fail("an @ in legal-content.ts outside BUSINESS.email and the Information Regulator's email");
  const dir = mkdtempSync(join(tmpdir(), 'voltrix-legal-'));
  try {
    const file = join(dir, 'legal-content.ts');
    writeFileSync(file, formatted);
    const back = await import(pathToFileURL(file).href);
    for (const k of TOP_KEYS) if (!isDeepStrictEqual(back[k], j[k])) fail(`legal-content.ts doesn't read back: ${k}`);
    const summary = j.SUBSCRIPTION_LINES.map((l) => l.text);
    if (!isDeepStrictEqual(back.SUBSCRIPTION_SUMMARY, summary)) fail(`legal-content.ts doesn't read back: summary`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The finished module: rendered, formatted and proven.
export async function buildTypeScript(j) {
  const formatted = formatTypeScript(renderTypeScript(j));
  await checkReadsBack(formatted, j);
  return formatted;
}
