// The on-device format checks (design-worldwide 12.2, PLAN F5), in test builds only: every golden vector of
// generated/checks.json (F1b's golden.json: English in ZA as today's code wrote it, and other locales, zones and digit
// systems as Node's Intl wrote them) through this app's own formatters on this phone's engine, with pass or fail for
// each, and the zone checks behind zoneWorks() (4.7). A vector's format pack is its language's in this build, else the
// one checks.json carries for it (a test build carries every one its prefs name); a vector with neither is not run.
// It renders nothing unless EXPO_PUBLIC_I18N_PSEUDO is 1, the builds that have checks.json. The same file in both apps.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Group, PageHeader, Section, SkeletonRows, StatusPill, Text, type StatusTone } from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { loadLanguage, t } from '@/i18n';
import { textOps, type TextTables } from '@/i18n/generated/core/index';
import { createFormatters } from '@/i18n/generated/core/format/index';
import type { FormatPack, FormatPrefs, Formatters } from '@/i18n/generated/core/types';
import regions from '@/i18n/generated/data/regions.json';
import tables from '@/i18n/generated/data/text-tables.json';
import { zoneChecks, zoneWorks } from '@/lib/zones';

type Vector = {
  id: string;
  prefs: string;
  now: string;
  call: string;
  args: unknown[];
  expected: unknown;
  match: 'exact' | 'spaces';
};
type Checks = { prefs: Record<string, FormatPrefs>; vectors: Vector[]; packs?: Record<string, FormatPack> };
type State = 'pass' | 'fail' | 'notRun';
type Result = { id: string; prefs: string; call: string; state: State; expected: string; got: string };

const PSEUDO = process.env.EXPO_PUBLIC_I18N_PSEUDO === '1';
const TONE: Record<State, StatusTone> = { pass: 'success', fail: 'danger', notRun: 'muted' };

// checks.json is written only into test builds (i18n/tools/lib/app.mjs); Metro's allowOptionalDependencies makes a
// missing file throw here rather than stop the build.
function readChecks(): Checks | null {
  try {
    return require('@/i18n/generated/checks.json') as Checks;
  } catch {
    return null;
  }
}

function label(state: State): string {
  if (state === 'pass') return t('format.app.check.pass');
  if (state === 'fail') return t('format.app.check.fail');
  return t('format.app.check.notRun');
}

// A value as the page shows it: text as it is, anything else (a number, null) as JSON.
function shown(value: unknown): string {
  return typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value));
}

// "spaces" vectors come from Node's Intl, whose spaces may differ from CLDR's: U+00A0 and U+202F read as spaces.
function spaced(value: string): string {
  return value.replace(/[\u00a0\u202f]/g, ' ');
}

function same(got: unknown, v: Vector): boolean {
  if (typeof v.expected !== 'string' || typeof got !== 'string') return Object.is(got, v.expected);
  return v.match === 'spaces' ? spaced(got) === spaced(v.expected) : got === v.expected;
}

// Every vector through createFormatters with its prefs and clock, as i18n/tests/format-golden.test.mjs runs them on
// Node: {"date": ISO} is a Date, {"now": true} the clock's date.
async function runChecks(checks: Checks): Promise<Result[]> {
  const text = textOps(tables as unknown as TextTables);
  const packs = new Map<string, FormatPack | null>();
  for (const prefs of Object.values(checks.prefs)) {
    if (packs.has(prefs.locale)) continue;
    const bundle = await loadLanguage(prefs.locale);
    packs.set(prefs.locale, (bundle?.format as FormatPack | undefined) ?? checks.packs?.[prefs.locale] ?? null);
  }
  const made = new Map<string, Formatters>();
  return checks.vectors.map((v) => {
    const prefs = checks.prefs[v.prefs];
    const pack = prefs ? packs.get(prefs.locale) : null;
    const base = { id: v.id, prefs: v.prefs, call: v.call, expected: shown(v.expected) };
    if (!prefs || !pack) return { ...base, state: 'notRun', got: '' };
    const now = new Date(v.now);
    const key = `${v.prefs} ${v.now}`;
    let f = made.get(key);
    if (!f) {
      f = createFormatters(pack, regions, prefs, text, () => now);
      made.set(key, f);
    }
    const args = v.args.map((a) => {
      if (a && typeof a === 'object' && 'date' in a) return new Date(String((a as { date: unknown }).date));
      if (a && typeof a === 'object' && (a as { now?: unknown }).now === true) return now;
      return a;
    });
    let got: unknown;
    try {
      got = (f as unknown as Record<string, (...a: unknown[]) => unknown>)[v.call](...args);
    } catch (e) {
      got = e instanceof Error ? e.message : String(e);
    }
    return { ...base, state: same(got, v) ? 'pass' : 'fail', got: shown(got) };
  });
}

