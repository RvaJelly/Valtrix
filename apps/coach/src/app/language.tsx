import { useState } from 'react';

import { AuthPage } from '@/components/auth-page';
import { LanguageList } from '@/components/language-list';
import { Button, Text } from '@/components/ui';
import { t, useI18n } from '@/i18n';

// The language gate (design-worldwide §2.1, §2.2): the first screen of a phone or browser with no language saved,
// before Welcome. The first suggestion is selected when it opens, so most people only press Continue. Choosing a row
// switches at once, so the screen and the button are already in that language; Continue saves the choice.
export default function LanguageGate() {
  const { locale, suggested, setLanguage } = useI18n();
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    // Saved: the gate closes and Welcome opens (lib/root-gates.ts).
    if (!(await setLanguage(locale, 'choose'))) setBusy(false);
  }

  return (
    <AuthPage
      title={t('language.picker.title')}
      footer={<Button title={t('language.picker.continue')} onPress={go} loading={busy} testID="language-continue" />}>
      <LanguageList selected={locale} suggested={suggested} onSelect={(code) => setLanguage(code, 'gate')} />
      <Text variant="footnote" tone="secondary">
        {t('language.picker.later')}
      </Text>
    </AuthPage>
  );
}
