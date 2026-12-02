// Native checking kits (DESIGN 13.5): the HTML page and CSV of each kit, and the import of a returned CSV, which is
// the only way a translation becomes `by: "native"`.

import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { checkContext, checkLocale } from '../tools/lib/checks.mjs';
import { NAME_NOTE } from '../tools/lib/catalog.mjs';
import { parseCsv, readCsvObjects, writeCsv } from '../tools/lib/csv.mjs';
import { main } from '../tools/lib/kit-main.mjs';
import { textHash } from '../tools/lib/util.mjs';
import { REPO, output } from './fixtures/engine/helpers.mjs';

let out;
before(async () => {
  out = mkdtempSync(join(tmpdir(), 'i18n-kit-'));
  const o = output();
  assert.equal(await main(['--root', REPO, '--out', out], o), 0, o.out.error.join('\n'));
});
after(() => rmSync(out, { recursive: true, force: true }));

const kit = (code, n, ext) => readFileSync(join(out, `i18n/kits/${code}/kit-${n}.${ext}`), 'utf8');

test('kit 1 for every wave A language, kit 2 for zu, af and xh', () => {
  for (const code of ['af', 'zu', 'xh']) {
    assert.ok(existsSync(join(out, `i18n/kits/${code}/kit-1.csv`)), code);
    assert.ok(existsSync(join(out, `i18n/kits/${code}/kit-1.html`)), code);
    assert.ok(existsSync(join(out, `i18n/kits/${code}/kit-2.csv`)), code);
  }
  assert.ok(!existsSync(join(out, 'i18n/kits/ru')), 'ru is in no kit');
});

test('kit 1: short legal texts, health questions and every message with a name, with the name note', () => {
  const { header, rows } = readCsvObjects(kit('zu', 1, 'csv'));
  assert.deepEqual(header, ['key', 'english', 'translation', 'note', 'correction']);
  assert.deepEqual(rows.map((r) => r.key), [
    'client.home.welcome', 'coach.settings.greeting', 'content.health.heart', 'legal.short.accept.point1', 'server.push.booked', 'shared.chat.typing',
  ]);
  const g = rows.find((r) => r.key === 'coach.settings.greeting');
  assert.equal(g.english, 'Hello {name}');
  assert.equal(g.translation, 'Sawubona {name}');
  assert.equal(g.note, `Top of the home page. {name}: ${NAME_NOTE}`);
  assert.equal(g.correction, '');
  assert.equal(rows.find((r) => r.key === 'content.health.heart').translation, '', 'not translated yet');
});

test('kit 2: everything else, nothing twice, nothing that is never translated', () => {
  const one = new Set(readCsvObjects(kit('zu', 1, 'csv')).rows.map((r) => r.key));
  const two = readCsvObjects(kit('zu', 2, 'csv')).rows.map((r) => r.key);
  assert.ok(two.includes('coach.settings.title'));
  assert.ok(two.includes('client.home.inviteCode'));
  assert.ok(two.includes('format.cldr.words.today'));
  assert.ok(two.includes('server.push.count'));
  assert.ok(!two.includes('coach.settings.offer'));
  assert.ok(two.every((k) => !one.has(k)));
  assert.equal(one.size + two.length, 22);
});

test('the CSV opens in spreadsheets: byte-order mark, CRLF, quoting', () => {
  const text = kit('zu', 2, 'csv');
  assert.ok(text.startsWith('﻿key,english,translation,note,correction\r\n'));
  assert.ok(text.includes('"{count, plural, one {# client} other {# clients}}"'));
  const rows = [['a', 'with, comma', 'with "quote"', 'two\nlines', ' edge ']];
  assert.deepEqual(parseCsv(writeCsv(rows)), rows);
});

test('the HTML page: language and direction on the translations, everything escaped', () => {
  const html = kit('zu', 1, 'html');
  assert.match(html, /^<!doctype html>\n<html lang="en">/);
  assert.match(html, /<title>Voltrix checking kit 1: Zulu \(zu\)<\/title>/);
  assert.match(html, /<td lang="zu" dir="ltr" class="tr">Sawubona \{name\}<\/td>/);
  assert.match(html, /<span class="none">not translated<\/span>/);
  assert.match(html, /6 messages/);
  assert.match(html, /prefers-color-scheme: dark/);
  assert.equal((html.match(/<tr><td class="key">/g) || []).length, 6);
  assert.doesNotMatch(html, /<script/);
});

