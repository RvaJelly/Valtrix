// Settings › Units and formats (design-worldwide 2.3, 4.1), titled so in its header: the region whose formats dates,
// times and numbers follow (Automatic, or any region by its CLDR name), the clock, the first day of the week, the
// digits for a language with its own, and the weight and length units. A line at the top shows a date, a time, a number
// and a weight as they will look (its date the first day of this week, so it follows that choice too); for someone
// whose formats were kept from before this update (2.8), a line says so until they change one. Each choice saves by
// itself. The same file in both apps.
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SettingsPage, UnitPickers } from '@/components/settings-parts';
import { Group, Notice, SearchField, Section, Segmented, Text } from '@/components/ui';
import { Colors, Spacing, themed } from '@/constants/theme';
import { fmt, loadLanguage, searchMatches, t, useI18n } from '@/i18n';
import { collator, type TextTables } from '@/i18n/generated/core/index';
import regionData from '@/i18n/generated/data/regions.json';
import tables from '@/i18n/generated/data/text-tables.json';
import type { Formats } from '@/i18n/storage';
import { dateText, shortDate, time24 } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { useSettings } from '@/lib/settings';
import { formatNumber, formatWeight } from '@/lib/units';

type Weekday = NonNullable<Formats['firstDay']>;
type Own = { system: string; chars: string } | null;

const AUTO = 'auto';
// Every region regions.json knows, by its two-letter code (the macro-regions have numbers).
const REGIONS = Object.keys((regionData as unknown as { regions: Record<string, unknown> }).regions).filter((code) =>
  /^[A-Z]{2}$/.test(code),
);
// A Monday, a Saturday and a Sunday, for the names of the days the week may start on.
const DAYS: { day: Weekday; date: string }[] = [
  { day: 1, date: '2026-10-05' },
  { day: 6, date: '2026-10-10' },
  { day: 7, date: '2026-10-11' },
];

// A language's own digits from its format pack ('arab', '٠١٢٣٤٥٦٧٨٩'), or null when it writes 0–9 only.
function ownDigits(pack: unknown): Own {
  const p = pack as { native?: unknown; digitChars?: Record<string, unknown> } | null | undefined;
  const system = typeof p?.native === 'string' ? p.native : null;
  const chars = system ? p?.digitChars?.[system] : null;
  if (!system || system === 'latn' || typeof chars !== 'string' || [...chars].length !== 10) return null;
  return { system, chars };
}

// The pack comes with the language's bundle; it is read once per language.
const ownByLanguage = new Map<string, Own>();
function useOwnDigits(code: string): Own {
  const [read, setRead] = useState<{ code: string; own: Own } | null>(null);
  useEffect(() => {
    if (ownByLanguage.has(code)) return;
    let live = true;
    loadLanguage(code).then((bundle) => {
      const own = ownDigits(bundle?.format);
      ownByLanguage.set(code, own);
      if (live) setRead({ code, own });
    });
    return () => {
      live = false;
    };
  }, [code]);
  if (ownByLanguage.has(code)) return ownByLanguage.get(code) ?? null;
  return read?.code === code ? read.own : null;
}

