import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { legalDoc, useShortTexts } from '@/components/legal/legal-document';
import { LegalReader } from '@/components/legal/legal-reader';
import { Text, TextLink } from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { fmt, t, type Key } from '@/i18n';

// The short version of the Community Rules, word for word (legal-content.ts).
const RULES = legalDoc('community').blocks.find((b) => b.title === 'The short version')?.points ?? [];
// The line under them: the Community Rules' last introduction paragraph, without its pointer to the Terms.
const LINE = (legalDoc('community').intro.at(-1) ?? '').replace(/ \(see [^()]*\)(?=\.$)/, '');
// The same in the app language (i18n/en/legal/short.json, built by scripts/legal from the same content), one key
// for each place in the list. A rule the content gained that has no key here yet shows in English.
const RULE_KEYS = [
  'legal.short.community.rule1',
  'legal.short.community.rule2',
  'legal.short.community.rule3',
  'legal.short.community.rule4',
  'legal.short.community.rule5',
  'legal.short.community.rule6',
  'legal.short.community.rule7',
  'legal.short.community.rule8',
] as const satisfies readonly Key[];

// The rules everyone agrees to before their first story or reel: the short version of the Community
// Rules as a calm numbered list, and the full Community Rules (the ones accepted with the Terms) one tap
// away, over the new-post screen. In another app language the rules and the line show as legal-document's
// useShortTexts says (design-worldwide 8.2).
export function CommunityRules() {
  const [reading, setReading] = useState(false);
  const short = useShortTexts();
  return (
    <View style={{ gap: Spacing.four }}>
      {short.head}
      <View>
        {RULES.map((rule, i) => (
          <View key={rule} style={[styles.rule, i < RULES.length - 1 && styles.line]}>
            <Text variant="label" tone="tertiary" style={[styles.number, Tabular]}>
              {fmt().digits(String(i + 1).padStart(2, '0'))}
            </Text>
            <Text variant="callout" style={{ flex: 1 }} {...short.lang}>
              {i < RULE_KEYS.length ? short.pick(t(RULE_KEYS[i]), rule) : rule}
            </Text>
          </View>
        ))}
      </View>
      <Text variant="footnote" tone="secondary" {...short.lang}>
        {short.pick(t('legal.short.community.line'), LINE)}
      </Text>
      <TextLink label={t('legal.chrome.rules.readFull')} onPress={() => setReading(true)} testID="rules-full" />
      <LegalReader doc={reading ? 'community' : null} onClose={() => setReading(false)} />
    </View>
  );
}

const styles = themed(() => ({
  rule: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.tight,
    paddingVertical: Spacing.tight,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  number: {
    width: 24,
    marginTop: 3,
  },
}));
