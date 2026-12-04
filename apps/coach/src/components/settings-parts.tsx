import { useCallback, useEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Chips } from '@/components/chips';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  Segmented,
  SkeletonRows,
  Text,
  TextField,
  Toggle,
} from '@/components/ui';
import { ACCENTS, Colors, Layout, Spacing, themed, type AccentName } from '@/constants/theme';
import { t } from '@/i18n';
import { coachAccess, PRICE_LABEL, STORE_BUILD, trialLeft } from '@/lib/access';
import { useAuth, type Profile } from '@/lib/auth';
import { biometricName, confirmIdentity } from '@/lib/biometrics';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { askPermission } from '@/lib/notify';
import { loadBlocked, unblockPerson, type Blocked } from '@/lib/posts';
import { closeReminderOffer, leadLabel, refreshReminders, REMINDER_OPTIONS } from '@/lib/reminders';
import { useSettings, type Settings as SettingsValues } from '@/lib/settings';
import { supabase } from '@/lib/supabase';

export const APPEARANCE: Record<SettingsValues['appearance'], string> = {
  dark: 'Navy',
  light: 'Light',
  system: 'Auto',
};

// Whole words, so the choice fits at large text sizes; the numbers themselves show the short units. Each is read when
// shown, so it is in the language on screen.
export const UNITS: Record<SettingsValues['units'], string> = {
  get kg() {
    return t('format.app.units.kg');
  },
  get lb() {
    return t('format.app.units.lb');
  },
};

export const LENGTHS: Record<SettingsValues['lengths'], string> = {
  get cm() {
    return t('format.app.lengths.cm');
  },
  get in() {
    return t('format.app.lengths.in');
  },
};

function options<T extends string>(record: Record<T, string>) {
  return (Object.keys(record) as T[]).map((value) => ({ value, label: record[value] }));
}

// The trainer's plan in one line, as the Subscription row shows it. A store build (lib/access.ts) names no price,
// plan or trial: its row is Early access.
export function planLabel(profile: Profile | null) {
  const access = coachAccess(profile);
  switch (access.kind) {
    case 'owner':
      return 'Owner, full access';
    case 'free':
      return 'Free access';
    case 'subscribed':
      return STORE_BUILD ? 'Voltrix Coach, active' : `Voltrix Coach, ${PRICE_LABEL} a month`;
    case 'trial':
      return `${STORE_BUILD ? 'Free' : 'Free trial'}, ${trialLeft(access.daysLeft).toLowerCase()}`;
    default:
      return STORE_BUILD ? 'Free days ended' : 'No active plan';
  }
}

