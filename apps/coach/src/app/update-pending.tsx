import { useState } from 'react';
import { View } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { Button, Notice, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { haptic } from '@/lib/haptics';

// Shown when this version of Voltrix Coach finds a database that hasn't been updated for it yet, so
// most screens couldn't load. Nothing is lost: the app opens by itself once the update is in, each
// time it comes back to the front, or with Try again.
export default function UpdatePending() {
  const { recheckProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  async function tryAgain() {
    setBusy(true);
    const fresh = await recheckProfile();
    // The update is in: the root layout opens the app.
    if (fresh && !fresh.older_database) return;
    setBusy(false);
    setTried(true);
    haptic.warning();
  }

  return (
    <AuthPage
      title={t('coach.start.updatePending.title')}
      intro={t('coach.start.updatePending.intro')}
      footer={
        <>
          <Button title={t('coach.start.auth.tryAgain')} onPress={tryAgain} loading={busy} testID="update-try-again" />
          <TextLink label={t('coach.start.auth.signOut')} onPress={signOut} />
        </>
      }>
      {tried ? (
        <View testID="update-tried">
          <Notice>{t('coach.start.updatePending.notYet')}</Notice>
        </View>
      ) : null}
    </AuthPage>
  );
}
