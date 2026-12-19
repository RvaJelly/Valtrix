import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { HealthConsentSheet } from '@/components/health-consent-sheet';
import { SettingsPage } from '@/components/settings-parts';
import { Sheet } from '@/components/sheet';
import { Button, Group, IconTile, ListRow, Notice, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { getHealthConnect, healthPossible, openHealthConnect } from '@/lib/health/health-connect';
import { isConnected, useHealthPrefs } from '@/lib/health/prefs';
import { ageOf, type SyncProblem } from '@/lib/health/state';
import { connectSteps, disconnectSteps, syncSteps, useHealthStatus } from '@/lib/health/sync';

const PROBLEMS: Record<SyncProblem, Key> = {
  read: 'client.health.page.problem.read',
  permission: 'client.health.page.problem.permission',
  missing: 'client.health.page.problem.missing',
  save: 'client.health.page.problem.save',
};

// Settings › Health (PLAN H1, decision 7): whether Voltrix counts the person's steps from Health Connect, when it last
// read them, Sync now, Health Connect's own settings, Stop counting automatically (after a question), what the
// trainers see and the Privacy Policy. On an Android phone without Health Connect it says what is needed and offers
// to get it. Decision 8: Health Connect's "why this app reads your data" link (and Android 14's permission-usage link)
// opens this page, because plugins/health-rationale.js turns those intents into voltrix:///settings/health in
// MainActivity, and this page links to the Privacy Policy.
export default function HealthSettings() {
  const [check, setCheck] = useState(0);
  const status = useHealthStatus(check);
  const prefs = useHealthPrefs();
  const connected = isConnected(prefs);
  const [consent, setConsent] = useState(false);
  const [stopping, setStopping] = useState(false);
  // A no on Health Connect's own screen: where to allow it later.
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState<'sync' | 'connect' | 'stop' | null>(null);

  // Coming back from Health Connect or Play: look again.
  useFocusEffect(
    useCallback(() => {
      setCheck((n) => n + 1);
    }, []),
  );

  async function syncNow() {
    setBusy('sync');
    await syncSteps('retry');
    setBusy(null);
  }

  async function agree() {
    setBusy('connect');
    const allowed = await connectSteps().catch(() => false);
    setBusy(null);
    setConsent(false);
    setRefused(!allowed);
  }

  async function stop() {
    setBusy('stop');
    await disconnectSteps();
    setBusy(null);
    setStopping(false);
  }

  const missing = !healthPossible() || status === 'update' || status === 'unavailable';
  // Counting, but Health Connect is gone from the phone, needs an update or can no longer run here: Sync now could not
  // succeed. The page stays, so the person can still stop.
  const gone = connected && (status === 'update' || status === 'unavailable');
  const problem = gone ? 'missing' : (prefs?.lastError ?? null);
  const last = prefs?.lastSyncAt ?? null;

  return (
    <SettingsPage>
      <Stack.Screen options={{ title: t('client.health.page.title') }} />
      {status === null || prefs === null ? null : missing && !connected ? (
        <View style={{ gap: Spacing.three }}>
          <Text variant="body" tone="secondary">
            {t('client.health.page.missing')}
          </Text>
          {healthPossible() ? (
            <Button title={t('client.health.card.getHealthConnect')} onPress={getHealthConnect} testID="health-get" />
          ) : null}
        </View>
      ) : connected ? (
        <>
          <Group>
            <ListRow
              title={t('client.health.page.statusOn')}
              titleLines={0}
              leading={<IconTile icon="footsteps-outline" />}
              chevron={false}
            />
            <ListRow
              title={t('client.health.page.source')}
              titleLines={0}
              subtitle={t('client.health.page.healthConnect')}
              leading={<IconTile icon="heart-outline" />}
              chevron={false}
            />
            <ListRow
              title={t('client.health.page.lastSync')}
              titleLines={0}
              subtitle={
                last
                  ? t('client.health.page.lastSyncWhen', { age: ageOf(last), when: last })
                  : t('client.health.page.neverSynced')
              }
              leading={<IconTile icon="sync-outline" />}
              chevron={false}
              last
            />
          </Group>
          {problem ? <Notice tone="warning">{t(PROBLEMS[problem])}</Notice> : null}
          {gone ? (
            // The installer can help only when Health Connect needs an update; when it cannot run here, nothing.
            status === 'update' ? (
              <Button title={t('client.health.card.getHealthConnect')} onPress={getHealthConnect} testID="health-get" />
            ) : null
          ) : (
            <Button
              title={t('client.health.page.syncNow')}
              variant="secondary"
              icon="sync-outline"
              onPress={syncNow}
              loading={busy === 'sync'}
              testID="health-sync-now"
            />
          )}
          <Group>
            <ListRow
              title={t('client.health.page.open')}
              titleLines={0}
              leading={<IconTile icon="open-outline" />}
              onPress={openHealthConnect}
              testID="health-open"
            />
            <ListRow
              title={t('client.health.page.stop')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="stop-circle-outline" />}
              onPress={() => setStopping(true)}
              chevron={false}
              testID="health-stop"
              last
            />
          </Group>
        </>
      ) : (
        <>
          <Group>
            <ListRow
              title={t('client.health.page.statusOff')}
              titleLines={0}
              subtitle={t('client.health.page.statusOffNote')}
              subtitleLines={0}
              leading={<IconTile icon="footsteps-outline" />}
              chevron={false}
              last
            />
          </Group>
          <Button
            title={t('client.health.card.connect')}
            onPress={() => {
              setRefused(false);
              setConsent(true);
            }}
            loading={busy === 'connect'}
            testID="health-connect"
          />
          {refused ? (
            <Text variant="footnote" tone="secondary">
              {t('client.health.card.refused')}
            </Text>
          ) : null}
        </>
      )}
      <Text variant="footnote" tone="secondary">
        {t('client.health.page.trainers')}
      </Text>
      <Group>
        <ListRow
          title={t('client.health.page.privacy')}
          titleLines={0}
          leading={<IconTile icon="shield-checkmark-outline" />}
          onPress={() => router.push('/settings/privacy-policy')}
          testID="health-privacy"
          last
        />
      </Group>

      <HealthConsentSheet visible={consent} busy={busy === 'connect'} onAgree={agree} onClose={() => setConsent(false)} />
      <Sheet visible={stopping} onClose={() => setStopping(false)} title={t('client.health.stop.title')}>
        <Text variant="body">{t('client.health.stop.message')}</Text>
        <Button
          title={t('client.health.stop.confirm')}
          variant="destructive"
          onPress={stop}
          loading={busy === 'stop'}
          testID="health-stop-confirm"
        />
        <Button
          title={t('client.health.stop.cancel')}
          variant="ghost"
          onPress={() => setStopping(false)}
          disabled={busy === 'stop'}
        />
      </Sheet>
    </SettingsPage>
  );
}
