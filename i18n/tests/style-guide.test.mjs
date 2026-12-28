// The style guide half of `check.mjs --glossary <code>` (DESIGN 13.2, PLAN M5b), with guides and glossaries planted in
// temporary repositories.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { main } from '../tools/lib/check-main.mjs';
import { STYLE_HEADINGS, styleSections } from '../tools/lib/glossary.mjs';
import { I18N_DIR } from '../tools/lib/util.mjs';
import { output, tmpRepo } from './fixtures/engine/helpers.mjs';

// The nine headings as PLAN.md lists them, typed again so that a change of either list fails.
const NINE = [
  '## You',
  '## Buttons and sentences without a gendered you',
  '## A named person as the subject',
  '## Names that need an affix, a case ending or a possessive',
  '## Month and year in a sentence',
  '## Capitals in titles and buttons',
  '## Quotation marks and punctuation',
  '## Loanwords',
  '## Tone',
];
const guide = (headings = NINE) => headings.map((h) => `${h}\nSo.\n`).join('');
const FILES = {
  'i18n/glossary/en.json': { terms: { trainer: { word: 'trainer', definition: 'The person who coaches.', shows: ['coach.x.term'] } }, names: ['Voltrix'] },
  'i18n/glossary/zu.json': { terms: { trainer: { term: 'umqeqeshi' } }, same: [] },
};

// Runs --glossary on a repository with this style guide (null: none); the exit code and the errors printed.
async function run(style, code = 'zu', files = FILES) {
  const r = tmpRepo({
    en: { 'coach/x.json': { term: { text: 'Your trainer', note: 'A note.' } } },
    files: { ...files, ...(style === null ? {} : { [`i18n/style/${code}.md`]: style }) },
  });
  try {
    const o = output();
    const exit = await main(['--glossary', code, '--root', r.root], o);
    return { exit, errors: o.out.error };
  } finally {
    r.done();
  }
}

test('the nine headings alone, each with text, pass', async () => {
  assert.deepEqual(STYLE_HEADINGS.map((h) => `## ${h}`), NINE);
  assert.deepEqual(await run(guide()), { exit: 0, errors: [] });
});

test('a title, other sections, deeper headings, Windows line ends and a byte order mark pass too', async () => {
  const rich = `\ufeff# isiZulu\n\nIntro.\n\n${NINE.map((h) => `${h}  \n\n### More\n\n- "wena"\n\n`).join('')}## Sources\n`;
  assert.deepEqual(await run(rich.replace(/\n/g, '\r\n')), { exit: 0, errors: [] });
});

test('no style guide is an error, with or without a glossary; English needs none', async () => {
  const none = await run(null);
  assert.equal(none.exit, 1);
  assert.deepEqual(none.errors, ['error   [style] i18n/style/zu.md: this language has no style guide']);
  const neither = await run(null, 'af');
  assert.equal(neither.exit, 1);
  assert.equal(neither.errors.length, 2);
  assert.match(neither.errors.join('\n'), /i18n\/glossary\/af\.json: this language has no glossary/);
  assert.match(neither.errors.join('\n'), /i18n\/style\/af\.md: this language has no style guide/);
  assert.deepEqual(await run(null, 'en'), { exit: 0, errors: [] });
});

test('each heading left out, or written another way, is an error that names it', async () => {
  for (const [i, h] of NINE.entries()) {
    const { exit, errors } = await run(guide(NINE.filter((x) => x !== h)));
    assert.equal(exit, 1);
    assert.equal(errors.length, 1, h);
    assert.ok(errors[0].includes(`i18n/style/zu.md ${h}: the style guide has no such heading`), errors[0]);
    for (const wrong of [h.toUpperCase(), `#${h}`, h.replace('## ', '# ')]) {
      const r = await run(guide(NINE.with(i, wrong)));
      assert.ok(r.errors.some((e) => e.includes(`${h}: the style guide has no such heading`)), wrong);
    }
  }
});

