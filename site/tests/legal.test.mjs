// The legal pages say exactly what the apps say. The expected words are read from the apps' files here, on
// their own (LEGAL_DOCS as data, the Privacy Policy through TypeScript's syntax tree), not through the code
// that writes the pages, so a word the page leaves out or changes fails the test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { LEGAL_CONTENT, PRIVACY_POLICY, loadLegalContent, versionDate } from '../lib/legal.mjs';
import { REPO, buildTo, missingInOrder, textOf, ts } from './helpers.mjs';

const site = buildTo();
const legal = loadLegalContent(ts, REPO);
const PAGE = { terms: 'terms.html', health: 'health-and-safety.html', community: 'community-rules.html' };
const app = (s) => s.split('{app}').join('Voltrix');
const words = (s) => s.replace(/\s+/g, ' ').trim();

test('both apps carry the same legal files, so the site can read either', () => {
  for (const f of [LEGAL_CONTENT, PRIVACY_POLICY]) {
    const coach = f.replace('apps/client/', 'apps/coach/');
    assert.equal(readFileSync(join(REPO, f), 'utf8'), readFileSync(join(REPO, coach), 'utf8'), f);
  }
});

describe('Terms of Service, Health and Safety Notice, Community Rules', () => {
  for (const doc of legal.LEGAL_DOCS) {
    test(`${doc.title}: every word, in the apps’ order`, () => {
      const text = textOf(site.read(PAGE[doc.id]));
      const expected = [doc.title, ...doc.intro.map(app), `Version ${versionDate(legal.TERMS_VERSION)}`];
      for (const block of doc.blocks) {
        const title = app(block.title);
        const part = /^Part ([A-Z])\.\s+(.+)$/.exec(title);
        const numbered = /^(\d+)\.\s+(.+)$/.exec(title);
        if (part) expected.push(`Part ${part[1]} ${part[2]}`);
        else if (numbered) expected.push(`${numbered[1]} ${numbered[2]}`);
        else expected.push(title);
        expected.push(...(block.paragraphs ?? []).map(app), ...(block.points ?? []).map(app));
      }
      assert.equal(missingInOrder(text, expected.map(words)), null);
    });

    test(`${doc.title}: as many sections and list items as the apps`, () => {
      const page = site.read(PAGE[doc.id]);
      const article = page.slice(page.indexOf('<article'), page.indexOf('</article>'));
      const points = doc.blocks.reduce((n, b) => n + (b.points?.length ?? 0), 0);
      assert.equal((article.match(/<li>/g) ?? []).length, points);
      const sections = doc.blocks.filter((b) => !/^Part [A-Z]\./.test(b.title)).length;
      assert.equal((article.match(/class="section-title/g) ?? []).length, sections);
      const important = doc.blocks.filter((b) => b.important).length;
      assert.equal((article.match(/class="important"/g) ?? []).length, important);
    });
  }

  test('the Terms show the Business details and link every part', () => {
    const page = site.read('terms.html');
    const text = textOf(page);
    assert.ok(
      text.includes(
        'Business details Name Voltrix (Pty) Ltd Registration number 2026/807973/07 Address 2 Topaas Street, Kathu, 8446, Northern Cape, South Africa Information Officer Ryan van Antwerp',
      ),
    );
    for (const letter of ['a', 'b', 'c']) {
      assert.ok(page.includes(`href="#part-${letter}"`));
      assert.ok(page.includes(`id="part-${letter}"`));
    }
  });

  test('every page says the English text is the one that applies', () => {
    for (const f of [...Object.values(PAGE), 'privacy.html']) {
      assert.ok(
        textOf(site.read(f)).includes('It is written in English, and the English text is the one that applies.'),
        f,
      );
    }
  });
});

// ---------- The Privacy Policy, read from privacy-policy.tsx's syntax tree ----------

function privacyWords() {
  const file = join(REPO, PRIVACY_POLICY);
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const sections = [];
  const jsxText = [];
  const docTitles = [];
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'SECTIONS') {
      for (const el of node.initializer.elements) {
        const s = { points: [], after: [] };
        for (const prop of el.properties) {
          const key = prop.name.getText();
          if (key === 'title' || key === 'intro') s[key] = prop.initializer.text;
          if (key === 'points' || key === 'after') s[key] = prop.initializer.elements.map((e) => e.text);
          if (key === 'contact') s.contact = prop.initializer.kind === ts.SyntaxKind.TrueKeyword;
        }
        sections.push(s);
      }
    }
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'OTHER_DOCS') {
      for (const el of node.initializer.elements) {
        for (const prop of el.properties) if (prop.name.getText() === 'title') docTitles.push(prop.initializer.text);
      }
    }
    if (ts.isJsxText(node) && node.text.trim()) jsxText.push(words(node.text));
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText() === 'title' &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      jsxText.push(node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { sections, jsxText, docTitles };
}

describe('Privacy Policy', () => {
  const page = site.read('privacy.html');
  const text = textOf(page);
  const { sections, jsxText, docTitles } = privacyWords();

  test('the syntax tree was read (the test would pass on nothing otherwise)', () => {
    assert.ok(sections.length >= 5, `${sections.length} sections`);
    assert.ok(jsxText.length >= 8, `${jsxText.length} bits of text`);
    assert.deepEqual(docTitles, ['Terms of Service', 'Health and Safety Notice', 'Community Rules']);
  });

  test('every section, in order, word for word', () => {
    const expected = [];
    for (const s of sections) expected.push(s.title, ...(s.intro ? [s.intro] : []), ...s.points, ...s.after);
    assert.equal(missingInOrder(text, expected.map(words)), null);
  });

  test('every line written in the component itself', () => {
    for (const line of jsxText) assert.ok(text.includes(line), line);
  });

  test('as many list items as the apps', () => {
    const article = page.slice(page.indexOf('<article'), page.indexOf('</article>'));
    const points = sections.reduce((n, s) => n + s.points.length, 0);
    assert.equal((article.match(/<li>/g) ?? []).length, points);
  });

  test('who is responsible, with the company’s details', () => {
    assert.ok(
      text.includes(
        'Voltrix (Pty) Ltd (registration number 2026/807973/07) is responsible for your information in Voltrix and Voltrix Coach. Our address is 2 Topaas Street, Kathu, 8446, Northern Cape, South Africa. Our Information Officer is Ryan van Antwerp.',
      ),
    );
    assert.ok(text.includes(`Version ${versionDate(legal.TERMS_VERSION)}`));
  });

  test('links the other documents to their pages', () => {
    for (const [title, path] of [
      ['Terms of Service', '/terms'],
      ['Health and Safety Notice', '/health-and-safety'],
      ['Community Rules', '/community-rules'],
    ]) {
      assert.match(
        page,
        new RegExp(`<a class="doc-link" href="${path}"\\s*>[^<]*<svg[\\s\\S]*?</svg><span>${title}</span>`),
      );
    }
  });
});

describe('Delete your account', () => {
  const text = textOf(site.read('delete-account.html'));
  const terms = legal.LEGAL_DOCS.find((d) => d.id === 'terms');

  test('quotes the Terms on what is deleted and what is kept, word for word', () => {
    for (const name of ['What happens when you delete your account', 'Our record of what you accepted']) {
      const block = terms.blocks.find((b) => b.title.replace(/^\d+\.\s+/, '') === name);
      assert.ok(block, name);
      const number = /^(\d+)\./.exec(block.title)[1];
      const expected = [`${number} ${name}`, ...(block.paragraphs ?? []).map(app), ...(block.points ?? []).map(app)];
      assert.equal(missingInOrder(text, expected.map(words)), null, name);
    }
  });

  test('gives the real way to delete in both apps', () => {
    for (const appName of ['Voltrix', 'Voltrix Coach']) {
      assert.ok(
        text.includes(
          `Open ${appName} and sign in. On Home, tap Settings (the gear at the top). Scroll to the bottom and tap Delete account. Tap Delete account again to confirm.`,
        ),
        appName,
      );
    }
  });
});
