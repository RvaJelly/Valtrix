// The checks (DESIGN 13.3, 13.6, 14): every error and warning of 13.3 including a plural branch that drops the
// count, the English checks, the lock, unused keys, groups, glossaries, and the status a gate writes.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { checkAll, checkContext, checkEnglish, checkGlossaryRun, checkLocale, computeStatus } from '../tools/lib/checks.mjs';
import { main } from '../tools/lib/check-main.mjs';
import { writeCsv } from '../tools/lib/csv.mjs';
import { STYLE_HEADINGS } from '../tools/lib/glossary.mjs';
import { makeGroups } from '../tools/lib/groups.mjs';
import { textHash } from '../tools/lib/util.mjs';
import { REPO, output, put, read, tmpRepo } from './fixtures/engine/helpers.mjs';

const ctxOf = (r) => checkContext({ i18nDir: r.i18n, root: r.root });
const codes = (P, level, key) => P.list.filter((p) => p.level === level && (key === undefined || p.key === key)).map((p) => p.code);
const n = (text, extra = {}) => ({ text, note: 'A note.', ...extra });

// One English message per case; ru (four plural categories, Cyrillic) translates each.
const EN = {
  'coach/x.json': {
    ok: n('Settings', { fit: 'header' }),
    parse: n('Settings'),
    empty: n('Settings'),
    stale: n('Settings'),
    max: n('Mute', { max: 6, fit: 'button' }),
    args: n('Hello {who}', { args: { who: 'name' } }),
    tags: n('Read <b>this</b> first'),
    refs: n('Tap “{@coach.x.ok}”.'),
    bare: n('Paid {m, select, cash {in cash} other {by card}}', { args: { m: { code: ['cash', 'card'] } } }),
    wrapCode: n('Paid', { args: { m: { code: ['cash', 'card'] } } }),
    wrapNumber: n('{n, number} steps today'),
    cats: n('{n, plural, one {# client} other {# clients}}'),
    drop: n('{n, plural, one {# client} other {# clients}}'),
    exact: n('{n, plural, one {# client} other {# clients}}'),
    select: n('{k, select, call {A call} other {A session}}'),
    native: n('Settings'),
    length: n('Save', { fit: 'button' }),
    word: n('Go', { fit: 'tab' }),
    script: n('Settings'),
    same: n('Weekly plan'),
    term: n('Your trainer'),
    touch: n('Hello {who}', { args: { who: 'name' } }),
    final: n('Saved.'),
    quotes: n('Tap “{@coach.x.ok}” now.'),
    missing: n('Not translated yet'),
  },
};
const RU = {
  'coach/x.json': {
    ok: { t: 'Настройки' },
    parse: { t: '{oops' },
    empty: { t: '   ' },
    stale: { t: 'Настройки', stale: true },
    max: { t: 'Выключить звук' },
    args: { t: 'Привет, {name}' },
    tags: { t: 'Сначала прочтите это' },
    refs: { t: 'Нажмите.' },
    bare: { t: 'Оплачено {m}' },
    wrapCode: { t: '{m, select, cash {Оплачено наличными} other {Оплачено картой}}' },
    wrapNumber: { t: '{n, plural, one {# шаг} few {# шага} many {# шагов} other {# шага}} сегодня' },
    cats: { t: '{n, plural, one {# клиент} other {# клиента}}' },
    drop: { t: '{n, plural, one {клиент} few {# клиента} many {# клиентов} other {# клиента}}' },
    exact: { t: '{n, plural, =1 {один клиент} one {# клиент} few {# клиента} many {# клиентов} other {# клиента}}' },
    select: { t: '{k, select, other {Сеанс}}' },
    native: { t: 'Настройки', by: 'native' },
    length: { t: 'Сохранить изменения' },
    word: { t: 'Достопримечательности' },
    script: { t: 'Настройkи' },
    same: { t: 'Weekly plan' },
    term: { t: 'Ваш инструктор' },
    touch: { t: 'Привет, {who}у' },
    final: { t: 'Сохранено' },
    quotes: { t: 'Нажмите “{@coach.x.ok}” сейчас.' },
  },
};
const GLOSSARY = {
  'i18n/glossary/en.json': { terms: { trainer: { word: 'trainer', forms: ['trainers'], definition: 'The person who coaches.', shows: ['coach.x.term'] } }, names: ['Voltrix'] },
  'i18n/glossary/ru.json': { terms: { trainer: { term: 'тренер', forms: ['тренера', 'тренеру'] } }, same: [], quotes: '«»' },
};