export default function I18nCheck() {
  return PSEUDO ? <CheckPage /> : null;
}

function CheckPage() {
  const [results, setResults] = useState<Result[] | null>(null);
  const [zones] = useState(() => zoneChecks());
  const works = zoneWorks();

  useEffect(() => {
    let live = true;
    const checks = readChecks();
    (checks ? runChecks(checks) : Promise.resolve([])).then((done) => {
      const failed = done.filter((r) => r.state === 'fail');
      // A test run reads the console: a failing vector fails the screen (e2e/checks/layout.mjs).
      if (failed.length) console.error(`i18n-check: ${failed.map((r) => `${r.id} ${r.got} ≠ ${r.expected}`).join('; ')}`);
      if (live) setResults(done);
    });
    return () => {
      live = false;
    };
  }, []);

  const ran = results?.filter((r) => r.state !== 'notRun') ?? [];
  const skipped = (results?.length ?? 0) - ran.length;
  const groups = results ? [...new Set(results.map((r) => r.prefs))] : [];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title={t('format.app.check.title')} />
        <Section title={t('format.app.check.zones')}>
          <Group testID="check-zones">
            <Row id="check-zone-works" title={t('format.app.check.zones')} state={works ? 'pass' : 'fail'} last={false} />
            {zones.map((z, i) => (
              <Row
                key={`${z.zone} ${z.at}`}
                id={`check-zone-${i}`}
                title={z.zone}
                detail={z.at}
                state={z.pass ? 'pass' : 'fail'}
                expected={z.expected}
                got={z.got ?? ''}
                last={i === zones.length - 1}
              />
            ))}
          </Group>
        </Section>
        <Section title={t('format.app.check.vectors')}>
          {results ? (
            <View style={styles.summary}>
              <Text variant="headline" testID="check-summary">
                {t('format.app.check.summary', { passed: ran.filter((r) => r.state === 'pass').length, total: ran.length })}
              </Text>
              {skipped > 0 ? (
                <Text tone="secondary" testID="check-skipped">
                  {t('format.app.check.skipped', { count: skipped })}
                </Text>
              ) : null}
            </View>
          ) : (
            <SkeletonRows count={3} compact oneLine />
          )}
        </Section>
        {groups.map((prefs) => (
          <PrefsGroup key={prefs} prefs={prefs} results={(results ?? []).filter((r) => r.prefs === prefs)} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

// How many of a group's vectors passed, or, when its language is not in this build, that none ran.
function groupLine(results: Result[]): string {
  const ran = results.filter((r) => r.state !== 'notRun');
  if (!ran.length) return t('format.app.check.skipped', { count: results.length });
  return t('format.app.check.summary', { passed: ran.filter((r) => r.state === 'pass').length, total: ran.length });
}

// The vectors of one set of prefs ("de-DE-NY"), with how many of them passed.
function PrefsGroup({ prefs, results }: { prefs: string; results: Result[] }) {
  return (
    <Section title={prefs}>
      <Text tone="secondary" testID={`check-group-${prefs}`}>
        {groupLine(results)}
      </Text>
      <Group testID={`check-vectors-${prefs}`}>
        {results.map((r, i) => (
          <Row
            key={r.id}
            id={`check-${r.id}`}
            title={r.id}
            detail={r.call}
            state={r.state}
            expected={r.expected}
            got={r.got}
            last={i === results.length - 1}
          />
        ))}
      </Group>
    </Section>
  );
}

// One check: its name, what it calls, pass or fail, and for a failure the known answer and what this phone gave.
function Row({
  id,
  title,
  detail,
  state,
  expected,
  got,
  last,
}: {
  id: string;
  title: string;
  detail?: string;
  state: State;
  expected?: string;
  got?: string;
  last: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.line]} testID={id}>
      <View style={styles.head}>
        <View style={styles.name}>
          <Text variant="rowTitle">{title}</Text>
          {detail ? (
            <Text variant="footnote" tone="secondary">
              {detail}
            </Text>
          ) : null}
        </View>
        <StatusPill tone={TONE[state]} label={label(state)} testID={`${id}-${state}`} />
      </View>
      {state === 'fail' && expected !== undefined ? (
        <>
          <Text variant="footnote" tone="secondary">
            {t('format.app.check.expected', { text: expected })}
          </Text>
          <Text variant="footnote" tone="danger">
            {t('format.app.check.got', { text: got ?? '' })}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  summary: {
    gap: Spacing.one,
  },
  row: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: 10,
    gap: Spacing.one,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  name: {
    flex: 1,
    minWidth: 0,
  },
}));
