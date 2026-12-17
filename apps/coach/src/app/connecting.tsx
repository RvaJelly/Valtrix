import { useState } from 'react';
import { View } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { Button, Notice, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { haptic } from '@/lib/haptics';

// Shown when Voltrix Coach opens on weak or no signal and only the server can say where the trainer goes next:
// their profile hasn't arrived and the phone has no copy of it, or the copy would send them to Set up or the
// paywall (lib/root-gates.ts). The trainer is still signed in. The app opens by itself once the profile arrives
// (lib/auth.tsx asks again every 20 seconds and each time the app comes back), or with Try again.
export default function Connecting() {
  const { recheckProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  async function tryAgain() {
    setBusy(true);
    const fresh = await recheckProfile();
    // The profile arrived: the root layout opens the right screen.
    if (fresh) return;
    setBusy(false);
    setTried(true);
    haptic.warning();
  }

  return (
    <AuthPage
      icon="cloud-offline-outline"
      title={t('coach.start.connecting.title')}
      intro={t('coach.start.connecting.intro')}
      footer={
        <>
          <Button title={t('coach.start.auth.tryAgain')} onPress={tryAgain} loading={busy} testID="connecting-try-again" />
          <TextLink label={t('coach.start.auth.signOut')} onPress={signOut} />
        </>
      }>
      {tried ? (
        <View testID="connecting-tried">
          <Notice>{t('coach.start.connecting.still')}</Notice>
        </View>
      ) : null}
    </AuthPage>
  );
}
