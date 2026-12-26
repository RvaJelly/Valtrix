// The picker's list (design-worldwide §2.2), on the gate (app/language.tsx) and the Language page
// (app/(app)/settings/language.tsx): Suggested at the top, then a search field and every language this build lists,
// sorted by its own name. Each row shows the language's own name, its name in the app language (both wrap, never
// cut: some names are long) and "Made by machine" while parts of it are; the row's label starts with the own name,
// and the row says which language it is in, so a screen reader reads that name with the right voice (iOS and the
// web). The same file in both apps.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRTL } from '@/components/dir';
import { Group, SearchField, Section, StatusPill, Text } from '@/components/ui';
import { Colors, Spacing, themed } from '@/constants/theme';
import { compareRoot, langProps, languageName, listed, searchMatches, t, type Language } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';

type Props = {
  // The language selected (the one on screen).
  selected: string;
  onSelect: (code: string) => void;
  // The codes for Suggested, best first.
  suggested: readonly string[];
};

export function LanguageList({ selected, onSelect, suggested }: Props) {
  const [query, setQuery] = useState('');
  const all = listed();
  const byCode = new Map(all.map((l) => [l.code, l]));
  const top = suggested.map((c) => byCode.get(c)).filter((l): l is Language => !!l);
  const sorted = [...all].sort((a, b) => compareRoot(a.own, b.own));
  const shown = query.trim()
    ? sorted.filter((l) => searchMatches(query, l.own) || searchMatches(query, languageName(l.code)))
    : sorted;

  return (
    <View style={styles.list}>
      {top.length ? (
        <Section title={t('language.picker.suggested')}>
          <Group testID="language-suggested">
            {top.map((l, i) => (
              <LanguageRow
                key={l.code}
                language={l}
                selected={l.code === selected}
                last={i === top.length - 1}
                onPress={() => onSelect(l.code)}
                testID={`language-suggested-${l.code}`}
              />
            ))}
          </Group>
        </Section>
      ) : null}
      <Section title={t('language.picker.all')}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('language.picker.search')} />
        {shown.length ? (
          <Group testID="language-all">
            {shown.map((l, i) => (
              <LanguageRow
                key={l.code}
                language={l}
                selected={l.code === selected}
                last={i === shown.length - 1}
                onPress={() => onSelect(l.code)}
                testID={`language-${l.code}`}
              />
            ))}
          </Group>
        ) : (
          <Text tone="secondary" style={styles.none}>
            {t('language.picker.none', { query: query.trim() })}
          </Text>
        )}
      </Section>
    </View>
  );
}

function LanguageRow({
  language,
  selected,
  last,
  onPress,
  testID,
}: {
  language: Language;
  selected: boolean;
  last: boolean;
  onPress: () => void;
  testID: string;
}) {
  const name = languageName(language.code);
  // The own name alone when the two are the same (English in English).
  const both = name !== language.own;
  const lang = langProps(language.code);
  const rtl = useRTL();
  // On the web, lang on a view also lays out the view and what it holds in that language's direction
  // (react-native-web): the row, what it holds and the lines of both names keep the screen's. Inside its line the own
  // name keeps its language (and so its direction), and the other name the direction of its first letter, as a text
  // by itself has it there (a name in Latin letters keeps its order in a right-to-left screen).
  const keepDir = lang.lang ? ({ dir: rtl ? 'rtl' : 'ltr' } as const) : null;
  const keepRun = keepDir ? ({ dir: 'auto' } as const) : null;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      // The web reads the state from aria-checked.
      aria-checked={selected}
      accessibilityLabel={both ? t('language.picker.rowLabel', { own: language.own, name }) : language.own}
      onPress={onPress}
      testID={testID}
      {...lang}
      {...keepDir}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.tint }]}>
      <View style={[styles.body, !last && styles.line]} {...keepDir}>
        <View style={styles.main}>
          <View style={styles.text}>
            <Text variant="rowTitle" {...keepDir}>
              <Text {...lang}>{language.own}</Text>
            </Text>
            {both ? (
              <Text variant="footnote" tone="secondary" {...keepDir}>
                <Text {...keepRun}>{name}</Text>
              </Text>
            ) : null}
          </View>
          {language.machine ? <StatusPill tone="neutral" label={t('language.picker.machine')} /> : null}
        </View>
        <View style={styles.check}>
          {selected ? <Ionicons name="checkmark" size={20} color={Colors.accentText} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = themed(() => ({
  list: {
    gap: Spacing.section,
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
    minHeight: 64,
    paddingVertical: 10,
    paddingEnd: Spacing.gutter,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  // The pill goes under the names when they would get less than about half the room (as a ListRow's status).
  main: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.tight,
    rowGap: 6,
  },
  text: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '42%',
    minWidth: 0,
    gap: 2,
  },
  check: {
    width: 20,
    alignItems: 'center',
  },
  none: {
    paddingVertical: Spacing.tight,
  },
}));
