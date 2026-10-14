// Turns the content in ../content into the app format (what legal-content.ts exports), and refuses anything
// that would show wrong in the apps: an unknown cross-reference, a gap in the section numbers, Markdown or a
// straight apostrophe or double quote inside the text, a placeholder other than {app} (and the Business details
// blanks in the Privacy Policy's "Who is responsible"), a version date that doesn't match.
import { BUSINESS } from '../content/business.mjs';
import { acceptScreen } from '../content/acceptance.mjs';
import { community } from '../content/community.mjs';
import { health } from '../content/health.mjs';
import { privacy } from '../content/privacy.mjs';
import { subscriptionLines } from '../content/subscription.mjs';
import { terms } from '../content/terms.mjs';
import { TERMS_UPDATED, TERMS_VERSION } from '../content/version.mjs';
import { whatsChanged } from '../content/whats-changed.mjs';

// Everything the build reads. Tests pass a changed copy to buildModel to try out a change.
export const CONTENT = {
  TERMS_VERSION,
  TERMS_UPDATED,
  BUSINESS,
  terms,
  health,
  community,
  privacy,
  acceptScreen,
  subscriptionLines,
  whatsChanged,
};

export const TOP_KEYS = [
  'TERMS_VERSION',
  'TERMS_UPDATED',
  'LEGAL_DOCS',
  'PRIVACY',
  'ACCEPT_SCREEN',
  'WHATS_CHANGED',
  'SUBSCRIPTION_LINES',
  'BUSINESS',
];
export const BUSINESS_KEYS = ['name', 'registration', 'address', 'email', 'phone', 'website', 'informationOfficer'];
export const VERSION_FORMAT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z]?$/;
export const MAX_WHATS_CHANGED = 4;

const DOC_KEYS = ['id', 'title', 'intro', 'blocks'];
const BLOCK_KEYS = ['key', 'num', 'title', 'paragraphs', 'points', 'important', 'contact', 'basis', 'flag'];
const PRIVACY_KEYS = ['title', 'intro', 'sections', 'responsible'];
const PRIVACY_SECTION_KEYS = ['title', 'intro', 'points', 'after', 'contact', 'basis', 'flag'];
const PRIVACY_POINT_KEYS = ['text', 'basis', 'flag'];
// "Who is responsible": its sentences, in this order, and the Business details blank each one fills in (the
// apps leave a sentence out while its detail is empty).
export const RESPONSIBLE_KEYS = [
  'title',
  'who',
  'whoRegistered',
  'address',
  'officer',
  'ask',
  'trainers',
  'regulator',
  'regulatorLines',
];
const RESPONSIBLE_BLANKS = {
  who: ['{name}'],
  whoRegistered: ['{name}', '{registration}'],
  address: ['{address}'],
  officer: ['{informationOfficer}'],
};
// The one email address the Privacy Policy may show: where to complain to the Information Regulator.
const REGULATOR_EMAIL = /^[A-Za-z]+@inforegulator\.org\.za$/;
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
// Free mail services: a business address on one of these would look unprofessional and isn't Voltrix's own.
const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|aol|proton|protonmail)\./i;

export const curly = (s) => s.replace(/'/g, '’');
export const words = (arr) => arr.join(' ').split(/\s+/).filter(Boolean).length;

const fail = (message) => {
  throw new Error(`legal text: ${message}`);
};

// The day a version takes effect, in words: '2026-10-13' and '2026-10-13b' are '13 October 2026'.
export function versionDay(version) {
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})[a-z]?$/.exec(version);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

