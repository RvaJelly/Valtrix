import { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

import { Button, Text } from '@/components/ui';
import { VMark } from '@/components/v-mark';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { t, type Args } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { biometricKind, confirmIdentity, type BiometricKind } from '@/lib/biometrics';
import { useSettings } from '@/lib/settings';

// The app locks again after it has been in the background this long.
const RELOCK_AFTER_MS = 60_000;

// The phone's unlock as the messages' code: the four kinds they name, and any other kind as their `other` branch.
type KindArg = Args['client.start.lock.use']['kind'];

// True while the lock screen covers the app.
export function useAppLocked() {
  const { session, locked } = useAuth();
  const { settings, ready } = useSettings();
  return ready && settings.biometric && !!session && locked;
}

// Covers the app with a lock screen until the client uses Face ID or a fingerprint.
// Only shown when they turned it on in Settings.
export function AppLock() {
  const { signOut, setLocked } = useAuth();
  // The phone's unlock, as a code for the sentences; null until the phone says ("Face ID or fingerprint").
  const [kind, setKind] = useState<BiometricKind | null>(null);
  const leftAt = useRef<number | null>(null);
  const active = useAppLocked();

  useEffect(() => {
    biometricKind().then((k) => k && setKind(k));
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active' && leftAt.current && Date.now() - leftAt.current > RELOCK_AFTER_MS) setLocked(true);
      if (state === 'active') leftAt.current = null;
    });
    return () => sub.remove();
  }, [setLocked]);

  async function unlock() {
    if (await confirmIdentity(t('client.start.lock.reason'))) setLocked(false);
  }

  // Ask straight away when the lock screen appears.
  useEffect(() => {
    if (!active) return;
    confirmIdentity(t('client.start.lock.reason')).then((ok) => ok && setLocked(false));
  }, [active, setLocked]);

  if (!active) return null;
  const known = kind ? { kind: kind as KindArg } : null;
  const cover = (
    <View style={styles.cover}>
      <View style={styles.middle}>
        <VMark height={48} />
        <Text variant="largeTitle" accessibilityRole="header" style={{ marginTop: Spacing.four }}>
          {t('client.start.lock.title')}
        </Text>
        <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
          {known ? t('client.start.lock.use', known) : t('client.start.lock.useAny')}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          title={t('client.start.lock.unlock')}
          icon="lock-open-outline"
          onPress={unlock}
          accessibilityLabel={known ? t('client.start.lock.unlockSpoken', known) : t('client.start.lock.unlockSpokenAny')}
        />
        <Button title={t('client.start.lock.password')} variant="ghost" onPress={signOut} />
      </View>
    </View>
  );
  // The lock must cover everything, including sheets, video players and screens that
  // slide up, which sit above the rest of the app. On iPhone a full-window overlay goes
  // on top of them; on Android a Modal is a window of its own, shown above any open one
  // (and the Back button can't close it).
  if (Platform.OS === 'ios') return <FullWindowOverlay>{cover}</FullWindowOverlay>;
  if (Platform.OS === 'android') {
    return (
      <Modal visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        {cover}
      </Modal>
    );
  }
  return cover;
}

const styles = themed(() => ({
  cover: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.hero,
    paddingBottom: Spacing.five,
    backgroundColor: Colors.background,
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  actions: {
    width: '100%',
    maxWidth: Layout.maxWelcome,
    gap: Spacing.two,
  },
}));
