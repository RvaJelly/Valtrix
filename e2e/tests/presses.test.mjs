// e2e/tools/presses.mjs: the harness steps whose test id no file of the app has, so they go by English words and
// break in en-XA and ar-XB (Train 3's `sessions-past`), on a small planted repository and on this one.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';

import { main, presses } from '../tools/presses.mjs';

let root;
const put = (file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
};

before(() => {
  root = mkdtempSync(join(tmpdir(), 'e2e-presses-'));
  put(
    'apps/client/src/app/sessions.tsx',
    `export function Segmented({ testID, options }) {
  return options.map((o) => <Pressable key={o.value} testID={testID ? \`\${testID}-\${o.value}\` : undefined} />);
}
export function Chips({ testIDPrefix, options }) {
  return options.map((o) => <Pressable key={o.key} testID={testIDPrefix ? \`\${testIDPrefix}\${o.key}\` : undefined} />);
}
export function Field({ testID }) {
  return <Pressable testID={\`\${testID}-clear\`} />;
}
export function Sessions({ rows }) {
  return (
    <View testID="sessions">
      <Segmented testID="sessions-range" options={RANGES} />
      <Chips testIDPrefix="book-length-" options={LENGTHS} />
      <Field testID="sessions-search" />
      <Notice action={{ label: 'Try again', testID: 'sessions-retry' }} />
      {rows.map((r) => <Row key={r.id} testID={\`session-row-\${r.id}\`} />)}
      {rows.map((r, i) => <Text key={\`p\${i}\`} onPress={() => open(\`note-\${r.id}\`)}>{TONES['plain-word']}</Text>)}
    </View>
  );
}
`,
  );
  put('apps/coach/src/app/home.tsx', 'export const Home = () => <View testID="home-only-coach" />;\n');
  put(
    'e2e/fixtures/steps.mjs',
    `function target(page, testId, english) {
  return page.locator(\`[data-testid="\${testId}"]\`).or(page.getByText(english));
}
export async function press(page, testId, english = null) {
  await target(page, testId, english).click();
}
export const typeInField = async (page, testId, label, text) => target(page, testId, label).fill(text);
export const click = (page, testId) => page.locator(testId).click();
`,
  );
  put(
    'e2e/screens/client/sessions.mjs',
    `import { click, press as push, typeInField } from '../../fixtures/steps.mjs';
const PAST = 'sessions-past';
async function pushToast(page, testId, english) {
  await push(page, testId, english);
}
export default [
  // Found: a plain id, a template, a prefix, an option of a control, an ending, a property, a step of its own.
  { name: 'found', act: async (page, s) => {
    await push(page, 'sessions', 'Sessions');
    await push(page, \`session-row-\${s.id}\`, 'Tuesday');
    await push(page, 'book-length-45', '45 min');
    await push(page, 'sessions-range-week', 'Week');
    await typeInField(page, 'sessions-search-clear', 'Search', 'a');
    await pushToast(page, 'sessions-retry', 'Try again');
  } },
  // A step with no English words has nothing to fall back to.
  { name: 'no-words', act: async (page) => { await push(page, 'nowhere'); await push(page, 'nowhere', null); await click(page, 'nowhere'); } },
  { name: 'past', act: async (page) => { await push(page, PAST, 'Past sessions'); } },
  { name: 'toast', act: (page) => pushToast(page, 'reminder-60', '1 hour') },
  { name: 'range', act: (page) => push(page, 'sessions-length-week', 'Week') },
  { name: 'either', act: (page, s) => push(page, s.late ? 'sessions-late' : 'sessions', 'Late') },
  { name: 'loop', act: async (page) => { for (const [id, words] of [['sessions', 'A'], ['sessions-gone', 'B']]) await push(page, id, words); } },
  { name: 'field', act: (page) => typeInField(page, 'sessions-note', 'Note', 'x') },
  { name: 'other-app', act: (page) => push(page, 'home-only-coach', 'Home') },
  // A React key \`p\${i}\` and a template that is no test id do not answer for the ids that start alike.
  { name: 'react-key', act: (page) => push(page, 'plan-when-past', 'Past') },
  { name: 'react-key-hole', act: (page, s) => push(page, \`plan-day-\${s.day}\`, 'Monday') },
  { name: 'no-test-id', act: (page) => push(page, 'note-new', 'New note') },
  // A string that is no test id where it stands may still be one: only --verbose says so.
  { name: 'loose', act: (page) => push(page, 'plain-word', 'Plain') },
  { name: 'unread', act: (page, s) => push(page, s.testIdOf(), 'Something') },
];
`,
  );
  put('e2e/screens/coach/home.mjs', "import { press } from '../../fixtures/steps.mjs';\nexport default [{ name: 'home', act: (page) => press(page, 'home-only-coach', 'Home') }];\n");
});
after(() => rmSync(root, { recursive: true, force: true }));

test('a step whose id the app does not have is listed with its file, line, state and words', () => {
  const r = presses({ root });
  assert.deepEqual(
    r.fallbacks.map((s) => [s.state, s.id, s.words]),
    [
      ['past', 'sessions-past', "'Past sessions'"],
      ['toast', 'reminder-60', "'1 hour'"],
      ['range', 'sessions-length-week', "'Week'"],
      ['either', 'sessions-late', "'Late'"],
      ['loop', 'sessions-gone', 'words'],
      ['field', 'sessions-note', "'Note'"],
      ['other-app', 'home-only-coach', "'Home'"],
      ['react-key', 'plan-when-past', "'Past'"],
      ['react-key-hole', 'plan-day-${…}', "'Monday'"],
      ['no-test-id', 'note-new', "'New note'"],
    ],
  );
  assert.deepEqual(r.fallbacks.map((s) => s.lacking), Array(10).fill(['client']));
  assert.deepEqual(r.loose.map((s) => [s.state, s.id]), [['loose', 'plain-word']]);
  assert.deepEqual(r.unread.map((s) => [s.state, s.source]), [['unread', 's.testIdOf()']]);
});

test('the command prints the list, takes --app, and fails only with --check', () => {
  const run = (...args) => {
    const lines = [];
    const code = main(args, (s) => lines.push(s), (s) => lines.push(s), root);
    return { code, text: lines.join('\n') };
  };
  const all = run();
  assert.equal(all.code, 0);
  assert.match(all.text, /fallback e2e\/screens\/client\/sessions\.mjs:\d+ \(past\): push sessions-past, else 'Past sessions': no such test id in apps\/client\/src/);
  assert.doesNotMatch(all.text, /^loose/m);
  assert.match(run('--verbose').text, /^loose +e2e\/screens\/client\/sessions\.mjs:\d+ \(loose\): push plain-word, else 'Plain'/m);
  assert.equal(run('--check').code, 1);
  const coach = run('--app', 'coach', '--check');
  assert.equal(coach.code, 0, coach.text);
  assert.equal(run('--app', 'site').code, 2);
  assert.equal(run('--what').code, 2);
});

test('this repository’s harness is read', () => {
  const r = presses();
  assert.ok(r.total > 150, `${r.total} steps`);
  assert.ok(r.functions.some((f) => f === 'e2e/screens/client/booking.mjs press'));
});
