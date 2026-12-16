// The rules the legal text follows, checked on the model and the Markdown (no prettier needed here).
// Run all the legal tests with: node --test scripts/legal/tests/*.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { LEGAL_DIR } from '../lib/generate.mjs';
import { renderMarkdown } from '../lib/markdown.mjs';
import { BUSINESS_KEYS, buildModel, CONTENT, curly, MAX_WHATS_CHANGED, versionDay } from '../lib/model.mjs';

const model = buildModel();
const { json } = model;
const markdown = renderMarkdown(model);
const change = (edit) => {
  const c = structuredClone(CONTENT);
  edit(c);
  return c;
};

// Every string the apps show, with where it is.
const appStrings = () => {
  const out = [];
  const walk = (v, path) => {
    if (typeof v === 'string') out.push([v, path]);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(json, 'legal-content');
  return out;
};

test('every {{ref:...}} in the content names a numbered Terms section', () => {
  const numbered = new Set(CONTENT.terms.blocks.filter((b) => b.num !== false).map((b) => b.key));
  const refs = [...JSON.stringify(CONTENT).matchAll(/\{\{ref:([^}]*)\}\}/g)].map((m) => m[1]);
  assert.ok(refs.length > 0, 'the Terms use cross-references');
  for (const key of refs) assert.ok(numbered.has(key), `{{ref:${key}}} names no numbered Terms section`);
});

test('every reference becomes a number, in the apps and in the attorney copy', () => {
  assert.ok(!JSON.stringify(json).includes('{{'), 'no {{ left in legal-content');
  for (const [name, text] of Object.entries(markdown)) assert.ok(!text.includes('{{'), `no {{ left in ${name}`);
  // Each section's number is the one its references turn into.
  CONTENT.terms.blocks.forEach((b, i) => {
    if (b.num === false) return;
    assert.equal(json.LEGAL_DOCS[0].blocks[i].title, `${model.sections[b.key]}. ${curly(b.title)}`);
  });
  const who = CONTENT.terms.blocks.find((b) => b.key === 'words').points[1];
  assert.match(who, /\{\{ref:who\}\}/);
  const resolved = curly(who.replace('{{ref:who}}', String(model.sections.who)));
  assert.ok(json.LEGAL_DOCS[0].blocks.some((b) => b.points?.includes(resolved)));
});

test('an unknown reference stops the build and says which one', () => {
  const c = change((x) => x.terms.blocks.find((b) => b.key === 'who').paragraphs.push('See {{ref:nosuchsection}}.'));
  assert.throws(() => buildModel(c), /unknown reference \{\{ref:nosuchsection\}\}/);
  const h = change((x) => x.health.blocks[0].points.push('See section {{ref:typo}} of the Terms.'));
  assert.throws(() => buildModel(h), /unknown reference \{\{ref:typo\}\}/);
});

test('Terms sections are numbered 1, 2, 3 and on, with no gap', () => {
  const blocks = json.LEGAL_DOCS[0].blocks;
  const numbered = blocks.filter((b) => /^[0-9]+\. /.test(b.title));
  assert.equal(numbered.length, CONTENT.terms.blocks.filter((b) => b.num !== false).length);
  numbered.forEach((b, i) => assert.ok(b.title.startsWith(`${i + 1}. `), `section ${i + 1} is "${b.title}"`));
  for (const b of blocks.filter((x) => !/^[0-9]+\. /.test(x.title))) {
    assert.match(b.title, /^(In short|Part [A-Z]\. )/, `only In short and the part headers have no number`);
  }
  for (const d of json.LEGAL_DOCS.slice(1)) {
    for (const b of d.blocks) assert.doesNotMatch(b.title, /^[0-9]+\. /, `${d.id} has no section numbers`);
  }
  // The attorney's copy has the same headings.
  for (const b of numbered) assert.ok(markdown['terms-of-service.md'].includes(`\n### ${b.title}\n`), b.title);
});

test('a numbered section without a key, or a key used twice, stops the build', () => {
  assert.throws(() => buildModel(change((x) => delete x.terms.blocks[5].key)), /a numbered section needs a key/);
  const twice = change((x) => (x.terms.blocks[6].key = x.terms.blocks[5].key));
  assert.throws(() => buildModel(twice), /is used twice/);
  const typo = change((x) => (x.terms.blocks[5].importnat = true));
  assert.throws(() => buildModel(typo), /unknown field 'importnat'/);
});

