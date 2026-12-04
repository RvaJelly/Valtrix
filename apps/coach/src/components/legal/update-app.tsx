import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { Button, Notice, Text, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { haptic } from '@/lib/haptics';
import { useTerms, versionDate } from '@/lib/terms';

// The latest Android builds (the release workflows name them by app). The hold screen's Update uses them too.
export const DOWNLOADS = {
  coach: 'https://github.com/RvaJelly/valtrix/releases/latest/download/voltrix-coach.apk',
  client: 'https://github.com/RvaJelly/valtrix/releases/latest/download/voltrix.apk',
} as const;

// A store build (extra.storeBuild, which config/stores.js sets only for the store workflows) is updated through
// Google Play, which allows no other way; every other Android build updates from the download.
const STORE_BUILD = Constants.expoConfig?.extra?.storeBuild === true;
const PACKAGES = { coach: 'com.voltrix.coach', client: 'com.voltrix.client' } as const;

export function androidUpdate(app: keyof typeof DOWNLOADS) {
  return STORE_BUILD
    ? { url: `https://play.google.com/store/apps/details?id=${PACKAGES[app]}`, store: true }
    : { url: DOWNLOADS[app], store: false };
}

// Shown when our Terms are newer than this build knows: it can't show them, so it asks for the update
// first. Calm, with one thing to do. The same file in Voltrix and Voltrix Coach.
export function UpdateApp() {
  const terms = useTerms();
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const name = terms.appName;
  const android = androidUpdate(terms.app);

  async function act() {
    if (Platform.OS === 'web') {
      window.location.reload();
      return;
    }
    if (Platform.OS === 'android') {
      Linking.openURL(android.url).catch(() => {});
      return;
    }
    // iPhone: check again, in case the version was a mistake that has been put right.
    setBusy(true);
    await terms.checkVersion();
    setBusy(false);
    setTried(true);
    haptic.warning();
  }

  return (
    <AuthPage
      title={t('legal.chrome.update.title', { app: name })}
      intro={t('legal.chrome.update.intro', {
        date: versionDate(terms.current).replace(/ /g, '\u00A0'),
        app: name,
      })}
      footer={
        <>
          <Button
            title={
              Platform.OS === 'web'
                ? t('legal.chrome.update.reload')
                : Platform.OS !== 'android'
                  ? t('legal.chrome.update.checkAgain')
                  : android.store
                    ? t('legal.chrome.update.openPlay')
                    : t('legal.chrome.update.download')
            }
            icon={Platform.OS === 'android' ? 'download-outline' : 'refresh-outline'}
            onPress={act}
            loading={busy}
            testID="update-app"
          />
          {session ? (
            <TextLink
              lead={t('legal.chrome.account.notYours')}
              label={t('legal.chrome.account.signOut')}
              onPress={signOut}
            />
          ) : null}
        </>
      }>
      {Platform.OS === 'android' && android.store ? (
        <Text variant="footnote" tone="secondary">
          {t('legal.chrome.update.playNote', { app: name })}
        </Text>
      ) : Platform.OS === 'android' ? (
        <Text variant="footnote" tone="secondary">
          {t('legal.chrome.update.downloadNote')}
        </Text>
      ) : Platform.OS === 'ios' ? (
        <Text variant="footnote" tone="secondary">
          {t('legal.chrome.update.iosNote', { app: name })}
        </Text>
      ) : null}
      {tried ? <Notice>{t('legal.chrome.update.stillOld')}</Notice> : null}
    </AuthPage>
  );
}