test('every error of DESIGN 13.3, each on its own message', async () => {
  const r = tmpRepo({ en: EN, tr: { ru: RU }, files: GLOSSARY });
  try {
    const P = checkLocale(await ctxOf(r), 'ru');
    const want = {
      parse: 'parse', empty: 'empty', stale: 'stale', max: 'max', args: 'args', tags: 'tags', refs: 'refs', bare: 'code-bare',
      cats: 'plural-categories', drop: 'count-dropped', select: 'select-branch', native: 'native-unchecked',
    };
    for (const [k, code] of Object.entries(want)) assert.ok(codes(P, 'error', `coach.x.${k}`).includes(code), `${k}: ${code} in ${JSON.stringify(codes(P, 'error', `coach.x.${k}`))}`);
    for (const k of ['ok', 'wrapCode', 'wrapNumber', 'exact', 'missing']) assert.deepEqual(codes(P, 'error', `coach.x.${k}`), [], k);
    const drop = P.list.find((p) => p.key === 'coach.x.drop' && p.code === 'count-dropped');
    assert.match(drop.message, /"one" branch .* drops the count, and "one" covers \d+ whole numbers/);
    assert.equal(P.counts.missing, 1);
  } finally {
    r.done();
  }
});

test('a dropped count is fine where the category covers one number only', async () => {
  const r = tmpRepo({
    en: { 'coach/x.json': { c: n('{n, plural, one {# client} other {# clients}}') } },
    tr: {
      ar: { 'coach/x.json': { c: { t: '{n, plural, zero {لا عملاء} one {عميل واحد} two {عميلان} few {# عملاء} many {# عميلًا} other {# عميل}}' } } },
      fr: { 'coach/x.json': { c: { t: '{n, plural, one {un client} many {# de clients} other {# clients}}' } } },
    },
  });
  try {
    const ctx = await ctxOf(r);
    assert.deepEqual(codes(checkLocale(ctx, 'ar'), 'error'), []);
    const fr = checkLocale(ctx, 'fr');
    assert.deepEqual(codes(fr, 'error'), ['count-dropped'], 'French one covers 0 and 1');
  } finally {
    r.done();
  }
});

test('every warning of DESIGN 13.3', async () => {
  const r = tmpRepo({ en: EN, tr: { ru: RU }, files: GLOSSARY });
  try {
    const P = checkLocale(await ctxOf(r), 'ru');
    const want = { length: 'length', word: 'long-word', script: 'script', same: 'same-as-english', term: 'glossary', touch: 'name-touch', final: 'punctuation', quotes: 'punctuation' };
    for (const [k, code] of Object.entries(want)) assert.ok(codes(P, 'warning', `coach.x.${k}`).includes(code), `${k}: ${code} in ${JSON.stringify(codes(P, 'warning', `coach.x.${k}`))}`);
    assert.deepEqual(codes(P, 'warning', 'coach.x.ok'), []);
    assert.match(P.list.find((p) => p.key === 'coach.x.script' && p.code === 'script').message, /k/);
    assert.match(P.list.find((p) => p.key === 'coach.x.quotes' && p.code === 'punctuation').message, /quotes with « … »/);
    assert.match(P.list.find((p) => p.key === 'coach.x.final' && p.code === 'punctuation').message, /ends with "\."/);
  } finally {
    r.done();
  }
});