// A settings page: one column of groups with room to breathe, pushed up by the keyboard. A footer
// (a sticky Save) sits under the scrolling part.
export function SettingsPage({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

// In place of a form copied from the trainer's profile until the server's profile has come. On a weak connection the
// app opens with the phone's copy, which can be older (changed on another phone), and saving that form would write
// the old values back. `what` names it: "Your prices couldn't be loaded."
export function ProfileWait({ what }: { what: string }) {
  const { recheckProfile } = useAuth();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    // Shares an ask already on its way. The form shows once the profile is the server's.
    recheckProfile().then((fresh) => {
      if (alive && !fresh) setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [recheckProfile, attempt]);
  if (failed)
    return (
      <View testID="profile-wait-failed">
        <Notice
          tone="danger"
          action={{
            label: 'Try again',
            onPress: () => {
              setFailed(false);
              setAttempt((n) => n + 1);
            },
            testID: 'profile-wait-retry',
          }}>
          {`${what} couldn’t be loaded.`}
        </Notice>
      </View>
    );
  return (
    <View testID="profile-wait">
      <SkeletonRows count={3} />
    </View>
  );
}

// A choice saves by itself; the toast says it did.
export function useSaved() {
  const { update } = useSettings();
  const toast = useToast();
  return useCallback(
    (patch: Partial<SettingsValues>) => {
      update(patch);
      toast('Saved');
    },
    [toast, update],
  );
}

export function ReminderPicker() {
  const { settings } = useSettings();
  const save = useSaved();
  const [blocked, setBlocked] = useState(false);

  async function choose(key: string | null) {
    const minutes = Number(key ?? 0);
    save({ reminder: minutes });
    if (minutes === 0) return setBlocked(false);
    // Picking a time here is asking for reminders, so the phone's question comes now, and Home's card is done.
    const granted = await askPermission();
    setBlocked(!granted);
    closeReminderOffer();
    if (granted) refreshReminders();
  }

  return (
    <Section title="Before each session">
      <Chips options={REMINDER_OPTIONS} value={String(settings.reminder)} onChange={choose} wrap />
      <Text variant="footnote" tone="secondary">
        {settings.reminder
          ? `A notification ${leadLabel(settings.reminder)} before every booked session.`
          : 'Session reminders are off.'}
        {Platform.OS === 'web' && settings.reminder ? ' On a computer, only while Voltrix Coach is open.' : ''}
      </Text>
      {blocked ? (
        <ErrorText>
          {Platform.OS === 'web'
            ? 'Notifications are blocked in this browser. Allow them for this site, then pick a time again.'
            : 'Notifications are off for Voltrix Coach. Turn them on in your phone settings, then pick a time again.'}
        </ErrorText>
      ) : null}
    </Section>
  );
}

export function UnitPickers() {
  const { settings } = useSettings();
  const save = useSaved();
  return (
    <>
      <Section title={t('format.app.page.weights')}>
        <Segmented
          testID="units-weights"
          options={options(UNITS)}
          value={settings.units}
          onChange={(units) => save({ units })}
        />
        <Text variant="footnote" tone="secondary">
          {t('format.app.page.weightsNote')}
        </Text>
      </Section>
      <Section title={t('format.app.page.lengths')}>
        <Segmented
          testID="units-lengths"
          options={options(LENGTHS)}
          value={settings.lengths}
          onChange={(lengths) => save({ lengths })}
        />
        <Text variant="footnote" tone="secondary">
          {t('format.app.page.lengthsNote')}
        </Text>
      </Section>
    </>
  );
}

export function AppearancePickers() {
  const { settings } = useSettings();
  const save = useSaved();
  return (
    <>
      <Section title="Theme">
        <Segmented
          options={options(APPEARANCE)}
          value={settings.appearance}
          onChange={(appearance) => save({ appearance })}
        />
        <Text variant="footnote" tone="secondary">
          Auto follows your phone.
        </Text>
      </Section>
      <Section title="Colour">
        <View style={styles.swatches}>
          {(Object.keys(ACCENTS) as AccentName[]).map((name) => {
            const selected = settings.accent === name;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={ACCENTS[name].label}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (selected) return;
                  haptic.select();
                  save({ accent: name });
                }}
                style={[styles.swatchRing, selected && { borderColor: Colors.text }]}>
                <View style={[styles.swatch, { backgroundColor: ACCENTS[name].color }]}>
                  {selected ? <Ionicons name="checkmark" size={20} color={ACCENTS[name].on} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="footnote" tone="secondary">
          {ACCENTS[settings.accent].label}, for the main button on each screen.
        </Text>
      </Section>
    </>
  );
}

export function BlockedList() {
  const [blocked, setBlocked] = useState<Blocked[] | null>(null);
  // The list couldn't be loaded: never "No one blocked".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    loadBlocked().then(
      (list) => {
        if (alive) setBlocked(list);
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [attempt]);

  async function unblock(person: Blocked) {
    setError(null);
    setBusy(person.blocked_id);
    try {
      await unblockPerson(person.blocked_id);
      setBlocked((current) => current?.filter((b) => b.blocked_id !== person.blocked_id) ?? null);
      toast(`${person.name || 'Voltrix member'} unblocked`);
    } catch (e) {
      setError(plainError(e, 'Could not unblock. Try again.'));
    }
    setBusy(null);
  }

  if (failed)
    return (
      <Notice
        tone="danger"
        action={{
          label: 'Try again',
          onPress: () => {
            setFailed(false);
            setAttempt((n) => n + 1);
          },
          testID: 'blocked-retry',
        }}>
        Your blocked list couldn’t be loaded.
      </Notice>
    );
  if (!blocked) return <SkeletonRows count={1} avatar />;
  return (
    <View style={{ gap: Spacing.two }}>
      {blocked.length ? (
        <Group>
          {blocked.map((person, i) => {
            const name = person.name || 'Voltrix member';
            return (
              <ListRow
                key={person.blocked_id}
                title={name}
                leading={<Avatar url={person.avatar_url} name={person.name} size={40} />}
                trailing={
                  <Button
                    title="Unblock"
                    variant="secondary"
                    size="small"
                    accessibilityLabel={`Unblock ${name}`}
                    loading={busy === person.blocked_id}
                    onPress={() => unblock(person)}
                  />
                }
                last={i === blocked.length - 1}
              />
            );
          })}
        </Group>
      ) : (
        <EmptyState
          compact
          icon="hand-left-outline"
          title="No one blocked"
          message="They can’t see your stories or reels."
        />
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// "Unlock with Face ID": a row with a switch, when the phone has one.
export function BiometricRow() {
  const { settings } = useSettings();
  const save = useSaved();
  const { setLocked } = useAuth();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    biometricName().then(setName);
  }, []);

  if (!name) return null;

  async function toggle(on: boolean) {
    setError(null);
    if (on && !(await confirmIdentity(`Turn on ${name} for Voltrix Coach`))) {
      return setError(`${name} didn’t work, so it is still off.`);
    }
    setLocked(false);
    save({ biometric: on });
  }

  return (
    <View style={{ gap: Spacing.two }}>
      <Group>
        <ListRow
          title={`Unlock with ${name}`}
          subtitle="Asked each time the app opens"
          leading={<IconTile icon="lock-closed-outline" />}
          trailing={
            <Toggle accessibilityLabel={`Unlock with ${name}`} value={settings.biometric} onValueChange={toggle} />
          }
          last
        />
      </Group>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

export function PasswordForm() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  async function save() {
    setError(null);
    if (password.length < 8) return setError('Use at least 8 characters.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(plainError(error));
    setPassword('');
    toast('Password changed');
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <TextField
        password
        label="New password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setError(null);
        }}
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={save}
        error={error ?? undefined}
      />
      <Button title="Change password" variant="secondary" onPress={save} loading={busy} disabled={!password} />
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.tight,
  },
  swatchRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
