// The screen of design-worldwide §2.6: the language is saved, but its direction needs the app to start again and the
// reload that does it did not take (the start still found the other direction). Shown in the new language, in place
// of every other screen, until the person closes the app. The same file in both apps.
import { AuthPage } from '@/components/auth-page';

import { t, useI18n } from './index';

export function Restart() {
  const { app } = useI18n();
  return <AuthPage title={t('language.start.restart', { app })} intro={t('language.start.restartSaved')} footer={null} />;
}