test('warnings clear when the translation is right, and a recorded reason keeps one from counting', async () => {
  const fixed = structuredClone(RU);
  Object.assign(fixed['coach/x.json'], {
    term: { t: 'Вашего тренера' },
    touch: { t: 'Привет, {who}!' },
    final: { t: 'Сохранено.' },
    quotes: { t: 'Нажмите «{@coach.x.ok}».' },
  });
  const files = { ...GLOSSARY, 'i18n/glossary/ru.json': { ...GLOSSARY['i18n/glossary/ru.json'], same: ['Weekly plan'] } };
  files['i18n/review/ru/g1.json'] = { findings: [], warnings: [{ key: 'coach.x.length', code: 'length', reason: 'The button wraps to two lines there.' }] };
  const r = tmpRepo({ en: EN, tr: { ru: fixed }, files });
  try {
    const P = checkLocale(await ctxOf(r), 'ru');
    for (const k of ['term', 'touch', 'final', 'quotes', 'same']) assert.deepEqual(codes(P, 'warning', `coach.x.${k}`), [], k);
    const rec = P.list.find((p) => p.key === 'coach.x.length' && p.code === 'length');
    assert.equal(rec.recorded, true);
  } finally {
    r.done();
  }
});

test('the native mark needs a returned checking CSV holding the text', async () => {
  const csv = writeCsv([['key', 'english', 'translation', 'note', 'correction'], ['coach.x.native', 'Settings', 'Настройки', '', ''], ['coach.x.ok', 'Settings', 'Настройки', '', 'Параметры']]);
  const r = tmpRepo({
    en: EN,
    tr: { ru: { 'coach/x.json': { native: { t: 'Настройки', by: 'native' }, ok: { t: 'Параметры', by: 'native' }, same: { t: 'Еженедельный план', by: 'native' } } } },
    files: { 'i18n/kits/ru/returned-2027-01-20.csv': csv, 'i18n/kits/ru/kit-1.csv': writeCsv([['key', 'english', 'translation', 'note', 'correction'], ['coach.x.same', 'Weekly plan', 'Еженедельный план', '', '']]) },
  });
  try {
    const P = checkLocale(await ctxOf(r), 'ru');
    assert.deepEqual(codes(P, 'error', 'coach.x.native'), []);
    assert.deepEqual(codes(P, 'error', 'coach.x.ok'), [], 'the correction is the approved text');
    assert.deepEqual(codes(P, 'error', 'coach.x.same'), ['native-unchecked'], 'a kit that was not returned approves nothing');
  } finally {
    r.done();
  }
});

test('of format.cldr.*, a language answers only for its own pack\'s gaps: status, --locale --group and kits', async () => {
  const en = {
    'coach/a.json': { one: n('One thing') },
    'format/cldr.json': { 'words.today': n('Today'), 'words.now': n('Now') },
  };
  const r = tmpRepo({
    en,
    tr: { ru: { 'coach/a.json': { one: { t: 'Одна вещь' } } }, fr: { 'coach/a.json': { one: { t: 'Une chose' } } } },
    files: {
      'i18n/data/cldr/ru.json': { lang: 'ru', gaps: ['words.today'], words: {} },
      'i18n/data/cldr/fr.json': { lang: 'fr', gaps: [], words: { today: 'aujourd’hui', now: 'maintenant' } },
      'i18n/groups.json': { groups: [{ id: 'g1', files: ['coach/a.json', 'format/cldr.json'], messages: 3 }] },
    },
  });
  try {
    const ctx = await ctxOf(r);
    assert.equal(computeStatus(ctx, 'fr').missing, 0, 'fr has full CLDR data: no gap to translate');
    assert.equal(computeStatus(ctx, 'ru').missing, 1, 'ru needs its one gap');
    assert.deepEqual(codes(checkLocale(ctx, 'fr', { group: 'g1' }), 'error'), []);
    const ru = checkLocale(ctx, 'ru', { group: 'g1' });
    assert.deepEqual(ru.list.filter((p) => p.code === 'missing').map((p) => p.key), ['format.cldr.words.today']);
    assert.deepEqual(ru.counts, { ok: 1, missing: 1, stale: 0, broken: 0 });
    const { kitKeys } = await import('../tools/lib/kits.mjs');
    const { neededKeys } = await import('../tools/lib/sources.mjs');
    assert.deepEqual(kitKeys(ctx.catalog.en, 2, neededKeys(r.i18n, 'fr', ctx.catalog.locales)), ['coach.a.one']);
    assert.deepEqual(kitKeys(ctx.catalog.en, 2, neededKeys(r.i18n, 'ru', ctx.catalog.locales)), ['coach.a.one', 'format.cldr.words.today']);
  } finally {
    r.done();
  }
});