export default function UnitSettings() {
  const { formats, prefs, setFormats, locale } = useI18n();
  const { settings } = useSettings();
  const own = useOwnDigits(locale);
  // The first day of this week, so the date follows the first day chosen below, and an evening time, so the clock
  // shows which it is.
  const now = new Date();
  const back = (((now.getDay() + 6) % 7) + 1 - fmt().firstDay() + 7) % 7;
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, 12);
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 30);
  const example = t('format.app.page.example', {
    date: shortDate(weekStart),
    time: time24(evening),
    number: formatNumber(1250.5, 1),
    weight: formatWeight(62.5, settings.units),
  });
  const choose = (patch: Partial<Formats>) => setFormats(patch);

  return (
    <SettingsPage>
      <Stack.Screen options={{ title: t('format.app.page.title') }} />
      <Group>
        <View style={styles.example}>
          <Text variant="headline" testID="formats-example">
            {example}
          </Text>
        </View>
      </Group>
      {formats?.kept ? (
        <Notice>
          <Text testID="formats-kept">{t('format.app.page.kept')}</Text>
        </Notice>
      ) : null}
      <RegionPicker chosen={formats?.region ?? null} shown={prefs.region} locale={locale} onChoose={(region) => choose({ region })} />
      <Section title={t('format.app.page.time')}>
        <Segmented
          testID="formats-time"
          options={[
            { value: AUTO, label: t('format.app.page.automatic') },
            { value: 'h23', label: t('format.app.page.h23') },
            { value: 'h12', label: t('format.app.page.h12') },
          ]}
          value={formats?.hourCycle ?? AUTO}
          onChange={(value) => choose({ hourCycle: value === 'h12' || value === 'h23' ? value : null })}
        />
      </Section>
      {/* Four choices with whole day names: rows, which fit in any language where four segments would not. */}
      <Section title={t('format.app.page.firstDay')}>
        <Group testID="formats-firstDay">
          <ChoiceRow
            name={t('format.app.page.automatic')}
            selected={!formats?.firstDay}
            last={false}
            onPress={() => choose({ firstDay: null })}
            testID="formats-firstDay-auto"
          />
          {DAYS.map(({ day, date }, i) => (
            <ChoiceRow
              key={day}
              name={dateText(date, 'weekday')}
              selected={formats?.firstDay === day}
              last={i === DAYS.length - 1}
              onPress={() => choose({ firstDay: day })}
              testID={`formats-firstDay-${day}`}
            />
          ))}
        </Group>
      </Section>
      {own ? (
        <Section title={t('format.app.page.digits')}>
          <Segmented
            testID="formats-digits"
            options={[
              { value: AUTO, label: t('format.app.page.automatic') },
              { value: 'latn', label: '0–9' },
              { value: own.system, label: `${[...own.chars][0]}–${[...own.chars][9]}` },
            ]}
            value={formats?.digits === 'latn' || formats?.digits === own.system ? formats.digits : AUTO}
            onChange={(value) => choose({ digits: value === AUTO ? null : value })}
          />
        </Section>
      ) : null}
      <UnitPickers />
    </SettingsPage>
  );
}

// The region: a row that says which it is, and under it, while open, a search and every region by its name in the
// app language.
function RegionPicker({
  chosen,
  shown,
  locale,
  onChoose,
}: {
  chosen: string | null;
  shown: string;
  locale: string;
  onChoose: (region: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const f = fmt();
  const current = chosen ? f.regionName(chosen) : t('format.app.page.automaticRegion', { region: f.regionName(shown) });
  const pick = (region: string | null) => {
    setOpen(false);
    setQuery('');
    onChoose(region);
  };
  let rows: { code: string; name: string }[] = [];
  if (open) {
    const sorter = collator(locale, undefined, tables as unknown as TextTables);
    rows = REGIONS.map((code) => ({ code, name: f.regionName(code) }))
      .filter((r) => r.name !== r.code)
      .sort((a, b) => sorter.compare(a.name, b.name));
    if (query.trim()) rows = rows.filter((r) => searchMatches(query, r.name) || searchMatches(query, r.code));
  }
  return (
    <Section title={t('format.app.page.region')}>
      <Group>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          testID="formats-region"
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.tint }]}>
          <View style={styles.body}>
            <Text variant="rowTitle" style={styles.text}>
              {current}
            </Text>
            <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.textSecondary} />
          </View>
        </Pressable>
      </Group>
      {open ? (
        <>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('format.app.page.regionSearch')}
            testID="formats-region-search"
          />
          {rows.length ? (
            <Group testID="formats-regions">
              {query.trim() ? null : (
                <ChoiceRow
                  name={t('format.app.page.automatic')}
                  selected={!chosen}
                  last={false}
                  onPress={() => pick(null)}
                  testID="formats-region-auto"
                />
              )}
              {rows.map((r, i) => (
                <ChoiceRow
                  key={r.code}
                  name={r.name}
                  selected={r.code === chosen}
                  last={i === rows.length - 1}
                  onPress={() => pick(r.code)}
                  testID={`formats-region-${r.code}`}
                />
              ))}
            </Group>
          ) : (
            <Text tone="secondary" style={styles.none}>
              {t('format.app.page.regionNone', { query: query.trim() })}
            </Text>
          )}
        </>
      ) : null}
    </Section>
  );
}

// One choice of a list: its name, and a check when it is the one chosen.
function ChoiceRow({
  name,
  selected,
  last,
  onPress,
  testID,
}: {
  name: string;
  selected: boolean;
  last: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={name}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.tint }]}>
      <View style={[styles.body, !last && styles.line]}>
        <Text variant="rowTitle" style={styles.text}>
          {name}
        </Text>
        <View style={styles.check}>
          {selected ? <Ionicons name="checkmark" size={20} color={Colors.accentText} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = themed(() => ({
  example: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.tight,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingStart: Spacing.gutter,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 56,
    paddingVertical: 10,
    paddingEnd: Spacing.gutter,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  check: {
    width: 20,
    alignItems: 'center',
  },
  none: {
    paddingVertical: Spacing.tight,
  },
}));