test(`What's changed has ${MAX_WHATS_CHANGED} lines at most, and compares with an earlier version`, () => {
  const w = json.WHATS_CHANGED;
  assert.ok(w.points.length >= 1 && w.points.length <= MAX_WHATS_CHANGED, `${w.points.length} lines`);
  assert.ok(w.from < json.TERMS_VERSION);
  const five = change((x) => {
    while (x.whatsChanged.points.length <= MAX_WHATS_CHANGED) x.whatsChanged.points.push('One more line.');
  });
  assert.throws(() => buildModel(five), /4 lines at most/);
});

test('BUSINESS: the company name, registration, email and website; no address or phone yet', () => {
  const b = json.BUSINESS;
  assert.deepEqual(Object.keys(b), BUSINESS_KEYS);
  assert.equal(b.name, 'Voltrix (Pty) Ltd');
  assert.equal(b.registration, '2026/807973/07');
  // The registered office is Ryan's home and is never shown (his decision, 16 December 2026); the card says
  // the registered address follows before public launch until an address for service replaces it.
  assert.equal(b.address, null);
  assert.equal(b.informationOfficer, 'Ryan van Antwerp');
  // The business email and the website were filled in on 16 December 2026, once each one worked. The phone
  // stays empty until there is a business number: when it goes live, fill it in in content/business.mjs and
  // change the line for it here.
  assert.equal(b.email, 'hello@getvoltrix.app');
  assert.equal(b.phone, null);
  assert.equal(b.website, 'getvoltrix.app');
  // The attorney's box says the same: what is filled in, what is still empty, and the card's line today.
  const md = renderMarkdown(model)['terms-of-service.md'];
  assert.match(md, /\| Email address \| yes \(`email`\) \| "hello@getvoltrix\.app" \|/);
  assert.match(md, /\| Website \| yes \(`website`\) \| "getvoltrix\.app" \|/);
  assert.match(md, /\| Phone number \| yes \(`phone`\) \| null \|/);
  assert.match(md, /\| Physical address, also for legal documents \| yes \(`address`\) \| null \(withheld/);
  assert.ok(md.includes('Still empty: the address (withheld, see its row) and the phone'));
  assert.ok(md.includes('Today: hello@getvoltrix.app, then getvoltrix.app (no phone yet).'));
  assert.ok(
    md.includes(
      'only the address is missing (as now, the address withheld): "Voltrix is in private testing. Our registered address will be shown here before public launch."',
    ),
  );
});

test('filling in a Voltrix email, phone and website builds; a personal-looking one is refused', () => {
  const filled = buildModel(
    change((x) => {
      x.BUSINESS.email = 'hello@getvoltrix.app';
      x.BUSINESS.phone = '+27 53 123 4567';
      x.BUSINESS.website = 'getvoltrix.app';
    }),
  );
  assert.equal(filled.json.BUSINESS.email, 'hello@getvoltrix.app');
  assert.ok(
    renderMarkdown(filled)['terms-of-service.md'].includes(
      'Today: hello@getvoltrix.app, then +27 53 123 4567, then getvoltrix.app.',
    ),
    'the phone joins the contact line in the attorney box',
  );
  assert.ok(
    renderMarkdown(buildModel(change((x) => (x.BUSINESS.email = null))))['terms-of-service.md'].includes(
      'Today: no email yet.',
    ),
  );
  assert.match(
    renderMarkdown(filled)['terms-of-service.md'],
    /\| Email address \| yes \(`email`\) \| "hello@getvoltrix\.app" \|/,
  );
  const refuse = (field, value, message) =>
    assert.throws(() => buildModel(change((x) => (x.BUSINESS[field] = value))), message);
  refuse('email', 'name@gmail.com', /must be a Voltrix address/);
  refuse('email', 'hello at getvoltrix.app', /is not an email address/);
  refuse('phone', '053 123 4567', /international format/);
  refuse('website', 'getvoltrix', /web address/);
  refuse('registration', '2026/807973', /CIPC number/);
  assert.throws(() => buildModel(change((x) => (x.BUSINESS.fax = null))), /BUSINESS must have exactly these keys/);
});

test('an email address anywhere but BUSINESS.email stops the build', () => {
  const c = change((x) => x.health.blocks[0].points.push('Write to hello@getvoltrix.app.'));
  assert.throws(() => buildModel(c), /email-like text/);
});

test('TERMS_VERSION is a real date, YYYY-MM-DD, and TERMS_UPDATED is the same day in words', () => {
  assert.match(json.TERMS_VERSION, /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z]?$/);
  assert.equal(json.TERMS_UPDATED, versionDay(json.TERMS_VERSION));
  assert.equal(versionDay('2026-10-13b'), '13 October 2026');
  assert.equal(versionDay('2026-02-30'), null);
  assert.throws(() => buildModel(change((x) => (x.TERMS_UPDATED = '14 October 2026'))), /must be '13 October 2026'/);
  assert.throws(() => buildModel(change((x) => (x.TERMS_VERSION = '2026-13-01'))), /must be a real date/);
  assert.throws(() => buildModel(change((x) => (x.whatsChanged.from = json.TERMS_VERSION))), /an earlier version/);
});