test('--group limits a run to one group, and a group\'s untranslated messages are errors', async () => {
  const en = { 'coach/a.json': { one: n('One thing') }, 'coach/b.json': { two: n('Two things') } };
  const r = tmpRepo({ en, tr: { ru: { 'coach/a.json': { one: { t: 'Одна вещь' } } } }, files: { 'i18n/groups.json': { groups: [{ id: 'g1', files: ['coach/a.json'], messages: 1 }, { id: 'g2', files: ['coach/b.json'], messages: 1 }] } } });
  try {
    const ctx = await ctxOf(r);
    assert.deepEqual(codes(checkLocale(ctx, 'ru', { group: 'g1' }), 'error'), []);
    const g2 = checkLocale(ctx, 'ru', { group: 'g2' });
    assert.deepEqual(codes(g2, 'error'), ['missing']);
    assert.deepEqual(codes(checkLocale(ctx, 'ru'), 'error'), [], 'without --group a missing message is no error');
    const o = output();
    assert.equal(await main(['--locale', 'ru', '--group', '2', '--root', r.root], o), 1);
    assert.match(o.out.log.at(-1), /ru g2: 0 translated, 1 missing/);
    assert.equal(await main(['--locale', 'ru', '--group', 'G1', '--root', r.root], output()), 0);
    assert.equal(await main(['--locale', 'ru', '--group', '9', '--root', r.root], output()), 1);
  } finally {
    r.done();
  }
});

test('the default run checks every catalogue: shape, keys, references, arguments, plural categories', async () => {
  const r = tmpRepo({
    en: {
      'coach/a.json': {
        bad: { text: 'x', colour: 'red' },
        mixed: n('{x} and {x, number}'),
        ref: n('See {@coach.a.nowhere}'),
        few: n('{n, plural, one {a} few {b} other {c}}'),
        long: n('Far too long', { max: 4 }),
        unused: n('Hi', { args: { who: 'name' } }),
      },
    },
    tr: { ru: { 'coach/a.json': { ghost: { t: 'x' }, few: { t: '{n, plural, one {a} other {b}}' } } } },
  });
  try {
    const P = checkAll(await ctxOf(r));
    const byKey = (k) => codes(P, 'error', k);
    assert.ok(byKey('coach.a.bad').includes('shape'));
    assert.ok(byKey('coach.a.mixed').includes('args'));
    assert.ok(byKey('coach.a.ref').includes('refs'));
    assert.ok(byKey('coach.a.few').includes('plural-categories'), 'English has one and other');
    assert.ok(byKey('coach.a.long').includes('max'));
    assert.ok(byKey('coach.a.ghost').includes('shape'), 'a translation of a key English does not have');
    assert.ok(codes(P, 'warning', 'coach.a.unused').includes('args'), 'a declared argument the English does not use');
    assert.ok(P.list.some((p) => p.code === 'plural-categories' && p.file === 'i18n/tr/ru/coach/a.json'), 'translations are checked too');
  } finally {
    r.done();
  }
});