test('a heading without text is an error: empty, or only a deeper heading, a comment, a rule or a code block', async () => {
  for (const body of ['', '\n\n', '### More\n', '<!-- to write\nlater -->\n', '---\n', '```\ncode\n```\n']) {
    const { exit, errors } = await run(guide().replace('## Loanwords\nSo.\n', `## Loanwords\n${body}`));
    assert.equal(exit, 1, JSON.stringify(body));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /## Loanwords: no text under the heading \(line 15\)/);
  }
  assert.match((await run(guide().replace(/So\.\n$/, ''))).errors.join('\n'), /## Tone: no text/, 'the last heading');
});

test('a heading twice, or out of order, is an error', async () => {
  const twice = await run(`${guide()}## You\nAgain.\n`);
  assert.equal(twice.errors.length, 1);
  assert.match(twice.errors[0], /## You: the heading appears 2 times \(lines 1, 19\)/);
  const swapped = await run(guide([...NINE.slice(0, 7), NINE[8], NINE[7]]));
  assert.equal(swapped.errors.length, 1);
  assert.match(swapped.errors[0], /## Tone: out of order: it comes after "## Loanwords"/);
});

test('a heading inside a code block or a comment is not one', () => {
  const text = '```\n## You\n```\n<!--\n## Tone\n-->\n## Loanwords\nSo.\n';
  assert.deepEqual(styleSections(text).map((s) => [s.heading, s.line, s.body.trim()]), [['Loanwords', 7, 'So.']]);
});

test('inline code in three backticks opens no code block', async () => {
  assert.deepEqual(await run(guide().replace('So.', '```x``` marks')), { exit: 0, errors: [] });
});

test("a code block that opens on a list item's own line hides its own lines only", async () => {
  for (const [mark, pad] of [['- ', '  '], ['* ', '  '], ['10. ', '    '], ['1) ', '   '], ['  - ', '    '], ['- 1. ', '     ']]) {
    for (const f of ['```', '~~~~']) {
      const block = `${mark}${f}\n${pad}code\n## Tone\n${pad}${f}\n`;
      assert.deepEqual(await run(guide().replace('So.\n', `So.\n${block}`)), { exit: 0, errors: [] }, JSON.stringify(block));
      const alone = await run(guide().replace('So.\n', block));
      assert.equal(alone.errors.length, 1, JSON.stringify(block));
      assert.match(alone.errors[0], /## You: no text under the heading/);
    }
  }
  assert.deepEqual(await run(guide().replace('So.', '- ```x``` marks')), { exit: 0, errors: [] }, 'inline code in an item');
  const deep = '```\n    ```\n## You\n```\n## Tone\nSo.\n';
  assert.deepEqual(styleSections(deep).map((s) => s.heading), ['Tone'], 'four spaces close no fence outside a list');
});

test('a comment mark in inline code or in a code block starts no comment', async () => {
  for (const body of ['Write `<!--` so.', 'Write ``a ` <!--`` so.', 'So.\n```\n<!--\n```', '`<!--` so. <!-- to\ncheck --> And `-->`.']) {
    assert.deepEqual(await run(guide().replace('So.', body)), { exit: 0, errors: [] }, JSON.stringify(body));
  }
  const text = '## You\nSo `<!--` <!-- a --> b <!-- c\n## Tone\n--> d\n## Loanwords\nSo.\n';
  assert.deepEqual(styleSections(text).map((s) => [s.heading, s.line, s.body]), [['You', 1, 'So `<!--`  b \n d\n'], ['Loanwords', 5, 'So.\n\n']]);
});

test('a glossary of every real term and a nine-heading guide pass for a language of the real list', async () => {
  const real = (p) => readFileSync(join(I18N_DIR, p), 'utf8');
  const en = JSON.parse(real('glossary/en.json'));
  const terms = Object.fromEntries(Object.entries(en.terms).map(([id, t]) => [id, { term: t.word }]));
  // The keys the terms show in are the real catalogues', which this repository does not have.
  for (const t of Object.values(en.terms)) {
    t.shows = ['coach.x.term'];
    delete t.differs;
  }
  const files = { 'i18n/locales.json': real('locales.json'), 'i18n/glossary/en.json': en, 'i18n/glossary/zu.json': { terms, same: [] } };
  assert.deepEqual(await run(guide(), 'zu', files), { exit: 0, errors: [] });
});