test('no "trading as" and no old number name in what the apps show', () => {
  const all = JSON.stringify(json);
  assert.doesNotMatch(all, /trading as/i);
  assert.doesNotMatch(all, /K2026807973|\(South Africa\) \(Pty\) Ltd/);
});

test('the attorney copy names the old number name only in its notes on the rename', () => {
  for (const [name, text] of Object.entries(markdown)) {
    assert.doesNotMatch(text, /trading as/i, name);
    for (const line of text.split('\n').filter((l) => l.includes('K2026807973'))) {
      assert.ok(line.startsWith('> |') || line.startsWith('**Ryan / build:**'), `${name}: ${line.slice(0, 80)}`);
      assert.match(line, /renamed|changed it/, `${name}: the old name appears only as the name before the rename`);
    }
  }
});

test('no em dash in anything the apps show or the attorney reads', () => {
  for (const [s, path] of appStrings()) assert.ok(!s.includes('—'), `em dash in ${path}`);
  for (const [name, text] of Object.entries(markdown)) assert.ok(!text.includes('—'), `em dash in ${name}`);
  const c = change((x) => x.community.blocks[0].points.push('Be kind — always.'));
  assert.throws(() => buildModel(c), /an em dash/);
});

test('the apps get plain words: curly apostrophes, only the {app} placeholder, no Markdown', () => {
  // "Who is responsible" in the Privacy Policy is filled in from BUSINESS, each sentence with its own blanks.
  const blanks = {
    'legal-content.PRIVACY.responsible.who': ['{name}'],
    'legal-content.PRIVACY.responsible.whoRegistered': ['{name}', '{registration}'],
    'legal-content.PRIVACY.responsible.address': ['{address}'],
    'legal-content.PRIVACY.responsible.officer': ['{informationOfficer}'],
  };
  for (const [s, path] of appStrings()) {
    if (path === 'legal-content.BUSINESS.email') continue;
    assert.ok(!s.includes("'"), `straight apostrophe in ${path}`);
    assert.doesNotMatch(s, /[*_#`<>[\]]/, `Markdown in ${path}`);
    if (blanks[path]) assert.deepEqual(s.match(/\{[^}]*\}/g), blanks[path], path);
    else for (const p of s.match(/\{[^}]*\}/g) ?? []) assert.equal(p, '{app}', `placeholder in ${path}`);
  }
  assert.throws(() => buildModel(change((x) => (x.acceptScreen.button = 'Agree {now}'))), /unknown placeholder/);
});

test('start lines, and only they, mention the trial on the Subscribe screen', () => {
  for (const l of json.SUBSCRIPTION_LINES) assert.equal(l.when === 'start', /\btrial\b/i.test(l.text), l.text);
  assert.deepEqual(
    json.ACCEPT_SCREEN.checks.map((c) => c.id),
    ['age', 'terms', 'health'],
  );
});

