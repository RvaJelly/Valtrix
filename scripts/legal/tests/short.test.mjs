// i18n/en/legal/short.json, the short legal texts for translators (lib/short.mjs, design-worldwide 8.2): every text
// is the string the apps show from legal-content.ts, and the committed file is what a fresh build writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { APP_FILES, REPO_ROOT } from '../lib/generate.mjs';
import { buildModel } from '../lib/model.mjs';
import { buildShort, SHORT_FILE, shortEntries, SUBSCRIPTION_IDS } from '../lib/short.mjs';

const app = await import(pathToFileURL(join(REPO_ROOT, APP_FILES[0])).href);
const text = readFileSync(join(REPO_ROOT, SHORT_FILE), 'utf8');
const short = JSON.parse(text);

// A pointer to a section at the end of a paragraph: "... their account (see What happens when rules are broken)."
const POINTER = / \(see ([^()]*)\)\.$/;

// What each id shows, read from legal-content.ts here (not through lib/short.mjs).
function expected() {
  const A = app.ACCEPT_SCREEN;
  const out = { 'accept.title': A.title, 'accept.lead': A.lead };
  A.keyPoints.forEach((p, i) => {
    out[`accept.point${i + 1}.title`] = p.title;
    out[`accept.point${i + 1}.body`] = p.body;
  });
  A.important.forEach((s, i) => (out[`accept.important${i + 1}`] = s));
  for (const c of A.checks) out[`accept.check.${c.id}`] = c.label;
  out['accept.button'] = A.button;
  out['accept.declineNote'] = A.declineNote;
  out['whatsChanged.title'] = app.WHATS_CHANGED.title;
  app.WHATS_CHANGED.points.forEach((s, i) => (out[`whatsChanged.point${i + 1}`] = s));
  app.SUBSCRIPTION_LINES.forEach((l, i) => (out[`subscription.${SUBSCRIPTION_IDS[i]}`] = l.text));
  const community = app.LEGAL_DOCS.find((d) => d.id === 'community');
  community.blocks.find((b) => b.title === 'The short version').points.forEach((s, i) => (out[`community.rule${i + 1}`] = s));
  out['community.line'] = community.intro.at(-1).replace(POINTER, '.');
  return out;
}

test('short.json is exactly what a fresh build writes', () => {
  assert.equal(text, buildShort(buildModel().json), `${SHORT_FILE} differs from a fresh build: run node scripts/legal/build.mjs`);
});

test('every text in short.json equals its string in legal-content.ts', () => {
  const want = expected();
  assert.deepEqual(Object.keys(short).sort(), Object.keys(want).sort());
  for (const [id, entry] of Object.entries(short)) assert.equal(entry.text, want[id], id);
  // 21 on the acceptance screen, What's changed, the subscription lines, and the Community Rules' 8 and their line.
  const count = (prefix) => Object.keys(short).filter((k) => k.startsWith(prefix)).length;
  assert.equal(count('accept.'), 21);
  assert.equal(count('whatsChanged.'), 1 + app.WHATS_CHANGED.points.length);
  assert.equal(count('subscription.'), app.SUBSCRIPTION_LINES.length);
  assert.equal(count('community.'), 9);
});

test("the Community line is the Rules' last introduction paragraph, without its pointer to a section", () => {
  const community = app.LEGAL_DOCS.find((d) => d.id === 'community');
  const intro = community.intro.at(-1);
  const line = short['community.line'].text;
  const pointer = POINTER.exec(intro);
  if (pointer) {
    assert.equal(`${line.slice(0, -1)} (see ${pointer[1]}).`, intro);
    assert.ok(community.blocks.some((b) => b.title === pointer[1]), `the pointer names "${pointer[1]}", a section of the Rules`);
  } else assert.equal(line, intro);
  // What community-rules.tsx showed by hand before short.json, word for word.
  assert.equal(
    line,
    'We have zero tolerance for objectionable content and abusive users. We remove content that breaks these rules, and people who break them seriously or repeatedly lose their account.',
  );
});

test('every text is a plain message: a note and a fit, {app} declared, nothing else the message syntax reads', () => {
  for (const [id, e] of Object.entries(short)) {
    assert.ok(e.note && e.note.length > 40, `${id}: a note for the translator`);
    assert.ok(['header', 'row', 'body', 'button'].includes(e.fit), `${id}: fit`);
    const app = e.text.includes('{app}');
    assert.deepEqual(e.args, app ? { app: 'ltr' } : undefined, `${id}: args`);
    // ICU reads braces, a # in a plural and an ASCII apostrophe before a brace; the texts use curly apostrophes.
    assert.doesNotMatch(e.text.replaceAll('{app}', ''), /[{}]/, `${id}: braces`);
    assert.doesNotMatch(e.text, /'/, `${id}: a straight apostrophe`);
    assert.deepEqual(Object.keys(e), ['text', 'note', 'fit', ...(app ? ['args'] : [])], id);
  }
});

test('a change to the content shows in short.json, and a subscription line without an id stops the build', () => {
  const json = structuredClone(buildModel().json);
  json.ACCEPT_SCREEN.button = 'Agree';
  json.WHATS_CHANGED.points = json.WHATS_CHANGED.points.slice(0, 2);
  const entries = shortEntries(json);
  assert.equal(entries.find((e) => e.id === 'accept.button').text, 'Agree');
  assert.deepEqual(
    entries.filter((e) => e.id.startsWith('whatsChanged.point')).map((e) => e.id),
    ['whatsChanged.point1', 'whatsChanged.point2'],
  );
  json.SUBSCRIPTION_LINES.push({ text: 'One more line.', when: 'always' });
  assert.throws(() => buildShort(json), /give each line its id in SUBSCRIPTION_IDS/);
});

// The screens that show the short texts by key, the same file in both apps (the Voltrix Coach subscription lines are
// on its Subscribe screen, components/subscribe-view.tsx, which the extraction of that screen moves to keys).
const SHOWN_IN = {
  accept: 'components/legal/terms-gate.tsx',
  whatsChanged: 'components/legal/terms-gate.tsx',
  community: 'components/community-rules.tsx',
};

test('the acceptance screen and the short Community Rules show every one of their texts by its key', () => {
  for (const appName of ['coach', 'client']) {
    for (const id of Object.keys(short)) {
      const file = SHOWN_IN[id.split('.')[0]];
      if (!file) continue;
      const source = readFileSync(join(REPO_ROOT, 'apps', appName, 'src', file), 'utf8');
      assert.ok(source.includes(`'legal.short.${id}'`), `${appName} ${file} shows legal.short.${id}`);
    }
  }
});