// Checks on the source itself, before anything is built, with messages that say where to look.
function checkSource(c) {
  if (typeof c.TERMS_VERSION !== 'string' || !versionDay(c.TERMS_VERSION)) {
    fail(`TERMS_VERSION '${c.TERMS_VERSION}' must be a real date, 'YYYY-MM-DD' (a letter after it is allowed)`);
  }
  if (c.TERMS_UPDATED !== versionDay(c.TERMS_VERSION)) {
    fail(`TERMS_UPDATED '${c.TERMS_UPDATED}' must be '${versionDay(c.TERMS_VERSION)}', the day in TERMS_VERSION`);
  }

  const b = c.BUSINESS;
  if (!b || Object.keys(b).join(',') !== BUSINESS_KEYS.join(',')) {
    fail(`BUSINESS must have exactly these keys, in this order: ${BUSINESS_KEYS.join(', ')}`);
  }
  for (const k of BUSINESS_KEYS) {
    const v = b[k];
    if (v === null) continue;
    if (typeof v !== 'string' || !v.trim() || v !== v.trim() || /\s\s/.test(v)) {
      fail(`BUSINESS.${k} must be null or plain text without extra spaces`);
    }
  }
  if (b.registration !== null && !/^[0-9]{4}\/[0-9]{6}\/[0-9]{2}$/.test(b.registration)) {
    fail(`BUSINESS.registration '${b.registration}' must be a CIPC number like 2026/807973/07`);
  }
  if (b.email !== null) {
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(b.email)) {
      fail(`BUSINESS.email '${b.email}' is not an email address`);
    }
    if (FREE_MAIL.test(b.email)) fail(`BUSINESS.email must be a Voltrix address (like hello@getvoltrix.app)`);
  }
  if (b.phone !== null && !/^\+[1-9][0-9 ]{6,18}[0-9]$/.test(b.phone)) {
    fail(`BUSINESS.phone '${b.phone}' must be in international format, like '+27 53 123 4567'`);
  }
  if (b.website !== null && !/^(https:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/[^\s@]*)?$/i.test(b.website)) {
    fail(`BUSINESS.website '${b.website}' must be a web address like getvoltrix.app`);
  }

  for (const [name, doc, id] of [
    ['terms.mjs', c.terms, 'terms'],
    ['health.mjs', c.health, 'health'],
    ['community.mjs', c.community, 'community'],
  ]) {
    if (doc.id !== id) fail(`${name}: id must be '${id}'`);
    for (const k of Object.keys(doc)) if (!DOC_KEYS.includes(k)) fail(`${name}: unknown field '${k}'`);
    const keys = new Set();
    doc.blocks.forEach((block, i) => {
      const where = `${name}, block ${i + 1} (${block.title})`;
      for (const k of Object.keys(block)) if (!BLOCK_KEYS.includes(k)) fail(`${where}: unknown field '${k}'`);
      if ('num' in block && block.num !== false) fail(`${where}: num can only be false`);
      if ('important' in block && block.important !== true) fail(`${where}: important can only be true`);
      if ('contact' in block && block.contact !== true) fail(`${where}: contact can only be true`);
      if (block.key !== undefined) {
        if (!/^[a-zA-Z]+$/.test(block.key)) fail(`${where}: key '${block.key}' must be letters only`);
        if (keys.has(block.key)) fail(`${where}: key '${block.key}' is used twice`);
        keys.add(block.key);
      }
      if (id === 'terms' && block.num !== false && !block.key) fail(`${where}: a numbered section needs a key`);
      if (id !== 'terms' && ('key' in block || 'num' in block)) fail(`${where}: only Terms sections have key and num`);
    });
  }

  const p = c.privacy;
  if (Object.keys(p).join(',') !== PRIVACY_KEYS.join(',')) {
    fail(`privacy.mjs must have exactly these fields, in this order: ${PRIVACY_KEYS.join(', ')}`);
  }
  if (!Array.isArray(p.intro) || !p.intro.length) fail('privacy.mjs: intro must be a list of paragraphs');
  if (!Array.isArray(p.sections) || !p.sections.length) fail('privacy.mjs: sections is empty');
  const titles = new Set();
  p.sections.forEach((section, i) => {
    const where = `privacy.mjs, section ${i + 1} (${section.title})`;
    for (const k of Object.keys(section)) if (!PRIVACY_SECTION_KEYS.includes(k)) fail(`${where}: unknown field '${k}'`);
    if (titles.has(section.title)) fail(`${where}: two sections have this title`);
    titles.add(section.title);
    if (!Array.isArray(section.points) || !section.points.length) fail(`${where}: a section needs points`);
    if ('contact' in section && section.contact !== true) fail(`${where}: contact can only be true`);
    if ('intro' in section && typeof section.intro !== 'string') fail(`${where}: intro is one line of text`);
    if ('after' in section && (!Array.isArray(section.after) || !section.after.length)) {
      fail(`${where}: after must be a list of lines`);
    }
    section.points.forEach((point, j) => {
      if (typeof point === 'string') return;
      if (!point || typeof point.text !== 'string') fail(`${where}, point ${j + 1}: a point is text or { text }`);
      for (const k of Object.keys(point)) {
        if (!PRIVACY_POINT_KEYS.includes(k)) fail(`${where}, point ${j + 1}: unknown field '${k}'`);
      }
      if (!point.basis && !point.flag) fail(`${where}, point ${j + 1}: write it as plain text when it has no note`);
    });
  });
  const r = p.responsible;
  if (!r || Object.keys(r).join(',') !== RESPONSIBLE_KEYS.join(',')) {
    fail(`privacy.mjs: responsible must have exactly these fields, in this order: ${RESPONSIBLE_KEYS.join(', ')}`);
  }
  for (const [k, blanks] of Object.entries(RESPONSIBLE_BLANKS)) {
    const found = r[k].match(/\{[^}]*\}/g) ?? [];
    if (found.join(',') !== blanks.join(',')) {
      fail(`privacy.mjs: responsible.${k} must have ${blanks.join(' and ')}, once each and nothing else in braces`);
    }
  }
  if (!Array.isArray(r.regulatorLines) || !r.regulatorLines.length) {
    fail('privacy.mjs: responsible.regulatorLines must be a list of lines');
  }
}