test('the Subscribe screen and the ticks keep their agreed shape, or the build stops', () => {
  const lines = (edit) => change((x) => edit(x.subscriptionLines));
  assert.throws(() => buildModel(lines((l) => (l[0].when = 'always'))), /start lines, and only they, say "trial"/);
  assert.throws(
    () => buildModel(lines((l) => (l[2].text = 'Nothing is charged during your trial.'))),
    /start lines, and only they, say "trial"/,
  );
  assert.throws(() => buildModel(lines((l) => (l[1].when = 'later'))), /must be start or always/);
  assert.throws(
    () => buildModel(change((x) => x.acceptScreen.checks.push({ id: 'news', label: 'Send me news.' }))),
    /the ticks must be age, terms and health/,
  );
  assert.throws(
    () => buildModel(change((x) => x.acceptScreen.checks.reverse())),
    /the ticks must be age, terms and health/,
  );
});

test('only Terms sections have a key or a number; important and contact can only be true', () => {
  assert.throws(() => buildModel(change((x) => (x.health.blocks[0].key = 'stop'))), /only Terms sections have key/);
  assert.throws(() => buildModel(change((x) => (x.community.blocks[0].num = false))), /only Terms sections have key/);
  assert.throws(() => buildModel(change((x) => (x.terms.blocks[5].num = 3))), /num can only be false/);
  assert.throws(() => buildModel(change((x) => (x.terms.blocks[5].important = 'yes'))), /important can only be true/);
  assert.throws(() => buildModel(change((x) => (x.health.blocks[0].contact = 1))), /contact can only be true/);
  assert.throws(() => buildModel(change((x) => (x.terms.blocks[5].key = 'section-6'))), /must be letters only/);
});

test('BUSINESS details are plain text: no empty value, no extra spaces', () => {
  for (const name of ['', ' Voltrix (Pty) Ltd', 'Voltrix (Pty) Ltd ', 'Voltrix  (Pty) Ltd', 42]) {
    assert.throws(
      () => buildModel(change((x) => (x.BUSINESS.name = name))),
      /must be null or plain text/,
      String(name),
    );
  }
});

test('a straight double quote in the app text, or an em dash in a note for the attorney, stops the build', () => {
  const quoted = change((x) => x.health.blocks[0].points.push('Say "stop" when you need to.'));
  assert.throws(() => buildModel(quoted), /a straight double quote/);
  const dashed = buildModel(change((x) => (x.terms.blocks[5].basis = 'CPA s49 — drawn to attention.')));
  assert.throws(() => renderMarkdown(dashed), /an em dash in terms-of-service\.md, line \d+/);
});

test('the Privacy Policy reaches the apps as plain lines, with its notes only in the attorney copy', () => {
  const P = json.PRIVACY;
  assert.ok(P.sections.length >= 9, `${P.sections.length} sections`);
  for (const s of P.sections) for (const p of s.points) assert.equal(typeof p, 'string', s.title);
  const md = markdown['privacy-policy.md'];
  for (const s of P.sections) {
    assert.ok(md.includes(`\n### ${s.title}\n`), s.title);
    for (const p of [...s.points, ...(s.after ?? [])]) assert.ok(md.includes(p), p.slice(0, 60));
  }
  // A note on one point shows under it in the Markdown, and never in the apps.
  const noted = change((x) => {
    x.privacy.sections[0].points[0] = { text: x.privacy.sections[0].points[0], flag: 'Checked in {{ref:who}}.' };
  });
  const m = buildModel(noted);
  assert.deepEqual(m.json.PRIVACY, json.PRIVACY);
  assert.ok(!JSON.stringify(m.json).includes('Checked in'));
  const first = curly(CONTENT.privacy.sections[0].points[0]);
  assert.ok(
    renderMarkdown(m)['privacy-policy.md'].includes(
      `- ${first}\n  - **Ryan / build:** Checked in ${model.sections.who}.`,
    ),
  );
});

test("the Privacy Policy shows no email address but the Information Regulator's", () => {
  const regulator = json.PRIVACY.responsible.regulatorLines;
  assert.ok(regulator.includes('POPIAComplaints@inforegulator.org.za'));
  const mail = change((x) => x.privacy.sections[0].points.push('Write to hello@getvoltrix.app.'));
  assert.throws(() => buildModel(mail), /email-like text in PRIVACY\.sections/);
  const other = change((x) => (x.privacy.responsible.regulatorLines[1] = 'complaints@example.com'));
  assert.throws(() => buildModel(other), /email-like text in PRIVACY\.responsible\.regulatorLines/);
});

