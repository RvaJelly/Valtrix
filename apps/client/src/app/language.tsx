import { useEffect, useState } from 'react';

import { AuthPage } from '@/components/auth-page';
import { LanguageList } from '@/components/language-list';
import { Button, Text } from '@/components/ui';
import { listedCodes, t, useI18n } from '@/i18n';
import { inviteLanguage, suggestions } from '@/i18n/storage';
import { usePendingInvite } from '@/lib/pending-invite';

// The language gate (design-worldwide §2.1, §2.2): the first screen of a phone or browser with no language saved,
// before Welcome. Suggested starts with the language of a trainer's invite (/i/<code>?l=af), then the device's. The
// first suggestion is selected when it opens, so most people only press Continue. Choosing a row switches at once,
// so the screen and the button are already in that language; Continue saves the choice.
export default function LanguageGate() {
  const { locale, deviceLanguages, setLanguage, preselect } = useI18n();
  const { invite } = usePendingInvite();
  const [busy, setBusy] = useState(false);
  const suggested = suggestions(deviceLanguages, listedCodes(), invite?.lang);

  // The invite's language, when this build lists it, is selected in place of the device's. The provider decides it
  // once, outside this screen: every change of language draws the screens again, so this screen forgets its state.
  const invited = inviteLanguage(invite?.lang, listedCodes());
  useEffect(() => {
    if (invited) preselect(invited);
  }, [invited, preselect]);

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