// A Privacy Policy point's text (a point with a note for the attorney is { text, basis, flag }).
export const pointText = (point) => (typeof point === 'string' ? point : point.text);

// Builds the app format from the content: { json, docs, privacy, stats }. `json` is what legal-content.ts
// exports (and out/legal-content.json holds); `docs` are the three documents with their section numbers and the
// attorney's notes, and `privacy` the Privacy Policy's notes, for the Markdown. Throws on anything wrong.
export function buildModel(content = CONTENT) {
  checkSource(content);
  const c = content;

  // Number the Terms sections ("In short" and the part headers have none), then turn every {{ref:key}}, in
  // any document or note, into the number of that Terms section.
  const nums = {};
  let n = 0;
  for (const b of c.terms.blocks) {
    if (b.num === false) continue;
    n += 1;
    nums[b.key] = n;
  }
  const resolve = (s, where) =>
    s.replace(/\{\{ref:([^}]*)\}\}/g, (_, k) => {
      if (!nums[k]) fail(`${where}: unknown reference {{ref:${k}}} (no numbered Terms section has key '${k}')`);
      return String(nums[k]);
    });
  const resolveDoc = (doc, numbered) => ({
    ...doc,
    intro: doc.intro.map((s) => resolve(s, `${doc.id} intro`)),
    blocks: doc.blocks.map((b) => {
      const where = `${doc.id}, ${b.title}`;
      return {
        ...b,
        title: numbered && b.num !== false ? `${nums[b.key]}. ${resolve(b.title, where)}` : resolve(b.title, where),
        paragraphs: b.paragraphs?.map((s) => resolve(s, where)),
        points: b.points?.map((s) => resolve(s, where)),
        basis: b.basis === undefined ? undefined : resolve(b.basis, where),
        flag: b.flag === undefined ? undefined : resolve(b.flag, where),
      };
    }),
  });
  const docs = [resolveDoc(c.terms, true), resolveDoc(c.health, false), resolveDoc(c.community, false)];
  const r = (s, where) => curly(resolve(s, where));

  // ---------- The app format ----------
  const appBlock = (b) => {
    const o = { title: curly(b.title) };
    if (b.paragraphs?.length) o.paragraphs = b.paragraphs.map(curly);
    if (b.points?.length) o.points = b.points.map(curly);
    if (b.important) o.important = true;
    if (b.contact) o.contact = true;
    return o;
  };
  const LEGAL_DOCS = docs.map((d) => ({
    id: d.id,
    title: curly(d.title),
    intro: d.intro.map(curly),
    blocks: d.blocks.map(appBlock),
  }));
  const a = c.acceptScreen;
  const ACCEPT_SCREEN = {
    title: r(a.title, 'acceptance screen'),
    lead: r(a.lead, 'acceptance screen'),
    keyPoints: a.keyPoints.map((k) => ({ title: r(k.title, 'key point'), body: r(k.body, 'key point') })),
    important: a.important.map((s) => r(s, 'acceptance screen box')),
    checks: a.checks.map((ch) => ({ id: ch.id, label: r(ch.label, 'acceptance screen tick') })),
    button: r(a.button, 'acceptance screen'),
    declineNote: r(a.declineNote, 'acceptance screen'),
  };
  const p = c.privacy;
  const privacySection = (s) => {
    const where = `privacy, ${s.title}`;
    const o = { title: r(s.title, where) };
    if (s.intro) o.intro = r(s.intro, where);
    o.points = s.points.map((x) => r(pointText(x), where));
    if (s.after?.length) o.after = s.after.map((x) => r(x, where));
    if (s.contact) o.contact = true;
    return o;
  };
  // The Privacy Policy's notes for the attorney, with their references resolved (the Markdown shows them).
  const privacyNotes = (o, where) => ({
    basis: o.basis === undefined ? undefined : resolve(o.basis, where),
    flag: o.flag === undefined ? undefined : resolve(o.flag, where),
  });
  const privacyDoc = {
    sections: p.sections.map((s) => {
      const where = `privacy, ${s.title}`;
      return {
        ...privacyNotes(s, where),
        points: s.points.map((x) => (typeof x === 'string' ? x : { text: x.text, ...privacyNotes(x, where) })),
      };
    }),
  };
  const resp = p.responsible;
  const PRIVACY = {
    title: r(p.title, 'privacy'),
    intro: p.intro.map((s) => r(s, 'privacy intro')),
    sections: p.sections.map(privacySection),
    responsible: Object.fromEntries(
      RESPONSIBLE_KEYS.map((k) => [
        k,
        Array.isArray(resp[k]) ? resp[k].map((s) => r(s, 'privacy, Who is responsible')) : r(resp[k], 'privacy'),
      ]),
    ),
  };
  const WHATS_CHANGED = {
    from: c.whatsChanged.from,
    title: r(c.whatsChanged.title, "What's changed"),
    points: c.whatsChanged.points.map((s) => r(s, "What's changed")),
  };
  const built = {
    TERMS_VERSION: c.TERMS_VERSION,
    TERMS_UPDATED: c.TERMS_UPDATED,
    LEGAL_DOCS,
    PRIVACY,
    ACCEPT_SCREEN,
    WHATS_CHANGED,
    SUBSCRIPTION_LINES: c.subscriptionLines.map((l) => ({ text: r(l.text, 'subscription line'), when: l.when })),
    BUSINESS: c.BUSINESS,
  };
  // As it reads back from JSON (no undefined fields), which is what the TypeScript is written from.
  const json = JSON.parse(JSON.stringify(built));

  // Every string the apps show: plain words, curly apostrophes, only the {app} placeholder (and the Business
  // details blanks in "Who is responsible", checked above), and no email address except BUSINESS.email (checked
  // above) and the Information Regulator's. Our own contact details come only from BUSINESS.
  const strings = [];
  const walk = (v, path) => {
    if (typeof v === 'string') strings.push([v, path]);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  for (const k of TOP_KEYS) walk(json[k], k);
  for (const [s, path] of strings) {
    if (path === 'BUSINESS.email') continue;
    if (/[*_#`<>]|\[|\]|\{\{|\s\s|^\s|\s$/.test(s)) fail(`Markdown, a leftover {{ or extra spaces in ${path}: ${s}`);
    const blanks = RESPONSIBLE_BLANKS[path.replace(/^PRIVACY\.responsible\./, '')] ?? [];
    for (const b of s.match(/\{[^}]*\}/g) ?? []) {
      if (b !== '{app}' && !(path.startsWith('PRIVACY.responsible.') && blanks.includes(b))) {
        fail(`unknown placeholder ${b} in ${path}: ${s}`);
      }
    }
    if (/'/.test(s)) fail(`straight apostrophe in ${path}: ${s}`);
    if (/["\\]/.test(s)) fail(`a straight double quote or a backslash in ${path} (write “ and ” for quotes): ${s}`);
    const regulator = /^PRIVACY\.responsible\.regulatorLines\[[0-9]+\]$/.test(path) && REGULATOR_EMAIL.test(s);
    if (/@/.test(s) && !regulator) fail(`email-like text in ${path} (contact details belong in BUSINESS): ${s}`);
    if (/—/.test(s)) fail(`an em dash in ${path} (use a comma, a colon or two sentences): ${s}`);
  }

  validate(json);

  // Section numbers run 1, 2, 3 ... with no gap, and only the Terms have them.
  const numbered = json.LEGAL_DOCS[0].blocks.filter((b) => /^[0-9]+\. /.test(b.title));
  numbered.forEach((b, i) => {
    if (!b.title.startsWith(`${i + 1}. `)) fail(`Terms section numbers skip at "${b.title}"`);
  });

  const gateWords = countGateWords(json.ACCEPT_SCREEN);
  const stats = {
    docs: docs.map((d) => ({
      id: d.id,
      blocks: d.blocks.length,
      important: d.blocks.filter((b) => b.important).length,
      words: [d.title, ...d.intro, ...d.blocks.flatMap((b) => [b.title, ...(b.paragraphs ?? []), ...(b.points ?? [])])]
        .join(' ')
        .split(/\s+/).length,
    })),
    privacy: {
      sections: json.PRIVACY.sections.length,
      words: words([
        ...json.PRIVACY.intro,
        ...json.PRIVACY.sections.flatMap((s) => [s.title, s.intro ?? '', ...s.points, ...(s.after ?? [])]),
        ...Object.values(json.PRIVACY.responsible).flat(),
      ]),
    },
    gateWords,
    changedWords: words([json.WHATS_CHANGED.title, ...json.WHATS_CHANGED.points]),
    summaryLines: json.SUBSCRIPTION_LINES.length,
  };
  return { json, docs, privacy: privacyDoc, stats, sections: nums, content: c };
}

// The words a person reads on the acceptance screen, for the Markdown's reading-time line.
export function countGateWords(a) {
  return words([
    a.title,
    a.lead,
    ...a.keyPoints.flatMap((k) => [k.title, k.body]),
    'Read this before you accept',
    ...a.important,
    ...a.checks.map((ch) => ch.label),
    a.button,
    a.declineNote,
  ]);
}

// Every field of the app format is there and filled in, in the agreed shape.
function validate(back) {
  const bad = (m) => fail('format: ' + m);
  const nonEmpty = (s, where) => {
    if (typeof s !== 'string' || !s.trim()) bad(`empty text at ${where}`);
  };
  if (Object.keys(back).join(',') !== TOP_KEYS.join(',')) bad('top keys');
  nonEmpty(back.TERMS_VERSION, 'TERMS_VERSION');
  if (!VERSION_FORMAT.test(back.TERMS_VERSION)) bad('TERMS_VERSION format');
  nonEmpty(back.TERMS_UPDATED, 'TERMS_UPDATED');
  const ids = back.LEGAL_DOCS.map((d) => d.id).join(',');
  if (ids !== 'terms,health,community') bad('doc ids ' + ids);
  for (const d of back.LEGAL_DOCS) {
    nonEmpty(d.title, d.id + '.title');
    if (!d.intro.length) bad(d.id + '.intro is empty');
    d.intro.forEach((p, i) => nonEmpty(p, `${d.id}.intro[${i}]`));
    if (!d.blocks.length) bad(d.id + '.blocks is empty');
    d.blocks.forEach((b, i) => {
      nonEmpty(b.title, `${d.id}.blocks[${i}].title`);
      if (!b.paragraphs?.length && !b.points?.length) bad(`${d.id}: "${b.title}" has no text`);
      b.paragraphs?.forEach((p, j) => nonEmpty(p, `${d.id}: "${b.title}" paragraph ${j + 1}`));
      b.points?.forEach((p, j) => nonEmpty(p, `${d.id}: "${b.title}" point ${j + 1}`));
      for (const k of Object.keys(b)) {
        if (!['title', 'paragraphs', 'points', 'important', 'contact'].includes(k)) bad('extra key ' + k);
      }
    });
  }
  const P = back.PRIVACY;
  if (Object.keys(P).join(',') !== PRIVACY_KEYS.join(',')) bad('PRIVACY keys');
  nonEmpty(P.title, 'PRIVACY.title');
  if (!P.intro.length) bad('PRIVACY.intro is empty');
  P.intro.forEach((s, i) => nonEmpty(s, `PRIVACY.intro[${i}]`));
  if (!P.sections.length) bad('PRIVACY.sections is empty');
  P.sections.forEach((s, i) => {
    nonEmpty(s.title, `PRIVACY.sections[${i}].title`);
    for (const k of Object.keys(s)) {
      if (!['title', 'intro', 'points', 'after', 'contact'].includes(k))
        bad(`PRIVACY: "${s.title}" has extra key ${k}`);
    }
    if ('intro' in s) nonEmpty(s.intro, `PRIVACY: "${s.title}" intro`);
    if (!s.points?.length) bad(`PRIVACY: "${s.title}" has no points`);
    s.points.forEach((x, j) => nonEmpty(x, `PRIVACY: "${s.title}" point ${j + 1}`));
    s.after?.forEach((x, j) => nonEmpty(x, `PRIVACY: "${s.title}" line ${j + 1} after the list`));
  });
  if (Object.keys(P.responsible).join(',') !== RESPONSIBLE_KEYS.join(',')) bad('PRIVACY.responsible keys');
  for (const k of RESPONSIBLE_KEYS) {
    const v = P.responsible[k];
    if (Array.isArray(v)) {
      if (!v.length) bad(`PRIVACY.responsible.${k} is empty`);
      v.forEach((x, i) => nonEmpty(x, `PRIVACY.responsible.${k}[${i}]`));
    } else nonEmpty(v, `PRIVACY.responsible.${k}`);
  }
  const A = back.ACCEPT_SCREEN;
  for (const k of ['title', 'lead', 'button', 'declineNote']) nonEmpty(A[k], 'ACCEPT_SCREEN.' + k);
  if (Object.keys(A).join(',') !== 'title,lead,keyPoints,important,checks,button,declineNote')
    bad('ACCEPT_SCREEN keys');
  if (!A.keyPoints.length || !A.important.length) bad('ACCEPT_SCREEN lists empty');
  A.keyPoints.forEach((k, i) => {
    nonEmpty(k.title, `ACCEPT_SCREEN.keyPoints[${i}].title`);
    nonEmpty(k.body, `ACCEPT_SCREEN.keyPoints[${i}].body`);
  });
  A.important.forEach((s, i) => nonEmpty(s, `ACCEPT_SCREEN.important[${i}]`));
  // The database accepts only these three ticks (terms_acceptances_checks_check).
  if (A.checks.map((ch) => ch.id).join(',') !== 'age,terms,health') bad('the ticks must be age, terms and health');
  A.checks.forEach((ch) => nonEmpty(ch.label, 'tick ' + ch.id));
  if (!back.SUBSCRIPTION_LINES.length) bad('SUBSCRIPTION_LINES is empty');
  back.SUBSCRIPTION_LINES.forEach((l, i) => {
    nonEmpty(l.text, `SUBSCRIPTION_LINES[${i}]`);
    if (Object.keys(l).join(',') !== 'text,when') bad(`SUBSCRIPTION_LINES[${i}] keys`);
    if (l.when !== 'start' && l.when !== 'always') bad(`SUBSCRIPTION_LINES[${i}].when must be start or always`);
    // The Subscribe screen hides lines with the word trial once a trial has ended: keep both readings equal.
    if ((l.when === 'start') !== /\btrial\b/i.test(l.text)) {
      bad(`subscription line ${i + 1}: start lines, and only they, say "trial"`);
    }
  });
  if (Object.keys(back.BUSINESS).join(',') !== BUSINESS_KEYS.join(',')) bad('BUSINESS keys');
  const W = back.WHATS_CHANGED;
  if (Object.keys(W).join(',') !== 'from,title,points') bad('WHATS_CHANGED keys');
  if (!VERSION_FORMAT.test(W.from) || !(W.from < back.TERMS_VERSION)) {
    bad(`WHATS_CHANGED.from '${W.from}' must be an earlier version than TERMS_VERSION`);
  }
  nonEmpty(W.title, 'WHATS_CHANGED.title');
  if (W.points.length > MAX_WHATS_CHANGED) bad(`WHATS_CHANGED: ${MAX_WHATS_CHANGED} lines at most`);
  W.points.forEach((s, i) => nonEmpty(s, `WHATS_CHANGED.points[${i}]`));
}