test('plural categories are skipped, and said to be, before plural-categories.json exists', async () => {
  const r = tmpRepo({ plurals: false, en: { 'coach/a.json': { few: n('{n, plural, one {a} few {b} other {c}}') } } });
  try {
    assert.deepEqual(codes(checkAll(await ctxOf(r)), 'error'), []);
    const o = output();
    assert.equal(await main(['--root', r.root], o), 0);
    assert.match(o.out.log[0], /no i18n\/data\/plural-categories\.json yet/);
  } finally {
    r.done();
  }
});

test('--locale en: notes and digits (DESIGN 13.3, 14)', async () => {
  const r = tmpRepo({
    en: {
      'coach/a.json': {
        short: { text: 'Save' },
        args: { text: 'Hi {who}, this is a much longer sentence here', args: { who: 'name' } },
        long: { text: 'This sentence has more than three words in it' },
        digits: n('Daily calories should be between 500 and 10 000.'),
        allowed: n('Use the 24-hour clock'),
        never: { text: 'OK', translate: false },
      },
    },
  });
  try {
    const P = checkEnglish(await ctxOf(r));
    assert.deepEqual(codes(P, 'error', 'coach.a.short'), ['note']);
    assert.deepEqual(codes(P, 'error', 'coach.a.args'), ['note']);
    assert.deepEqual(codes(P, 'error', 'coach.a.long'), []);
    assert.deepEqual(codes(P, 'warning', 'coach.a.digits'), ['digits']);
    assert.match(P.list.find((p) => p.code === 'digits').message, /500, 10/);
    assert.deepEqual(codes(P, 'warning', 'coach.a.allowed'), []);
    assert.deepEqual(codes(P, 'error', 'coach.a.never'), [], 'a message never translated needs no note');
    assert.equal(await main(['--locale', 'en', '--root', r.root], output()), 1);
  } finally {
    r.done();
  }
});

test('unused keys warn before the lock, in the namespaces of DESIGN 10.3 only', async () => {
  const ctx = await checkContext({ i18nDir: `${REPO}/i18n`, root: REPO });
  const P = checkAll(ctx);
  const unused = P.list.filter((p) => p.code === 'unused').map((p) => p.key);
  assert.ok(unused.every((k) => P.list.find((p) => p.key === k && p.code === 'unused').level === 'warning'));
  for (const used of ['coach.settings.title', 'coach.settings.save', 'coach.settings.units.title', 'shared.chat.send', 'client.home.inviteCode']) assert.ok(!unused.includes(used), used);
  for (const k of ['coach.settings.greeting', 'format.app.midnight', 'shared.chat.typing']) assert.ok(unused.includes(k), k);
  assert.ok(!unused.some((k) => /^(server|content|legal|format\.cldr)\./.test(k)), 'keys read from data are not checked');
});

