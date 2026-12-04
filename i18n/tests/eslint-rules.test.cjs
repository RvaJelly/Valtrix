'use strict';
// The six voltrix rules through ESLint's own RuleTester (apps/coach/node_modules/eslint), with valid and invalid cases
// from the inventories' patterns (docs/worldwide/inventory/coach-texts.md, client-texts.md), the places that are not
// text, i18n-ignore, the scope's exemptions (owner centre, src/i18n, the generated legal text) and the ltr-only comment.
// The owner centre is left out of the rules about words only: the rules about drawing check it (PLAN M03c). Also: both
// apps load the plugin the same way.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const APP = path.join(ROOT, 'apps', 'coach');
const appRequire = require('node:module').createRequire(path.join(APP, 'package.json'));
const { RuleTester } = appRequire('eslint');
const tsParser = appRequire('@typescript-eslint/parser');
const plugin = require('../eslint/index.cjs');
const { RULES } = require('../eslint/walk.cjs');
const scope = require('../eslint/scope.cjs');

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const FILE = path.join(ROOT, 'apps', 'coach', 'src', 'components', 'sample.tsx');
const at = (file) => path.join(ROOT, file);
const ok = (code, filename = FILE) => ({ code, filename });
const bad = (code, errors, filename = FILE) => ({ code, filename, errors });
// n findings of the rule under test.
const n = (count) => Array.from({ length: count }, () => ({ messageId: 'found' }));
const where = (line, column, extra = {}) => ({ messageId: 'found', line, column, ...extra });
// A finding with its whole message, for the rules whose message names what they found.
const says = (line, column, message, extra = {}) => ({ message, line, column, ...extra });
// A rule's level as ESLint reads it: 'warn', 1, ['warn', options] and the like.
const severity = (setting) => {
  const level = Array.isArray(setting) ? setting[0] : setting;
  return { 0: 'off', 1: 'warn', 2: 'error' }[level] || level;
};

// The rule the plugin adds to the walk's six (i18n/eslint/index.cjs, PLAN M03b).
const FONT_RULES = ['font-with-weight'];
// Errors from the start: the fonts' rules, which report nothing in either app since M03b.
const ERRORS_NOW = ['no-static-fonts', 'font-with-weight'];
// An error once it reports nothing in either app: the conductor turns it on at the wave 0.3 merge (PLAN M03a).
const ERROR_WHEN_CLEAR = ['no-physical-sides'];

