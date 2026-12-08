// Settings, Notifications: whether this phone gets them, what comes through, the lock screen,
// quiet hours, and session reminders. The same file in Voltrix and Voltrix Coach (the keys that
// differ come from push-app.ts, the app's name from APP). The choices live on the account, so they are shown and saved
// on the web too, where they apply to the person's phones. Quiet hours show in the person's hour cycle; the stored
// values stay "HH:MM".
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { ReminderPicker, SettingsPage } from '@/components/settings-parts';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Card, Group, ListRow, Notice, Section, SkeletonRows, Text, Toggle, useDelayed } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { loadChoices, openPhoneSettings, saveChoices, turnOnPush, usePushStatus } from '@/lib/push';
import { APP, SWITCHES } from '@/lib/push-app';
import { HALF_HOURS, quietLine, quietTime, type Choices, type PushStatus } from '@/lib/push-rules';

type Loaded = { state: 'loading' } | { state: 'error' } | { state: 'missing' } | { state: 'ready'; choices: Choices };

export function NotificationSettings() {
  const status = usePushStatus();
  const toast = useToast();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [picking, setPicking] = useState<'quiet_from' | 'quiet_to' | null>(null);
  const slow = useDelayed();

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let stale = false;
    loadChoices().then(
      (choices) => !stale && setLoaded(choices ? { state: 'ready', choices } : { state: 'missing' }),
      () => !stale && setLoaded({ state: 'error' }),
    );
    return () => {
      stale = true;
    };
  }, [attempt]);
  function retry() {
    setLoaded({ state: 'loading' });
    setAttempt((n) => n + 1);
  }

  // Changes show at once and save in the background; if saving fails they go back.
  async function change(patch: Partial<Choices>) {
    if (loaded.state !== 'ready') return;
    const before = loaded.choices;
    setLoaded({ state: 'ready', choices: { ...before, ...patch } });
    try {
      const saved = await saveChoices(patch);
      setLoaded((l) =>
        l.state === 'ready' ? { state: 'ready', choices: { ...l.choices, ...pick(saved, patch) } } : l,
      );
      toast(t('shared.notify.settings.saved'));
    } catch {
      setLoaded((l) =>
        l.state === 'ready' ? { state: 'ready', choices: { ...l.choices, ...pick(before, patch) } } : l,
      );
      haptic.warning();
      toast(t('shared.notify.settings.saveFailed'));
    }
  }

  return (
    <SettingsPage>
      <PhoneStatus status={status} />

      {loaded.state === 'loading' ? (
        slow ? (
          <Group testID="push-loading">
            <SkeletonRows count={4} />
          </Group>
        ) : null
      ) : loaded.state === 'error' ? (
        <Notice tone="warning" action={{ label: t('shared.notify.tryAgain'), onPress: retry, testID: 'push-retry' }}>
          {t('shared.notify.settings.loadFailed')}
        </Notice>
      ) : loaded.state === 'ready' ? (
        <>
          {/* Saved now, but nothing reaches a closed app on this version yet. */}
          {status === 'later' ? (
            <Text variant="footnote" tone="secondary" testID="push-later-note">
              {t('shared.notify.settings.later')}
            </Text>
          ) : null}
          <ChoiceList choices={loaded.choices} change={change} pickTime={setPicking} />
        </>
      ) : null}

      <ReminderPicker />

      {Platform.OS === 'android' && (status === 'on' || status === 'blocked') ? (
        <Group>
          <ListRow
            title={t('shared.notify.settings.sound.title')}
            subtitle={t('shared.notify.settings.sound.where')}
            onPress={openPhoneSettings}
            last
            testID="push-phone-settings"
          />
        </Group>
      ) : null}

      {loaded.state === 'ready' ? (
        <TimeSheet
          which={picking}
          value={picking ? loaded.choices[picking] : null}
          other={picking === 'quiet_from' ? loaded.choices.quiet_to : loaded.choices.quiet_from}
          onPick={(time) => {
            if (!picking) return;
            haptic.select();
            change({ [picking]: time });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </SettingsPage>
  );
}

function pick(from: Choices, keys: Partial<Choices>): Partial<Choices> {
  const out: Partial<Choices> = {};
  for (const k of Object.keys(keys) as (keyof Choices)[]) (out as Record<string, unknown>)[k] = from[k];
  return out;
}

// The top of the page: only when something needs the person, never a green "all good" banner.
function PhoneStatus({ status }: { status: PushStatus | null }) {
  if (status === null || status === 'on') return null;
  return (
    <View testID={`push-status-${status}`}>
      <StatusBody status={status} />
    </View>
  );
}

function StatusBody({ status }: { status: Exclude<PushStatus, 'on'> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function turnOn() {
    haptic.tap();
    setBusy(true);
    const now = await turnOnPush();
    setBusy(false);
    if (now === 'on') {
      haptic.success();
      toast(t('shared.notify.on'));
    }
  }

  if (status === 'ask')
    return (
      <Card>
        <View style={{ gap: Spacing.tight }}>
          <Text variant="headline">{t('shared.notify.status.ask.title')}</Text>
          <Text variant="callout" tone="secondary">
            {t('shared.notify.status.ask.body', { app: APP })}
          </Text>
        </View>
        <Button
          title={t('shared.notify.turnOn')}
          onPress={turnOn}
          loading={busy}
          style={{ marginTop: Spacing.gutter }}
          testID="push-turn-on"
        />
      </Card>
    );
  // Calm, not red: the person chose this, and only they can change it, in the phone's settings.
  if (status === 'blocked')
    return (
      <Card>
        <View style={{ gap: Spacing.tight }}>
          <Text variant="headline">{t('shared.notify.status.blocked.title', { app: APP })}</Text>
          <Text variant="callout" tone="secondary">
            {t('shared.notify.status.blocked.body')}
          </Text>
        </View>
        <Button
          title={t('shared.notify.status.blocked.open')}
          variant="secondary"
          onPress={openPhoneSettings}
          style={{ marginTop: Spacing.gutter }}
          testID="push-open-settings"
        />
      </Card>
    );
  if (status === 'unavailable')
    return (
      <Notice>
        {Platform.OS === 'ios'
          ? t('shared.notify.status.unavailable.ios', { app: APP })
          : t('shared.notify.status.unavailable.android', { app: APP })}
      </Notice>
    );
  if (status === 'web')
    return (
      <Notice>{t('shared.notify.status.web', { app: APP })}</Notice>
    );
  if (status === 'expo-go') return <Notice>{t('shared.notify.status.expoGo')}</Notice>;
  return (
    <Notice>
      {Platform.OS === 'ios'
        ? t('shared.notify.status.later.ios')
        : t('shared.notify.status.later.android', { app: APP })}
    </Notice>
  );
}

function ChoiceList({
  choices,
  change,
  pickTime,
}: {
  choices: Choices;
  change: (patch: Partial<Choices>) => void;
  pickTime: (which: 'quiet_from' | 'quiet_to') => void;
}) {
  return (
    <>
      <Section title={t('shared.notify.section.notifyAbout')}>
        <Group testID="push-switches">
          {SWITCHES.map((s, i) => (
            <ListRow
              key={s.key}
              title={t(s.title)}
              titleLines={0}
              subtitle={t(s.subtitle)}
              subtitleLines={6}
              trailing={
                <Toggle
                  value={choices[s.key]}
                  onValueChange={(on) => change({ [s.key]: on })}
                  accessibilityLabel={t(s.title)}
                  testID={`push-${s.key}`}
                />
              }
              last={i === SWITCHES.length - 1}
            />
          ))}
        </Group>
      </Section>

      <Section title={t('shared.notify.section.lockScreen')}>
        <Group>
          <ListRow
            title={t('shared.notify.messageText.title')}
            titleLines={0}
            subtitle={t(choices.message_text ? 'shared.notify.messageText.on' : 'shared.notify.messageText.off')}
            subtitleLines={3}
            trailing={
              <Toggle
                value={choices.message_text}
                onValueChange={(on) => change({ message_text: on })}
                accessibilityLabel={t('shared.notify.messageText.title')}
                testID="push-message-text"
              />
            }
            last
          />
        </Group>
        <Text variant="footnote" tone="secondary">
          {t('shared.notify.privacy')}
        </Text>
      </Section>

      <Section title={t('shared.notify.quiet.title')}>
        <Group testID="push-quiet">
          <ListRow
            title={t('shared.notify.quiet.title')}
            titleLines={0}
            subtitle={quietLine(choices)}
            subtitleLines={3}
            trailing={
              <Toggle
                value={choices.quiet}
                onValueChange={(on) => change({ quiet: on })}
                accessibilityLabel={t('shared.notify.quiet.title')}
                testID="push-quiet-toggle"
              />
            }
            last={!choices.quiet}
          />
          {choices.quiet ? (
            <>
              <ListRow
                title={t('shared.notify.quiet.from')}
                titleLines={0}
                trailing={<Text tone="secondary">{quietTime(choices.quiet_from)}</Text>}
                onPress={() => pickTime('quiet_from')}
                accessibilityLabel={t('shared.notify.quiet.fromSpoken', { time: quietTime(choices.quiet_from) })}
                testID="push-quiet-from"
              />
              <ListRow
                title={t('shared.notify.quiet.until')}
                titleLines={0}
                trailing={<Text tone="secondary">{quietTime(choices.quiet_to)}</Text>}
                onPress={() => pickTime('quiet_to')}
                accessibilityLabel={t('shared.notify.quiet.untilSpoken', { time: quietTime(choices.quiet_to) })}
                testID="push-quiet-to"
              />
              <ListRow
                title={t('shared.notify.quiet.ring')}
                titleLines={0}
                trailing={
                  <Toggle
                    value={choices.ring_in_quiet}
                    onValueChange={(on) => change({ ring_in_quiet: on })}
                    accessibilityLabel={t('shared.notify.quiet.ring')}
                    testID="push-ring-in-quiet"
                  />
                }
                last
              />
            </>
          ) : null}
        </Group>
        <Text variant="footnote" tone="secondary">
          {t(choices.quiet ? 'shared.notify.quiet.noteOn' : 'shared.notify.quiet.noteOff')}
        </Text>
      </Section>
    </>
  );
}

// The usual choices first: evenings for the start, early mornings for the end.
function timesFor(which: 'quiet_from' | 'quiet_to' | null) {
  const start = HALF_HOURS.indexOf(which === 'quiet_to' ? '04:00' : '18:00');
  return [...HALF_HOURS.slice(start), ...HALF_HOURS.slice(0, start)];
}

function TimeSheet({
  which,
  value,
  other,
  onPick,
  onClose,
}: {
  which: 'quiet_from' | 'quiet_to' | null;
  value: string | null;
  other: string;
  onPick: (time: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={!!which}
      onClose={onClose}
      title={t(which === 'quiet_to' ? 'shared.notify.quiet.sheetUntil' : 'shared.notify.quiet.sheetFrom')}
    >
      <Group testID="push-time-sheet">
        {timesFor(which)
          .filter((time) => time !== other)
          .map((time, i, all) => (
            <ListRow
              key={time}
              compact
              title={quietTime(time)}
              trailing={time === value ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
              onPress={() => onPick(time)}
              chevron={false}
              accessibilityState={{ selected: time === value }}
              last={i === all.length - 1}
              testID={`push-time-${time.replace(':', '')}`}
            />
          ))}
      </Group>
    </Sheet>
  );
}