test('--lock writes the lock, the empty change list and the groups; then DESIGN 14 holds', async () => {
  const en = {
    'coach/a.json': { title: n('Settings'), body: n('Your plan for this week is ready to start.') },
    'coach/b.json': { other: n('Something else to read here today.') },
  };
  const r = tmpRepo({ en, files: { 'apps/coach/src/a.ts': "t('coach.a.title'); t('coach.a.body'); t('coach.b.other'); t('coach.b.added');" } });
  try {
    const o = output();
    assert.equal(await main(['--lock', '--root', r.root], o), 0, o.out.error.join('\n'));
    const lock = JSON.parse(read(r.root, 'i18n/en.lock.json'));
    assert.equal(lock['coach.a.title'], textHash('Settings'));
    assert.equal(read(r.root, 'i18n/en-changes.json'), '[]\n');
    const groups = JSON.parse(read(r.root, 'i18n/groups.json'));
    assert.deepEqual(groups.groups.map((g) => g.id), ['g1']);
    assert.equal(await main(['--lock', '--root', r.root], output()), 1, 'the lock is written once');
    assert.equal(await main(['--root', r.root], output()), 0);

    // Change English without an entry: an error. With one: fine.
    en['coach/a.json'].title = n('Preferences');
    put(r.root, 'i18n/en/coach/a.json', JSON.stringify(en['coach/a.json']));
    let P = checkAll(await ctxOf(r));
    assert.deepEqual(codes(P, 'error', 'coach.a.title'), ['lock']);
    put(r.root, 'i18n/en-changes.json', JSON.stringify([{ key: 'coach.a.title', old: textHash('Settings'), new: textHash('Preferences'), reason: 'Ryan asked for it.', date: '2027-01-05' }]));
    P = checkAll(await ctxOf(r));
    assert.deepEqual(codes(P, 'error', 'coach.a.title'), []);

    // A new key needs an entry from null; a removed one an entry to null; a malformed entry is an error.
    put(r.root, 'i18n/en/coach/b.json', JSON.stringify({ added: n('A new message for everyone.') }));
    P = checkAll(await ctxOf(r));
    assert.deepEqual(codes(P, 'error', 'coach.b.added'), ['lock']);
    assert.deepEqual(codes(P, 'error', 'coach.b.other'), ['lock']);
    assert.match(P.list.find((p) => p.key === 'coach.b.other').message, /was removed/);
    put(r.root, 'i18n/en-changes.json', JSON.stringify([
      { key: 'coach.a.title', old: textHash('Settings'), new: textHash('Preferences'), reason: 'Asked.', date: '2027-01-05' },
      { key: 'coach.b.added', old: null, new: textHash('A new message for everyone.'), reason: 'New screen.', date: '2027-01-06' },
      { key: 'coach.b.other', old: textHash('Something else to read here today.'), new: null, reason: 'Removed.', date: '2027-01-06' },
      { key: 'coach.b.other', old: 'nothex', new: null, reason: '', date: 'soon' },
    ]));
    P = checkAll(await ctxOf(r));
    assert.deepEqual(P.errors.map((p) => p.code), ['lock']);
    assert.equal(P.errors[0].file, 'i18n/en-changes.json');
  } finally {
    r.done();
  }
});

test('once locked: notes required, digits and unused keys are errors, and groups must cover every file', async () => {
  const r = tmpRepo({
    en: { 'coach/a.json': { title: { text: 'Settings' }, digits: n('Between 500 and 900 calories each day') }, 'coach/b.json': { x: n('Another message to read.') } },
    files: { 'i18n/en.lock.json': {}, 'i18n/groups.json': { groups: [{ id: 'g1', files: ['coach/a.json'], messages: 2 }] }, 'apps/coach/src/x.ts': "t('coach.a.digits')" },
  });
  try {
    const P = checkAll(await ctxOf(r));
    assert.ok(codes(P, 'error', 'coach.a.title').includes('note'));
    assert.ok(codes(P, 'error', 'coach.a.title').includes('unused'));
    assert.ok(codes(P, 'error', 'coach.a.digits').includes('digits'));
    assert.ok(!codes(P, 'error', 'coach.a.digits').includes('unused'));
    assert.ok(P.list.some((p) => p.code === 'groups' && /coach\/b\.json is in no group/.test(p.message)));
  } finally {
    r.done();
  }
});

