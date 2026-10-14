// Settings, Notifications: whether this phone gets them, what comes through, the lock screen,
// quiet hours, and session reminders. The same file in Voltrix and Voltrix Coach (the words that
// differ come from push-app.ts). The choices live on the account, so they are shown and saved on
// the web too, where they apply to the person's phones.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { ReminderPicker, SettingsPage } from '@/components/settings-parts';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Card, Group, ListRow, Notice, Section, SkeletonRows, Text, Toggle, useDelayed } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { haptic } from '@/lib/haptics';
import { loadChoices, openPhoneSettings, saveChoices, turnOnPush, usePushStatus } from '@/lib/push';
import { APP_NAME, SWITCHES } from '@/lib/push-app';
import { HALF_HOURS, quietLine, type Choices, type PushStatus } from '@/lib/push-rules';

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
      toast('Saved');
    } catch {
      setLoaded((l) =>
        l.state === 'ready' ? { state: 'ready', choices: { ...l.choices, ...pick(before, patch) } } : l,
      );
      haptic.warning();
      toast('Couldn’t save. Try again.');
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
        <Notice tone="warning" action={{ label: 'Try again', onPress: retry, testID: 'push-retry' }}>
          Couldn’t load your notification choices.
        </Notice>
      ) : loaded.state === 'ready' ? (
        <>
          {/* Saved now, but nothing reaches a closed app on this version yet. */}
          {status === 'later' ? (
            <Text variant="footnote" tone="secondary" testID="push-later-note">
              These choices start working when notifications arrive in an update.
            </Text>
          ) : null}
          <ChoiceList choices={loaded.choices} change={change} pickTime={setPicking} />
        </>
      ) : null}

      <ReminderPicker />

      {Platform.OS === 'android' && (status === 'on' || status === 'blocked') ? (
        <Group>
          <ListRow
            title="Sound and vibration"
            subtitle="In your phone’s settings"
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
      toast('Notifications are on');
    }
  }

  if (status === 'ask')
    return (
      <Card>
        <View style={{ gap: Spacing.tight }}>
          <Text variant="headline">Notifications are off on this phone</Text>
          <Text variant="callout" tone="secondary">
            Turn them on to hear about messages, calls and bookings when {APP_NAME} is closed.
          </Text>
        </View>
        <Button
          title="Turn on notifications"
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
          <Text variant="headline">Notifications are off for {APP_NAME}</Text>
          <Text variant="callout" tone="secondary">
            They were turned off in your phone’s settings. Turn them on there to hear about messages, calls and
            bookings.
          </Text>
        </View>
        <Button
          title="Open phone settings"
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
          ? `This iPhone couldn’t set up notifications just now. ${APP_NAME} tries again each time you open it.`
          : `This phone can’t get notifications when ${APP_NAME} is closed. It needs Google Play services, which some phones don’t have. Everything still shows when you open the app.`}
      </Notice>
    );
  if (status === 'web')
    return (
      <Notice>
        Notifications come to the {APP_NAME} app on your phone. What you choose here applies to every phone you’re
        signed in on.
      </Notice>
    );
  if (status === 'expo-go') return <Notice>Notifications when the app is closed don’t work in Expo Go.</Notice>;
  return (
    <Notice>
      {Platform.OS === 'ios'
        ? 'On iPhone, notifications when the app is closed are coming later. Session reminders still work.'
        : `This version of ${APP_NAME} can’t get notifications when it’s closed yet. Session reminders still work.`}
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
      <Section title="Notify me about">
        <Group testID="push-switches">
          {SWITCHES.map((s, i) => (
            <ListRow
              key={s.key}
              title={s.title}
              subtitle={s.subtitle}
              subtitleLines={3}
              trailing={
                <Toggle
                  value={choices[s.key]}
                  onValueChange={(on) => change({ [s.key]: on })}
                  accessibilityLabel={s.title}
                  testID={`push-${s.key}`}
                />
              }
              last={i === SWITCHES.length - 1}
            />
          ))}
        </Group>
      </Section>

      <Section title="On the lock screen">
        <Group>
          <ListRow
            title="Show message text"
            subtitle={choices.message_text ? 'Shows what was written' : 'Shows “New message” instead'}
            trailing={
              <Toggle
                value={choices.message_text}
                onValueChange={(on) => change({ message_text: on })}
                accessibilityLabel="Show message text"
                testID="push-message-text"
              />
            }
            last
          />
        </Group>
        <Text variant="footnote" tone="secondary">
          Health forms, check-ins, notes and prices never show in a notification.
        </Text>
      </Section>

      <Section title="Quiet hours">
        <Group testID="push-quiet">
          <ListRow
            title="Quiet hours"
            subtitle={quietLine(choices)}
            trailing={
              <Toggle
                value={choices.quiet}
                onValueChange={(on) => change({ quiet: on })}
                accessibilityLabel="Quiet hours"
                testID="push-quiet-toggle"
              />
            }
            last={!choices.quiet}
          />
          {choices.quiet ? (
            <>
              <ListRow
                title="From"
                trailing={<Text tone="secondary">{choices.quiet_from}</Text>}
                onPress={() => pickTime('quiet_from')}
                accessibilityLabel={`Quiet hours from ${choices.quiet_from}`}
                testID="push-quiet-from"
              />
              <ListRow
                title="Until"
                trailing={<Text tone="secondary">{choices.quiet_to}</Text>}
                onPress={() => pickTime('quiet_to')}
                accessibilityLabel={`Quiet hours until ${choices.quiet_to}`}
                testID="push-quiet-to"
              />
              <ListRow
                title="Calls still ring"
                trailing={
                  <Toggle
                    value={choices.ring_in_quiet}
                    onValueChange={(on) => change({ ring_in_quiet: on })}
                    accessibilityLabel="Calls still ring"
                    testID="push-ring-in-quiet"
                  />
                }
                last
              />
            </>
          ) : null}
        </Group>
        <Text variant="footnote" tone="secondary">
          {choices.quiet
            ? 'Notifications still arrive, without a sound. Times are on this phone’s clock.'
            : 'Silence notifications overnight. They still arrive, without a sound.'}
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
    <Sheet visible={!!which} onClose={onClose} title={which === 'quiet_to' ? 'Quiet until' : 'Quiet from'}>
      <Group testID="push-time-sheet">
        {timesFor(which)
          .filter((t) => t !== other)
          .map((t, i, all) => (
            <ListRow
              key={t}
              compact
              title={t}
              trailing={t === value ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
              onPress={() => onPick(t)}
              chevron={false}
              accessibilityState={{ selected: t === value }}
              last={i === all.length - 1}
              testID={`push-time-${t.replace(':', '')}`}
            />
          ))}
      </Group>
    </Sheet>
  );
}
