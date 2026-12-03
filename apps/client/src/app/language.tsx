import { useEffect, useState } from 'react';

import { AuthPage } from '@/components/auth-page';
import { LanguageList } from '@/components/language-list';
import { Button, Text } from '@/components/ui';
import { listedCodes, t, useI18n } from '@/i18n';
import { suggestions } from '@/i18n/storage';
import { usePendingInvite } from '@/lib/pending-invite';

// The language gate (design-worldwide §2.1, §2.2): the first screen of a phone or browser with no language saved,
// before Welcome. Suggested starts with the language of a trainer's invite (/i/<code>?l=af), then the device's. The
// first suggestion is selected when it opens, so most people only press Continue. Choosing a row switches at once,
// so the screen and the button are already in that language; Continue saves the choice.
export default function LanguageGate() {
  const { locale, deviceLanguages, setLanguage } = useI18n();
  const { invite } = usePendingInvite();
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(false);
  const suggested = suggestions(deviceLanguages, listedCodes(), invite?.lang);

  // The invite's language, once it is known, is the one selected, unless the person has already picked a row.
  const invited = invite?.lang ? suggested[0] : undefined;
  useEffect(() => {
    if (invited && !picked && invited !== locale) setLanguage(invited, 'gate');
  }, [invited, picked, locale, setLanguage]);

  async function go() {
    setBusy(true);
    // Saved: the gate closes and Welcome opens (lib/root-gates.ts).
    if (!(await setLanguage(locale, 'choose'))) setBusy(false);
  }

  return (
    <AuthPage
      title={t('language.picker.title')}
      footer={<Button title={t('language.picker.continue')} onPress={go} loading={busy} testID="language-continue" />}>
      <LanguageList
        selected={locale}
        suggested={suggested}
        onSelect={(code) => {
          setPicked(true);
          setLanguage(code, 'gate');
        }}
      />
      <Text variant="footnote" tone="secondary">
        {t('language.picker.later')}
      </Text>
    </AuthPage>
  );
}
