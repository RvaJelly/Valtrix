import { useState } from 'react';
import { View } from 'react-native';

import { LegalReader } from '@/components/legal/legal-reader';
import { Text } from '@/components/ui';
import { Colors, fontOf, Spacing } from '@/constants/theme';
import { T, t } from '@/i18n';
import { dateText } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { useTerms, versionDate } from '@/lib/terms';

// A day with its weekday and year in the app language, as the version is shown: 'Sunday 11 October 2026'.
export function fullDate(d: Date) {
  return dateText(d, 'full');
}

// A date that never breaks across two lines.
const keep = (date: string) => date.replace(/ /g, '\u00A0');

// On the sign-up form, after its Terms screen: the ticks go with this sign-up, so one quiet line and a
// way to read them again. The same file in both apps.
export function TermsAcceptedLine({ version }: { version: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' }} testID="terms-accepted-line">
      <Ionicons name="checkmark-circle-outline" size={16} color={Colors.textSecondary} style={{ marginTop: 1 }} />
      <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>
        <T
          k="legal.chrome.notes.acceptedAtSignUp"
          args={{ version: keep(versionDate(version)) }}
          tags={{
            link: (words) => (
              <Text
                tone="primary"
                accessibilityRole="link"
                onPress={() => setOpen(true)}
                testID="terms-read-again"
                style={{ ...fontOf('textMedium'), textDecorationLine: 'underline' }}>
                {words}
              </Text>
            ),
          }}
        />
      </Text>
      <LegalReader doc={open ? 'terms' : null} onClose={() => setOpen(false)} />
    </View>
  );
}

// In Settings › Help: which version the person accepted, and when.
export function TermsAcceptedNote() {
  const { accepted } = useTerms();
  if (!accepted) return null;
  const args = { version: keep(versionDate(accepted.version)), date: keep(fullDate(accepted.at)) };
  return (
    <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }} testID="terms-accepted-note">
      {accepted.recorded
        ? t('legal.chrome.notes.accepted', args)
        : accepted.early
          ? t('legal.chrome.notes.acceptedEarly', args)
          : t('legal.chrome.notes.acceptedWaiting', args)}
    </Text>
  );
}