describe('the plugin', () => {
  it('has the six rules of DESIGN 10.2 and font-with-weight', () => {
    assert.deepEqual(Object.keys(plugin.rules).sort(), [...RULES, ...FONT_RULES].sort());
    assert.equal(RULES.length, 6);
    for (const name of [...RULES, ...FONT_RULES]) {
      assert.equal(typeof plugin.rules[name].create, 'function');
      assert.ok(plugin.rules[name].meta.docs.description);
    }
  });

  // The rules of DESIGN 10.2 warn until the freeze and are errors after it (DESIGN 10.2, 14). FZ-lock writes
  // i18n/en.lock.json and sets the rules to `error` in the same package, so the lock file says which level the configs
  // must have. The fonts' rules are errors already; no-physical-sides may be one before the freeze.
  it('is loaded the same way by both apps, on the files of scope.cjs, as warnings before the freeze and errors after', () => {
    const fs = require('node:fs');
    const coach = fs.readFileSync(path.join(ROOT, 'apps', 'coach', 'eslint.config.js'), 'utf8');
    const client = fs.readFileSync(path.join(ROOT, 'apps', 'client', 'eslint.config.js'), 'utf8');
    assert.equal(coach, client, 'apps/coach/eslint.config.js and apps/client/eslint.config.js differ');
    const config = require(path.join(ROOT, 'apps', 'coach', 'eslint.config.js'));
    const entry = config.find((c) => c.plugins && c.plugins.voltrix);
    assert.ok(entry, 'no config entry loads voltrix');
    assert.equal(entry.plugins.voltrix, plugin);
    assert.deepEqual(entry.files, scope.files);
    for (const ex of scope.EXCLUDED) assert.ok(entry.ignores.includes(ex), `${ex} not ignored`);
    assert.deepEqual(Object.keys(entry.rules).sort(), [...RULES, ...FONT_RULES].map((r) => `voltrix/${r}`).sort());
    // The owner centre's block: the rules about drawing, at the levels the rest of the app has.
    const owner = config.filter((c) => c.plugins && c.plugins.voltrix)[1];
    assert.ok(owner, 'no config entry checks the owner centre');
    assert.equal(owner.plugins.voltrix, plugin);
    assert.deepEqual(owner.files, scope.ownerCentreFiles);
    assert.deepEqual(scope.OWNER_CENTRE_RULES, ['no-physical-sides', 'font-with-weight']);
    assert.deepEqual(Object.keys(owner.rules).sort(), scope.OWNER_CENTRE_RULES.map((r) => `voltrix/${r}`).sort());
    for (const [rule, setting] of Object.entries(owner.rules)) assert.deepEqual(setting, entry.rules[rule], `${rule} differs in the owner centre`);
    for (const place of scope.OWNER_CENTRE) assert.ok(scope.EXCLUDED.includes(place), `${place} is not out of the rules about words`);
    const frozen = fs.existsSync(path.join(ROOT, 'i18n', 'en.lock.json'));
    for (const [rule, setting] of Object.entries(entry.rules)) {
      const name = rule.replace(/^voltrix\//, '');
      const level = severity(setting);
      if (ERRORS_NOW.includes(name) || frozen) assert.equal(level, 'error', `${rule} is not at error`);
      else if (ERROR_WHEN_CLEAR.includes(name)) assert.ok(['warn', 'error'].includes(level), `${rule} is ${level}`);
      else assert.equal(level, 'warn', `${rule} is not at warn (before the freeze)`);
    }
  });

  it('reads a rule level in any form ESLint takes', () => {
    for (const s of ['warn', 1, ['warn'], ['warn', {}]]) assert.equal(severity(s), 'warn');
    for (const s of ['error', 2, ['error'], [2, {}]]) assert.equal(severity(s), 'error');
    for (const s of ['off', 0, ['off']]) assert.equal(severity(s), 'off');
  });
});

tester.run('no-literal-text', plugin.rules['no-literal-text'], {
  valid: [
    // Import and require paths.
    ok("import { plainError } from '@/lib/errors';\nconst x = require('react-native');\nconst y = import('./later screen');"),
    // testID, nativeID, href and route paths.
    ok('const a = <View testID="client-row" nativeID="Client row" />;'),
    ok('const a = <Link href="/clients/new">{label}</Link>;'),
    ok("router.push('/clients/[id]/money');\nrouter.replace('Settings page');"),
    // Style values: style props, *Style props, StyleSheet.create.
    ok("const a = <View style={{ flexDirection: 'row', fontWeight: 'bold', borderStyle: 'dashed' }} />;"),
    ok("const s = StyleSheet.create({ title: { textTransform: 'uppercase', fontVariant: ['tabular-nums'] } });"),
    ok("const a = <Text contentContainerStyle={{ justifyContent: 'space-between' }} />;"),
    // Icon names.
    ok('const a = <Ionicons name="chevron-forward" size={16} />;'),
    ok("const a = <Row icon=\"checkmark-circle\" />;\nconst b = { trailingIcon: 'Close Circle' };"),
    // Object keys.
    ok("const o = { 'Content Type': 1, ['Other Key']: 2 };"),
    // Operands of comparisons and switch cases.
    ok("if (status === 'Not found') go();\nif ('Paid in full' !== label) go();"),
    ok("switch (kind) {\n  case 'Paid in full':\n    break;\n}"),
    // .rpc(), .from(), .channel(), .storage.from(), .functions.invoke(), and column lists.
    ok("supabase.rpc('Book Session');\nsupabase.from('client_packs').select('id, first_name, packs(sessions_left)').eq('status', 'Not paid');"),
    ok("supabase.channel('Chat Room');\nsupabase.storage.from('Progress Photos');\nsupabase.functions.invoke('Send Push');"),
    // Regular expression sources.
    ok("const r = /Hello world/;\nconst s = new RegExp('Hello world');"),
    // Keys of t() and <T k>.
    ok("const a = t('Some key that is not a key');\nconst b = <T k=\"coach.settings.title\" />;"),
    // console.* arguments.
    ok("console.log('Saving the plan now');\nconsole.warn(`Could not save ${id}`);"),
    // The brand names.
    ok("const a = <Text>Voltrix</Text>;\nconst name = 'Voltrix Coach';"),
    // i18n-ignore on the line, or alone on the line before (JSX comments too).
    ok("const site = 'Voltrix on the web'; // i18n-ignore: a brand inside a URL"),
    ok("// i18n-ignore: a test value, not language\nconst sample = 'Jane Doe';"),
    ok('const a = (\n  <View>\n    {/* i18n-ignore: a test value */}\n    <Text>Lorem ipsum</Text>\n  </View>\n);'),
    // Codes where code goes: a code-shaped value in a prop, variable or argument that is not a text.
    ok("const a = <Button variant=\"primary\" accessibilityRole=\"button\" keyboardType=\"email-address\" />;\nconst tone = 'warning';\nsetMode('edit');"),
    ok("const currency = 'ZAR';\nconst country = 'ZA';"),
    // ... by the last word of the name, or standing in for a value so named (coach settings/prices.tsx, earnings.tsx).
    ok("const savedCurrency = profile?.currency ?? 'ZAR';\nconst savedCountry = 'ZA';\nconst p = priceLabel(cents, s.currency ?? 'ZAR');\nconst w = waNumber(phone, profile?.country || 'ZA');"),
    // HTTP methods under a `method` name, the type of a dispatched action, and script run inside a WebView.
    ok("fetch(url, { method: 'POST' });\nconst method = 'GET';\nnavigation.dispatch({ type: 'POP', payload: { count: 1 } });\nview.current?.injectJavaScript(`window.go && window.go(${arg}); true;`);"),
    // Colours, CSS values, URLs and paths, keys.
    ok("const shadow = '0 2px 4px rgba(0, 0, 0, 0.2)';\nconst link = 'https://voltrix.app/help';\nconst k = 'coach.clients.rowTitle';"),
    // Types say nothing at run time.
    ok("type Mode = 'Not booked' | 'Booked';\nconst m = 'Booked' as Mode;"),
    // Codes under `as const`, where code goes.
    ok("const MODES = ['edit', 'view'] as const;\nconst m = 'primary' as const;\nconst k = (['protein', 'carbs'] as const).map((x) => x);"),
    // Storage keys, on a storage object of any name and in a variable named for a key.
    ok("const LOGIN_KEY = `sb-${ref}-auth-token`;\nstorage.multiRemove([LOGIN_KEY, `${LOGIN_KEY}-user`]);"),
    // An object held by a text-named variable, when a written type says its values are codes.
    ok("const message: Message = { kind: photo ? 'image' : 'text', pending: 'sending' };\nconst OLDER_REASON: Record<string, Reason> = { scam: 'spam' };"),
    // StyleSheet under another name.
    ok("import { StyleSheet as SS } from 'react-native';\nconst s = SS.create({ a: { color: 'Dark Red' } });"),
    // Out of scope: the owner centre, src/i18n and the generated legal text (scope.cjs).
    ok('const a = <Text>Owner only</Text>;', at('apps/coach/src/components/owner/reports.tsx')),
    ok('const a = <Text>Owner only</Text>;', at('apps/client/src/app/(app)/owner/index.tsx')),
    ok("export const a = 'Owner words';", at('apps/coach/src/lib/owner-reports.ts')),
    ok("export const fallback = 'Something went wrong';", at('apps/coach/src/i18n/runtime.ts')),
    ok("export const TERMS = 'Binding English terms';", at('apps/client/src/components/legal/legal-content.ts')),
  ],
  invalid: [
    // setError('...') (43 in coach).
    bad("setError('Enter your new email.');\nsetSaveError(`Could not save ${name}`);", n(2)),
    // return '...'.
    bad("function relativeDay(d) {\n  if (d === 0) return 'Today';\n  return 'Later';\n}", [where(2, 23), where(3, 10)]),
    // throw new Error('...') (12).
    bad("throw new Error('Could not save the session.');", n(1)),
    // plainError(e, '...') fallbacks (48).
    bad("return plainError(e, 'That didn’t save. Try again.');", n(1)),
    // headerBackTitle and tabBarAccessibilityLabel.
    bad("const a = <Stack.Screen options={{ headerBackTitle: 'Back', tabBarAccessibilityLabel: 'Home' }} />;", n(2)),
    // Module constants such as CHANNEL_NAMES.
    bad("export const CHANNEL_NAMES = {\n  calls: 'Calls',\n  updates: 'Updates',\n} as const;", n(2)),
    // JSX texts and text props.
    bad('const a = <Text>Sign in</Text>;', [where(1, 17, { endColumn: 24 })]),
    bad('const a = <Button title="Save" placeholder="you@example.com" />;', n(2)),
    // Template literals; a lower-case word where text goes.
    bad('const line = `${n} sessions`;\nconst a = <Text>{\'kg\'}</Text>;', n(2)),
    // Toasts, alerts and confirms.
    bad("toast('Saved');\nAlert.alert('Delete this photo?', 'It goes for good.');", n(3)),
    // An i18n-ignore with no reason, or not on the line, does not count.
    bad("const s = 'Hello there'; // i18n-ignore", n(1)),
    bad("// i18n-ignore: too far away\n\nconst s = 'Hello there';", n(1)),
    // A piece joined with + is text, whatever its shape.
    bad("const s = name + ' booked';", n(1)),
    // Words with spaces around them are pieces of a sentence, never codes (coach-texts.md pattern D).
    bad("const s = names.join(' and ');", n(1)),
    bad("const when = f(x, ' at ');", n(1)),
    // `as const` keeps a value's type; it does not make a text a code.
    bad("const T = ['Overview', 'Plan and money'] as const;", n(2)),
    bad("export const PLANTED = ['Saved', 'Sent'] as const;", n(2)),
    bad("const a = ([['protein', 'Protein (g)']] as const).map(([k, label]) => label);", n(1)),
    // Hand-made formats: returns of functions named for a relative time or a compact number.
    bad("export function timeAgo(m) {\n  if (m < 1) return 'now';\n  return `${m}m`;\n}", n(2)),
    bad("function compactCount(n) {\n  return `${n}K`;\n}\nfunction relative() {\n  return 'tomorrow';\n}", n(2)),
    // Values of an object held by a text-named variable, whatever their keys.
    bad("const SPOKEN = { ZAR: ['rand', 'rand'], USD: ['dollar', 'dollars'] };", n(4)),
    // A template with holes where code goes needs a code mark.
    bad('function plural(n, one, many = `${one}s`) {\n  return many;\n}', n(1)),
    // Capitals under other names stay words; a `type` outside dispatch(), and a word under `method`, too.
    bad("const badge = 'NEW';\nconst label = s.currency ?? 'Rand';\nconst a = { type: 'POP' };\nconst b = { method: 'Card' };", n(4)),
  ],
});

tester.run('no-plural-ternary', plugin.rules['no-plural-ternary'], {
  valid: [
    ok("const tone = count === 0 ? 'muted' : 'primary';"),
    ok("const label = isOpen ? 'Close' : 'Open';"),
    ok("const s = t('coach.clients.count', { count });"),
    ok('const width = items.length > 3 ? 120 : 80;'),
    ok('const a = <View>{items.length > 0 && <List items={items} />}</View>;'),
    // A constant is followed only when it holds a comparison: `!clients` alone does not make one.
    ok("const loading = !clients && !busy;\nconst s = loading ? 'Loading' : 'Ready';"),
    // ... and under `!` only a .length or .size makes one, not a count-named value.
    ok("const none = !data.items;\nconst s = none ? 'Nothing' : 'Something';"),
  ],
  invalid: [
    // === 0
    bad("const s = count === 0 ? 'No clients' : 'Your clients';", n(1)),
    // > 1
    bad("const s = invites.length > 1 ? 'Trainers have' : `${name} has`;", n(1)),
    // .length ternaries
    bad("const s = items.length ? 'Pick one' : 'Nothing to pick';", n(1)),
    // === 1 with t() branches
    bad("const s = n === 1 ? t('coach.a.one') : t('coach.a.many');", n(1)),
    // && in JSX
    bad("const a = <Text>{left === 0 && 'Pack used up'}</Text>;", n(1)),
    // < 2, and !count
    bad("const s = sets < 2 ? 'set' : 'sets';\nconst u = !count ? 'None yet' : 'Some';", n(2)),
    // Nested: one finding per conditional.
    bad("const s = d.count === 0 ? 'no times' : d.count === 1 ? '1 time' : `${d.count} times`;", n(2)),
    // Through a constant that holds the number test (coach-texts.md pattern C, give-program-sheet.tsx).
    bad("const one = a + b === 1;\nconst s = `${what} ${one ? 'ends' : 'end'}`;", n(1)),
    // ... or a negated .length or .size, alone or with && and || (client trainer-week.tsx, coach clients/[id]/money.tsx).
    bad("const empty = !items.length;\nconst s = empty ? 'No items' : 'Items';", n(1)),
    bad("const empty = !owed.length && !packs.length && !paid?.size;\nconst full = !empty;\nconst s = empty ? 'Nothing owed' : 'Owed';\nconst u = full ? 'Owed' : 'Nothing owed';", n(2)),
    // A plural ending chosen by a number, wherever it goes.
    bad("const end = count > 1 && 's';\nconst e = n === 1 ? '' : 's';", n(2)),
  ],
});

tester.run('no-concat-text', plugin.rules['no-concat-text'], {
  valid: [
    ok("const a = <Text>{t('coach.a.b')}</Text>;"),
    ok('const a = <Text>{name}</Text>;'),
    ok('const s = first + last;'),
    ok('const a = <T k="coach.a.b" args={{ name }} />;'),
    ok("const list = names.join(', ');"),
    ok('const s = `${first} ${last}`;'),
    ok('const a = <View><Text>One</Text><Text>Two</Text></View>;'),
    ok('const a = <Text>{x ? <Text>One</Text> : null}</Text>;\nconst b = <View>{label}{x && <Text>Two</Text>}</View>;'),
    // A .map() of other elements, or of Text runs outside a Text.
    ok('const a = <Text>{rows.map((r) => <Icon key={r} name="star" />)}</Text>;\nconst b = <View>{parts.map((p) => <Text key={p}>{p}</Text>)}</View>;'),
  ],
  invalid: [
    bad("const s = t('coach.a.b') + ' ' + name;", n(1)),
    bad("const head = t('coach.a.b');\nconst s = head + '!';", n(1)),
    bad("const s = `${t('coach.a.b')}: ${n}`;", n(1)),
    // Mixed JSX children (coach-texts.md:181-192).
    bad("const a = <Text>{t('coach.a.b')} {name}</Text>;", n(1)),
    bad('const a = <Text>Hello {name}</Text>;', n(1)),
    bad("const a = <Text>{t('coach.a.b')}{t('coach.a.c')}</Text>;", n(1)),
    bad("const a = <Text>{t('coach.a.b')}:</Text>;", n(1)),
    // Text runs side by side inside one Text.
    bad('const a = <Text><Text style={bold}>Bold</Text> and the rest</Text>;', n(1)),
    // ... also when a run sits in a conditional (coach-texts.md:192, components/ui.tsx "(optional)").
    bad('const a = <Text>{label}{optional ? <Text> (optional)</Text> : null}</Text>;', n(1)),
    bad("const a = <Text>{t('coach.a.b')}{x && <Text>{t('coach.a.c')}</Text>}</Text>;", n(1)),
    // ... whatever the conditional's other branch is (client progress/check-in.tsx).
    bad("const a = <Text>{label}{x ? <Text>a</Text> : 'b'}</Text>;", n(1)),
    // Text runs built with .map() (coach client-progress.tsx), with an expression or a block body.
    bad('const a = <Text>{parts.map((p) => <Text key={p}>{p}</Text>)}</Text>;', n(1)),
    bad('const a = <Text>{parts.map((p, i) => {\n  const b = p.bold;\n  return <Text key={i} style={b ? bold : null}>{p.text}</Text>;\n})}</Text>;', n(1)),
    // .join() on an array that holds a t() result.
    bad("const s = [t('coach.a.b'), t('coach.a.c')].join(' · ');", n(1)),
    bad("const parts = [];\nparts.push(t('coach.a.b'));\nconst s = parts.join(', ');", n(1)),
    // A t() result passed as an argument of t() or <T args>.
    bad("const s = t('coach.a.b', { what: t('coach.a.c') });", n(1)),
    bad("const a = <T k=\"coach.a.b\" args={{ what: t('coach.a.c') }} />;", n(1)),
  ],
});

tester.run('no-top-level-t', plugin.rules['no-top-level-t'], {
  valid: [
    ok("function f() {\n  return t('coach.a.b');\n}"),
    ok("const f = () => t('coach.a.b');"),
    ok("class A {\n  label = t('coach.a.b');\n}"),
    ok("const KEY = 'coach.a.b';"),
  ],
  invalid: [
    bad("const TITLE = t('coach.a.b');", n(1)),
    bad("export default { title: t.plain('coach.a.b') };", n(1)),
    bad("class A {\n  static label = t('coach.a.b');\n}", n(1)),
    bad("const x = i18n.t('coach.a.b');", n(1)),
  ],
});

tester.run('no-physical-sides', plugin.rules['no-physical-sides'], {
  valid: [
    ok("const s = StyleSheet.create({ a: { marginStart: 4, paddingEnd: 2, start: 0, textAlign: 'center' } });"),
    ok('const a = <Pressable hitSlop={{ left: 8, right: 8, top: 8, bottom: 8 }} />;'),
    ok("const status = { left: 'Left' };"),
    // The ltr-only first line, with a reason.
    ok("// voltrix: ltr-only, a chart axis drawn inside <LtrOnly>\nconst s = StyleSheet.create({ a: { marginLeft: 4, textAlign: 'left' } });"),
    // src/i18n may read I18nManager.
    ok("import { I18nManager } from 'react-native';", at('apps/client/src/i18n/rtl.ts')),
  ],
  invalid: [
    bad('const s = StyleSheet.create({ a: { marginLeft: 4, paddingRight: 2 } });', n(2)),
    // The owner centre too: it is left to right through LtrOnly, not through physical sides (PLAN M03c).
    bad('const a = <View style={{ left: 0, right: 0 }} />;', n(2), at('apps/coach/src/components/owner/parts.tsx')),
    bad("const a = { textAlign: 'right' };", n(1), at('apps/client/src/app/(app)/owner/_layout.tsx')),
    bad('const a = { marginLeft: 4 };', n(1), at('apps/coach/src/lib/owner-alerts.tsx')),
    bad('const a = <View style={{ left: 0, right: 0, borderTopLeftRadius: 4 }} />;', n(3)),
    bad("const a = { textAlign: 'left' };\nconst b = { textAlign: rtl ? 'right' : 'left' };", n(3)),
    bad("import { I18nManager } from 'react-native';\nconst r = RN.I18nManager.isRTL;", n(2)),
    bad("const { I18nManager } = require('react-native');\nconst { I18nManager: M, View } = require('react-native');", n(2)),
    bad('const s = { marginLeft };', n(1)),
    // The comment counts only as the first line, and only with a reason; it never lets I18nManager through.
    bad('const a = 1;\n// voltrix: ltr-only, a chart\nconst s = { marginLeft: 4 };', n(1)),
    bad('// voltrix: ltr-only\nconst s = { marginLeft: 4 };', n(1)),
    bad("// voltrix: ltr-only, a chart\nimport { I18nManager } from 'react-native';", n(1)),
  ],
});

tester.run('no-static-fonts', plugin.rules['no-static-fonts'], {
  valid: [
    ok('const s = themed((c) => ({ a: { fontFamily: Fonts.heading } }));'),
    ok('const f = { fontFamily: Fonts.body };'),
    ok('const s = StyleSheet.create({ a: { fontSize: 12 } });'),
  ],
  invalid: [
    bad('const s = StyleSheet.create({ a: { fontFamily: Fonts.heading } });', n(1)),
    bad('const s = StyleSheet.create({ a: { ...Type.body } });', n(1)),
    bad("const s = StyleSheet.create({ a: { fontFamily: Fonts['heading'] }, b: { fontFamily: Fonts.body } });", n(2)),
    // StyleSheet under another name, or reached through the module.
    bad("import { StyleSheet as SS } from 'react-native';\nconst s = SS.create({ a: { fontFamily: Fonts.heading } });", n(1)),
    bad("const { StyleSheet: Sheet } = require('react-native');\nconst s = Sheet.create({ a: { fontFamily: Fonts.heading } });\nconst u = RN.StyleSheet.create({ a: { fontFamily: Fonts.body } });", n(2)),
    // fontOf() too: it gives the font of the moment the sheet is made (PLAN M03b).
    bad("const s = StyleSheet.create({ a: { ...fontOf('textSemi') }, b: { ...fontOf(on ? 'text' : 'textMedium'), color } });", [
      where(1, 39, { endColumn: 57 }),
      where(1, 69),
    ]),
    bad("import { StyleSheet as SS } from 'react-native';\nconst s = SS.create({ a: { ...theme.fontOf('text') } });", n(1)),
  ],
});

// Valid in no-static-fonts: fontOf() where the sheet is made again for each script.
tester.run('no-static-fonts (fontOf)', plugin.rules['no-static-fonts'], {
  valid: [
    ok("const s = themed(() => ({ a: { ...fontOf('textSemi') } }));"),
    ok("const a = <Text style={{ ...fontOf('textMedium') }} />;"),
    ok("const s = StyleSheet.create({ a: { fontSize: 12 } });\nconst f = fontOf('text');"),
  ],
  invalid: [],
});

tester.run('font-with-weight', plugin.rules['font-with-weight'], {
  valid: [
    // The family with its weight, spread.
    ok("const s = themed(() => ({ a: { ...fontOf('textSemi'), fontSize: 17 } }));"),
    ok("const a = <Text style={{ ...fontOf(lead ? 'textSemi' : 'textMedium') }} />;"),
    // A family that is not one of Fonts: a Type style's own, a face named in full, a variable.
    ok('const b = { fontFamily: Type.body.fontFamily, letterSpacing: Type.body.letterSpacing };'),
    ok("const c = { fontFamily: 'Inter-Regular' };\nconst d = { fontFamily: family };"),
    // Fonts read for something else than fontFamily.
    ok("const e = Fonts.textSemi;\nconst f = { title: Fonts.display };\nif (style.fontFamily === Fonts.text) go();"),
    // The file that defines Fonts and fontOf, in either app.
    ok('const g = { fontFamily: Fonts.text };', at('apps/coach/src/constants/theme.ts')),
    ok('const g = { fontFamily: Fonts.text };', at('apps/client/src/constants/theme.ts')),
    // Out of scope.cjs: src/i18n.
    ok('const h = { fontFamily: Fonts.textSemi };', at('apps/coach/src/i18n/provider.tsx')),
  ],
  invalid: [
    // Directly: an object key (also quoted), in a themed() sheet, a style prop and a header style.
    bad("const s = themed(() => ({ a: { color, fontFamily: Fonts.textSemi, fontSize: 12 } }));", [
      says(1, 39, "Fonts.textSemi is a family name without its weight where the language draws in the system font: spread fontOf('textSemi') instead (DESIGN 6.2).", { endColumn: 65 }),
    ]),
    bad("const a = <Text style={{ 'fontFamily': Fonts.textMedium }} />;", n(1)),
    bad("const o = { headerTitleStyle: { fontFamily: Fonts['textSemi'], fontSize: 17 } };", [
      says(1, 33, "Fonts.textSemi is a family name without its weight where the language draws in the system font: spread fontOf('textSemi') instead (DESIGN 6.2)."),
    ]),
    bad('const a = <Text style={[Tabular, unread && { fontFamily: Fonts.textSemi }]} />;', n(1)),
    // Through a conditional, && , || or ??, in parentheses or a type assertion: one finding for the key.
    bad('const a = { fontFamily: chosen ? Fonts.textSemi : Fonts.text };', [
      says(1, 13, 'Fonts.textSemi or Fonts.text is a family name without its weight where the language draws in the system font: spread fontOf() with the role chosen inside it instead (DESIGN 6.2).'),
    ]),
    bad("const a = { fontFamily: (on && Fonts.textMedium) as string };\nconst b = { fontFamily: custom ?? Fonts.text };\nconst c = { fontFamily: custom || (x ? 'Inter' : Fonts.display) };", n(3)),
    // A role that is not written out.
    bad('const a = { fontFamily: Fonts[role] };', [
      says(1, 13, "Fonts.<role> is a family name without its weight where the language draws in the system font: spread fontOf('<role>') instead (DESIGN 6.2)."),
    ]),
    // A JSX attribute (react-native-svg's Text) and an assignment.
    bad('const a = <SvgText fontFamily={Fonts.textSemi} />;', n(1)),
    bad("style.fontFamily = Fonts.textSemi;\nstyle['fontFamily'] = big ? Fonts.display : Fonts.text;", n(2)),
    // Anywhere else in an app, theme.ts's neighbours included.
    bad('const g = { fontFamily: Fonts.text };', n(1), at('apps/client/src/constants/fonts.ts')),
    bad('const g = { fontFamily: Fonts.text };', n(1), at('apps/coach/src/app/(app)/_layout.tsx')),
    // The owner centre too: English, but drawn in the language's fonts like any screen (PLAN M03c).
    bad('const h = { fontFamily: Fonts.textSemi };', n(1), at('apps/coach/src/components/owner/parts.tsx')),
    bad('const h = { headerTitleStyle: { fontFamily: Fonts.textSemi, fontSize: 17 } };', n(1), at('apps/client/src/app/(app)/owner/_layout.tsx')),
    bad('const h = { fontFamily: Fonts.text };', n(1), at('apps/coach/src/components/owner-entry.tsx')),
  ],
});
