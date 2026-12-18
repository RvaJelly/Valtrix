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
import { t, type Args } from '@/i18n';
import { coachAccess, PRICE_LABEL, STORE_BUILD } from '@/lib/access';
import { useAuth, type Profile } from '@/lib/auth';
import { biometricKind, confirmIdentity, type BiometricKind } from '@/lib/biometrics';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { askPermission } from '@/lib/notify';
import { loadBlocked, unblockPerson, type Blocked } from '@/lib/posts';
import { closeReminderOffer, leadLabel, refreshReminders, REMINDER_OPTIONS } from '@/lib/reminders';
import { useSettings, type Settings as SettingsValues } from '@/lib/settings';
import { whoOf } from '@/lib/social';
import { supabase } from '@/lib/supabase';

// Each is read when shown, so it is in the language on screen.
export const APPEARANCE: Record<SettingsValues['appearance'], string> = {
  get dark() {
    return t('coach.settings.theme.dark');
  },
  get light() {
    return t('coach.settings.theme.light');
  },
  get system() {
    return t('coach.settings.theme.system');
  },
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
  const build = STORE_BUILD ? 'store' : 'tester';
  switch (access.kind) {
    case 'owner':
      return t('coach.settings.plan.owner');
    case 'free':
      return t('coach.settings.plan.free');
    case 'subscribed':
      return t('coach.settings.plan.subscribed', { build, price: PRICE_LABEL });
    case 'trial':
      // One sentence with its own plural: the days left are never a phrase put inside it.
      return t('coach.settings.plan.trial', { build, days: Math.max(0, access.daysLeft) });
    default:
      return t('coach.settings.plan.none', { build });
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
// the old values back. `message` is the whole sentence when it fails ("Your profile couldn't be loaded."); an older
// caller names the thing with `what` instead.
export function ProfileWait({ what, message }: { what?: string; message?: string }) {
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
            label: t('coach.settings.wait.tryAgain'),
            onPress: () => {
              setFailed(false);
              setAttempt((n) => n + 1);
            },
            testID: 'profile-wait-retry',
          }}>
          {message ?? t('coach.settings.wait.failed', { what: what ?? '' })}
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
      toast(t('coach.settings.saved'));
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
    <Section title={t('coach.settings.reminder.title')}>
      <Chips options={REMINDER_OPTIONS} value={String(settings.reminder)} onChange={choose} wrap />
      <Text variant="footnote" tone="secondary">
        {!settings.reminder
          ? t('coach.settings.reminder.off')
          : Platform.OS === 'web'
            ? t('coach.settings.reminder.onWeb', { lead: leadLabel(settings.reminder) })
            : t('coach.settings.reminder.on', { lead: leadLabel(settings.reminder) })}
      </Text>
      {blocked ? (
        <ErrorText>
          {Platform.OS === 'web' ? t('coach.settings.reminder.blockedWeb') : t('coach.settings.reminder.blocked')}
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
      <Section title={t('coach.settings.theme.title')}>
        <Segmented
          options={options(APPEARANCE)}
          value={settings.appearance}
          onChange={(appearance) => save({ appearance })}
        />
        <Text variant="footnote" tone="secondary">
          {t('coach.settings.theme.note')}
        </Text>
      </Section>
      <Section title={t('coach.settings.accent.title')}>
        <View style={styles.swatches}>
          {(Object.keys(ACCENTS) as AccentName[]).map((name) => {
            const selected = settings.accent === name;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={t(ACCENTS[name].label)}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (selected) return;
                  haptic.select();
                  save({ accent: name });
                }}
                testID={`accent-${name}`}
                style={[styles.swatchRing, selected && { borderColor: Colors.text }]}>
                <View style={[styles.swatch, { backgroundColor: ACCENTS[name].color }]}>
                  {selected ? <Ionicons name="checkmark" size={20} color={ACCENTS[name].on} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="footnote" tone="secondary">
          {t('coach.settings.accent.note', { accent: settings.accent })}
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
      toast(t('coach.settings.blocked.unblocked', { who: whoOf(person.name), name: person.name ?? '' }));
    } catch (e) {
      setError(plainError(e, t('coach.settings.blocked.unblockFailed')));
    }
    setBusy(null);
  }

  if (failed)
    return (
      <Notice
        tone="danger"
        action={{
          label: t('coach.settings.blocked.tryAgain'),
          onPress: () => {
            setFailed(false);
            setAttempt((n) => n + 1);
          },
          testID: 'blocked-retry',
        }}>
        {t('coach.settings.blocked.loadFailed')}
      </Notice>
    );
  if (!blocked) return <SkeletonRows count={1} avatar />;
  return (
    <View style={{ gap: Spacing.two }}>
      {blocked.length ? (
        <Group>
          {blocked.map((person, i) => {
            const who = whoOf(person.name);
            return (
              <ListRow
                key={person.blocked_id}
                title={who === 'named' && person.name ? person.name : t('coach.settings.blocked.member')}
                titleLines={0}
                leading={<Avatar url={person.avatar_url} name={person.name} size={40} />}
                trailing={
                  <Button
                    title={t('coach.settings.blocked.unblock')}
                    variant="secondary"
                    size="small"
                    accessibilityLabel={t('coach.settings.blocked.unblockSpoken', { who, name: person.name ?? '' })}
                    testID={`unblock-${person.blocked_id}`}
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
          title={t('coach.settings.blocked.empty.title')}
          message={t('coach.settings.blocked.empty.message')}
        />
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// The messages' `other` branch is the phone's other kinds of unlock, which have no code of their own.
type KindArg = Args['coach.settings.biometric.title']['kind'];

// "Unlock with Face ID": a row with a switch, when the phone has one.
export function BiometricRow() {
  const { settings } = useSettings();
  const save = useSaved();
  const { setLocked } = useAuth();
  const [found, setFound] = useState<BiometricKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    biometricKind().then(setFound);
  }, []);

  if (!found) return null;
  const kind = found as KindArg;

  async function toggle(on: boolean) {
    setError(null);
    if (on && !(await confirmIdentity(t('coach.settings.biometric.reason', { kind })))) {
      return setError(t('coach.settings.biometric.failed', { kind }));
    }
    setLocked(false);
    save({ biometric: on });
  }

  return (
    <View style={{ gap: Spacing.two }}>
      <Group>
        <ListRow
          title={t('coach.settings.biometric.title', { kind })}
          subtitle={t('coach.settings.biometric.subtitle')}
          leading={<IconTile icon="lock-closed-outline" />}
          trailing={
            <Toggle
              accessibilityLabel={t('coach.settings.biometric.title', { kind })}
              value={settings.biometric}
              onValueChange={toggle}
            />
          }
          last
        />
      </Group>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// The shortest password the app takes.
const MIN_PASSWORD = 8;

export function PasswordForm() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  async function save() {
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(t('coach.settings.password.short', { min: MIN_PASSWORD }));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(plainError(error));
    setPassword('');
    toast(t('coach.settings.password.changed'));
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <TextField
        password
        label={t('coach.settings.password.label')}
        testID="password-new"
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
      <Button
        title={t('coach.settings.password.change')}
        variant="secondary"
        onPress={save}
        loading={busy}
        disabled={!password}
        testID="password-change"
      />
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