test('groups: whole files, 300 to 800 messages, a repeated English text counted once', () => {
  const en = new Map();
  const add = (file, count, text = (i) => `Message ${file} ${i}`) => {
    const [ns, area] = file.split('/');
    for (let i = 0; i < count; i++) {
      const key = `${ns}.${area}.k${i}`;
      en.set(key, { key, ns, area, rel: `k${i}`, file: `i18n/en/${ns}/${area}.json`, text: text(i) });
    }
  };
  add('shared/a', 200);
  add('shared/b', 250);
  add('coach/c', 300, (i) => `Message shared/a ${i % 200}`); // all repeats of shared/a
  add('coach/d', 500);
  add('client/e', 700);
  add('client/f', 120);
  const g = makeGroups(en);
  assert.deepEqual(g.map((x) => x.files), [['shared/a.json', 'shared/b.json', 'coach/c.json'], ['coach/d.json'], ['client/e.json'], ['client/f.json']].slice(0, g.length));
  assert.equal(g[0].messages, 450);
  for (const x of g.slice(0, -1)) assert.ok(x.messages >= 300 && x.messages <= 800, `${x.id}: ${x.messages}`);
  assert.equal(new Set(g.flatMap((x) => x.files)).size, 6);
});

test('--glossary: every English term has an entry; unknown ids and bad fields are errors', async () => {
  const r = tmpRepo({
    en: EN,
    files: {
      ...GLOSSARY,
      'i18n/glossary/zu.json': { terms: { coach: { term: 'umqeqeshi' }, trainer: { word: 'x' } }, same: 'no' },
      'i18n/style/ru.md': STYLE_HEADINGS.map((h) => `## ${h}\nТекст.\n`).join(''),
    },
  });
  try {
    const ctx = await ctxOf(r);
    assert.deepEqual(codes(checkGlossaryRun(ctx, 'ru'), 'error'), []);
    const zu = checkGlossaryRun(ctx, 'zu');
    const msgs = zu.errors.map((p) => p.message).join('\n');
    assert.match(msgs, /no term of i18n\/glossary\/en\.json has this id/);
    assert.match(msgs, /unknown field "word"/);
    assert.match(msgs, /"same" is a list/);
    assert.equal(codes(checkGlossaryRun(ctx, 'af'), 'error').length, 1, 'a language with no glossary');
    assert.equal(await main(['--glossary', 'ru', '--root', r.root], output()), 0);
    assert.equal(await main(['--glossary', 'zu', '--root', r.root], output()), 1);
  } finally {
    r.done();
  }
});