test('--check compares the kits with what is on disk', async () => {
  assert.equal(await main(['--root', REPO, '--out', out, '--check'], output()), 0);
  writeFileSync(join(out, 'i18n/kits/zu/kit-1.csv'), 'changed');
  const o = output();
  assert.equal(await main(['--root', REPO, '--out', out, '--check', '--kit', '1', '--locale', 'zu'], o), 1);
  assert.match(o.out.error.join('\n'), /differs: i18n\/kits\/zu\/kit-1\.csv/);
});

test('importing a returned CSV marks translations native; the check then finds them backed', async () => {
  const root = mkdtempSync(join(tmpdir(), 'i18n-kit-import-'));
  try {
    cpSync(join(REPO, 'i18n'), join(root, 'i18n'), { recursive: true });
    const csv = writeCsv([
      ['key', 'english', 'translation', 'note', 'correction'],
      ['coach.settings.greeting', 'Hello {name}', 'Sawubona {name}', '', ''],
      ['content.health.heart', 'Do you have a heart condition?', '', '', 'Ingabe unesifo senhliziyo?'],
      ['shared.chat.typing', 'Someone is typing', '', '', 'Kubhala'],
      ['server.push.booked', 'New booking: {who}', 'x', '', 'Ukubhuka okusha'],
      ['legal.short.accept.point1', 'You agree to the Terms of Service.', '', '', ''],
      ['coach.settings.nothing', 'x', 'y', '', ''],
    ]);
    const path = join(root, 'i18n/kits/zu/returned-2027-02-01.csv');
    writeFileSync(join(root, 'kit.csv'), csv);
    const bad = output();
    assert.equal(await main(['--import', join(root, 'kit.csv'), '--root', root], bad), 1, 'only from i18n/kits/<locale>/returned-<date>.csv');
    assert.match(bad.out.error[0], /returned-<YYYY-MM-DD>\.csv/);

    mkdirSync(join(root, 'i18n/kits/zu'), { recursive: true });
    writeFileSync(path, csv);
    const o = output();
    assert.equal(await main(['--import', path, '--root', root], o), 1, 'some rows were not applied');
    const err = o.out.error.join('\n');
    assert.match(err, /shared\.chat\.typing\): the English changed since the kit was made/);
    assert.match(err, /server\.push\.booked\): argument \{who\} is missing/);
    assert.match(err, /legal\.short\.accept\.point1\): no translation and no correction/);
    assert.match(err, /coach\.settings\.nothing\): no English message has this key/);
    assert.match(o.out.log.at(-1), /zu: 2 translations marked "by": "native" in 2 files; 4 rows not applied/);

    const settings = JSON.parse(readFileSync(join(root, 'i18n/tr/zu/coach/settings.json'), 'utf8'));
    assert.deepEqual(settings.greeting, { t: 'Sawubona {name}', h: textHash('Hello {name}'), by: 'native' });
    assert.equal(Object.keys(settings)[0], 'title', 'English key order is kept');
    const health = JSON.parse(readFileSync(join(root, 'i18n/tr/zu/content/health.json'), 'utf8'));
    assert.deepEqual(health.heart, { t: 'Ingabe unesifo senhliziyo?', h: textHash('Do you have a heart condition?'), by: 'native' });

    const ctx = await checkContext({ i18nDir: join(root, 'i18n'), root });
    const P = checkLocale(ctx, 'zu');
    assert.ok(!P.list.some((p) => p.code === 'native-unchecked'));

    // Editing a native translation by hand leaves it unbacked.
    settings.greeting.t = 'Sawubona, {name}';
    writeFileSync(join(root, 'i18n/tr/zu/coach/settings.json'), JSON.stringify(settings));
    const Q = checkLocale(await checkContext({ i18nDir: join(root, 'i18n'), root }), 'zu');
    assert.deepEqual(Q.list.filter((p) => p.code === 'native-unchecked').map((p) => p.key), ['coach.settings.greeting']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('usage', async () => {
  assert.equal(await main(['--kit', '3'], output()), 2);
  assert.equal(await main(['--import', 'x.csv', '--kit', '1'], output()), 2);
  assert.equal(await main(['--kit', '1', '--locale', 'en-XA', '--root', REPO, '--out', out], output()), 1);
});