test('Business details blanks only in "Who is responsible", each sentence with its own', () => {
  const r = json.PRIVACY.responsible;
  assert.equal(
    r.whoRegistered,
    '{name}, registration number {registration}, is responsible for your information in Voltrix and Voltrix Coach.',
  );
  const inSection = change((x) => x.privacy.sections[0].points.push('{name} keeps this.'));
  assert.throws(() => buildModel(inSection), /unknown placeholder \{name\}/);
  const missing = change((x) => (x.privacy.responsible.address = 'Our address is in town.'));
  assert.throws(() => buildModel(missing), /responsible\.address must have \{address\}/);
  const wrong = change((x) => (x.privacy.responsible.who = '{name} at {address} is responsible.'));
  assert.throws(() => buildModel(wrong), /responsible\.who must have \{name\}/);
});

test('the Privacy Policy keeps its agreed shape, or the build stops', () => {
  const typo = change((x) => (x.privacy.sections[1].contcat = true));
  assert.throws(() => buildModel(typo), /unknown field 'contcat'/);
  const bare = change((x) => (x.privacy.sections[1].points[0] = { text: x.privacy.sections[1].points[0] }));
  assert.throws(() => buildModel(bare), /write it as plain text when it has no note/);
  const empty = change((x) => (x.privacy.sections[2].points = []));
  assert.throws(() => buildModel(empty), /a section needs points/);
  const twice = change((x) => (x.privacy.sections[3].title = x.privacy.sections[2].title));
  assert.throws(() => buildModel(twice), /two sections have this title/);
  const extra = change((x) => (x.privacy.responsible.fax = 'none'));
  assert.throws(() => buildModel(extra), /responsible must have exactly these fields/);
});

test('the Privacy Policy names the companies Release B+1 uses, and nothing that is not built yet', () => {
  const text = JSON.stringify(json.PRIVACY);
  for (const name of [
    'Resend',
    'Cloudflare’s call relay',
    'getvoltrix.app',
    'Apple’s Push Notification service',
    'Google Play tells the app the invite code',
    // Package R1's web apps, on Cloudflare like the website, keep the sign-in in the browser.
    'use Voltrix or Voltrix Coach on the web (app.getvoltrix.app and coach.getvoltrix.app)',
    'On the web, the apps keep your sign-in in your browser’s storage until you sign out',
  ]) {
    assert.ok(text.includes(name), name);
  }
  // WhatsApp reminders through Meta are release C: only a draft in the attorney's notes until they ship.
  assert.doesNotMatch(text, /\bMeta\b|WhatsApp reminders|session reminders on WhatsApp/);
  assert.match(markdown['privacy-policy.md'], /DRAFT for the release that ships them/);
  // Each B+1 line is logged with what it said before.
  const log = JSON.parse(readFileSync(join(LEGAL_DIR, 'history', 'release-b1-privacy-changes.json'), 'utf8'));
  for (const e of log) {
    const section = json.PRIVACY.sections.find((s) => s.title === e.section);
    assert.ok(section?.points.includes(e.after), `${e.section}: ${e.after.slice(0, 60)}`);
  }
});

test('the history keeps every changed sentence with its reason', () => {
  const dir = join(LEGAL_DIR, 'history');
  const logs = readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const f of [
    'release-a-changes.json',
    'release-a-privacy-changes.json',
    'release-b-changes.json',
    'release-b-privacy-changes.json',
    'release-b1-privacy-changes.json',
  ]) {
    assert.ok(logs.includes(f), `history/${f} is kept`);
  }
  for (const f of logs) {
    const entries = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    assert.ok(Array.isArray(entries) && entries.length > 0, f);
    entries.forEach((e, i) => {
      for (const k of ['section', 'before', 'after', 'why']) {
        assert.equal(typeof e[k], 'string', `${f} entry ${i + 1}: ${k}`);
        assert.ok(e[k].trim(), `${f} entry ${i + 1}: ${k} is empty`);
      }
    });
  }
  // Release B's log ends with the move to the company, and its last sentence is what the apps now show.
  const b = JSON.parse(readFileSync(join(dir, 'release-b-changes.json'), 'utf8'));
  assert.ok(b.some((e) => e.after.includes('Voltrix is now run by a company')));
  assert.ok(
    json.WHATS_CHANGED.points.includes(curly(b.find((e) => e.after.startsWith('Voltrix is now run by')).after)),
  );
});