test('--status: the fields of DESIGN 13.6 from the checks, reviews and phone checks', async () => {
  const en = {
    'coach/a.json': { hi: n('Hello there, welcome back.') },
    'legal/short.json': { point: n('You agree to the terms.') },
    'content/health.json': { heart: n('Do you have a heart condition?') },
  };
  const tr = { ar: { 'coach/a.json': { hi: { t: 'مرحبًا بعودتك.', by: 'review' } }, 'legal/short.json': { point: { t: 'أنت توافق على الشروط.', by: 'native' } }, 'content/health.json': { heart: { t: 'هل لديك مرض في القلب؟', by: 'native' } } } };
  const returned = writeCsv([['key', 'english', 'translation', 'note', 'correction'], ['legal.short.point', 'You agree to the terms.', 'أنت توافق على الشروط.', '', ''], ['content.health.heart', 'Do you have a heart condition?', 'هل لديك مرض في القلب؟', '', '']]);
  const r = tmpRepo({
    en,
    tr,
    files: {
      'i18n/kits/ar/returned-2027-02-01.csv': returned,
      'i18n/groups.json': { groups: [{ id: 'g1', files: ['coach/a.json', 'content/health.json', 'legal/short.json'], messages: 3 }] },
      'i18n/review/ar/g1.json': { findings: [{ key: 'coach.a.hi', problem: 'Tone', suggestion: 'x', severity: 'high', disposition: 'rejected', reason: 'The tone is right for Arabic.' }] },
      'i18n/review/ar/screens-coach.json': { findings: [{ screen: 'settings', problem: 'Clipped', severity: 'low' }] },
      'i18n/review/ar/screens-client.json': { findings: [] },
      'i18n/review/ar/layout-client.json': { findings: [{ screen: 'home', problem: 'Chevron points the wrong way', severity: 'high' }] },
    },
  });
  try {
    let s = computeStatus(await ctxOf(r), 'ar', { today: '2027-02-02' });
    assert.deepEqual(Object.keys(s), ['locale', 'visible', 'visibleOnPhones', 'legalShort', 'healthNative', 'machine', 'missing', 'stale', 'errors', 'openWarnings', 'groups', 'screens', 'checkedAt']);
    assert.equal(s.legalShort, 'summary');
    assert.equal(s.healthNative, true);
    assert.equal(s.machine, true, 'coach.a.hi is not native');
    assert.equal(s.missing, 0);
    assert.equal(s.errors, 0);
    assert.deepEqual(s.groups, { g1: 'pass' });
    assert.deepEqual(s.screens, { coach: 'pass', client: 'fail' }, 'an open high layout finding');
    assert.equal(s.visible, false);
    assert.equal(s.checkedAt, '2027-02-02');

    put(r.root, 'i18n/review/ar/layout-client.json', JSON.stringify({ findings: [{ screen: 'home', problem: 'Chevron', severity: 'high', disposition: 'accepted' }] }));
    s = computeStatus(await ctxOf(r), 'ar', { today: '2027-02-02' });
    assert.equal(s.visible, true);
    assert.equal(s.visibleOnPhones, false, 'no phone checks yet');

    const items = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(i + 1), 'pass']));
    put(r.root, 'i18n/status/rtl-phone.json', JSON.stringify({ items: { ...items, 5: 'fail' } }));
    assert.equal(computeStatus(await ctxOf(r), 'ar').visibleOnPhones, false, 'a right-to-left language needs items 1 to 7');
    put(r.root, 'i18n/status/rtl-phone.json', JSON.stringify({ items, scripts: { Arab: 'pass' } }));
    assert.equal(computeStatus(await ctxOf(r), 'ar').visibleOnPhones, true);

    const o = output();
    assert.equal(await main(['--status', 'ar', '--write', '--root', r.root], { ...o, today: '2027-02-03' }), 0);
    const written = JSON.parse(read(r.root, 'i18n/status/ar.json'));
    assert.equal(written.visible, true);
    assert.equal(written.checkedAt, '2027-02-03');
  } finally {
    r.done();
  }
});

test('the status of a language with open warnings or missing reviews stays hidden', async () => {
  const r = tmpRepo({ en: EN, tr: { ru: RU }, files: GLOSSARY });
  try {
    const s = computeStatus(await ctxOf(r), 'ru');
    assert.equal(s.visible, false);
    assert.ok(s.errors > 0 && s.openWarnings > 0 && s.stale === 1 && s.missing === 1);
    assert.deepEqual(s.groups, {});
    assert.deepEqual(s.screens, { coach: 'missing', client: 'missing' });
    assert.equal(s.legalShort, 'english');
    assert.equal(s.healthNative, false);
  } finally {
    r.done();
  }
});

test('the command line: modes, exit codes and usage', async () => {
  const o = output();
  assert.equal(await main(['--root', REPO], o), 0);
  assert.match(o.out.log.at(-1), /23 English messages, translations in ar ru zu: 0 errors/);
  const z = output();
  assert.equal(await main(['--locale', 'zu', '--root', REPO], z), 1);
  assert.match(z.out.error[0], /^error {3}\[stale\] i18n\/tr\/zu\/coach\/settings\.json coach\.settings\.units\.title/);
  for (const argv of [['--twins', '--locale', 'zu'], ['--write'], ['--allow', 'x'], ['--bogus'], ['extra'], ['--group', 'x', '--twins']]) {
    assert.equal(await main([...argv, '--root', REPO], output()), 2, argv.join(' '));
  }
  assert.equal(await main(['--locale', 'en-XA', '--root', REPO], output()), 1);
  assert.equal(await main(['--group', '1', '--root', REPO], output()), 1, 'no groups.json in the fixture');
  assert.equal(existsSync(`${REPO}/i18n/status/ar.json`), false);
});
