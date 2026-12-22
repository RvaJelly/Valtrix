import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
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
import { useAuth } from '@/lib/auth';
import { biometricKind, confirmIdentity, type BiometricKind } from '@/lib/biometrics';
import { useChatEvents } from '@/lib/chat-live';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { askPermission } from '@/lib/notify';
import { pickProfilePhoto, removeProfilePhoto } from '@/lib/photo';
import { loadBlocked, unblockPerson, type Blocked } from '@/lib/posts';
import { closeReminderOffer, leadLabel, refreshReminders, REMINDER_OPTIONS } from '@/lib/reminders';
import { serial } from '@/lib/serial';
import { useSettings, type Settings as SettingsValues } from '@/lib/settings';
import { whoOf } from '@/lib/social';
import { supabase } from '@/lib/supabase';
import { loadTrainers, type Trainer } from '@/lib/trainers';

// Each is read when shown, so it is in the language on screen.
export const APPEARANCE: Record<SettingsValues['appearance'], string> = {
  get light() {
    return t('client.settings.theme.light');
  },
  get dark() {
    return t('client.settings.theme.dark');
  },
  get system() {
    return t('client.settings.theme.system');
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

// A settings page: one column of groups, room to breathe, the keyboard pushing it up.
export function SettingsPage({ children }: PropsWithChildren) {
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Stands in for a page that needs the profile while it isn't loaded (no signal when the app opened):
// "Loading" while it is asked for, then a notice with Try again. `message` is the whole sentence: "Your profile
// couldn't be loaded."
export function ProfileWait({ message }: { message: string }) {
  const { profileStatus, refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    await refreshProfile();
    setBusy(false);
  }
  if (profileStatus === 'loading')
    return (
      <View testID="profile-wait">
        <SkeletonRows count={2} />
      </View>
    );
  return (
    <View testID="profile-wait-failed">
      <Notice
        tone="danger"
        action={{ label: t('client.settings.wait.tryAgain'), onPress: retry, loading: busy, testID: 'profile-wait-retry' }}>
        {message}
      </Notice>
    </View>
  );
}

// A change saves by itself; the toast says it did.
export function useSaved() {
  const { update } = useSettings();
  const toast = useToast();
  return useCallback(
    (patch: Partial<SettingsValues>) => {
      update(patch);
      toast(t('client.settings.saved'));
    },
    [toast, update],
  );
}

// The trainers the person accepted. Trainers who archived the person are listed too: they see the
// food diary and chat again if they make the person active, so the person can leave them.
export function useMyTrainers() {
  const [trainers, setTrainers] = useState<Trainer[] | null>(null);
  const [failed, setFailed] = useState(false);

  // One load at a time, so a slow older answer can't bring back a trainer the person left.
  const load = useMemo(
    () =>
      serial((current) =>
        loadTrainers(true).then(
          (list) => {
            if (!current()) return;
            setTrainers(list);
            setFailed(false);
          },
          () => {
            // A failure leaves the list to an older load that may still answer.
            if (current(false)) setFailed(true);
          },
        ),
      ),
    [],
  );

  // Loaded each time the page shows, so a trainer left on their own page is gone on coming back.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Joined or left on another phone. News sent while the connection was down is missed, so
  // load again when it is back.
  useChatEvents((event) => {
    if (event.type === 'link' || event.type === 'reconnected') load();
  });

  // A trainer who added the person twice is still one trainer, shown as active if either is.
  const list = trainers
    ? [...trainers]
        .sort((a, b) => Number(a.client_status === 'archived') - Number(b.client_status === 'archived'))
        .filter((t, i, all) => all.findIndex((x) => x.trainer_id === t.trainer_id) === i)
    : null;
  return { trainers: list, failed, reload: load };
}

export function ProfilePhoto({
  userId,
  name,
  url,
  onSaved,
}: {
  userId?: string;
  name: string | null;
  url: string | null;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<'change' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  async function change() {
    if (!userId) return;
    setError(null);
    setBusy('change');
    try {
      const next = await pickProfilePhoto(userId);
      if (next) {
        const { error } = await supabase.from('profiles').update({ avatar_url: next }).eq('id', userId);
        if (error) throw error;
        await removeProfilePhoto(url);
        await onSaved();
        toast(t('client.settings.profile.photo.saved'));
      }
    } catch (e) {
      setError(plainError(e, t('client.settings.profile.photo.failed')));
    }
    setBusy(null);
  }

  async function remove() {
    if (!userId) return;
    setError(null);
    setBusy('remove');
    const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId);
    if (error) {
      setBusy(null);
      return setError(plainError(error));
    }
    await removeProfilePhoto(url);
    await onSaved();
    setBusy(null);
    toast(t('client.settings.profile.photo.removed'));
  }

  return (
    <View style={styles.photo}>
      <Avatar url={url} name={name} size={96} />
      <View style={styles.photoButtons}>
        <Button
          title={url ? t('client.settings.profile.photo.change') : t('client.settings.profile.photo.add')}
          variant="secondary"
          size="medium"
          onPress={change}
          loading={busy === 'change'}
          testID="profile-photo-change"
        />
        {url ? (
          <Button
            title={t('client.settings.profile.photo.remove')}
            variant="ghost"
            size="medium"
            onPress={remove}
            loading={busy === 'remove'}
            testID="profile-photo-remove"
          />
        ) : null}
      </View>
      <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
        {t('client.settings.profile.photo.note')}
      </Text>
      <ErrorText testID="profile-photo-error">{error}</ErrorText>
    </View>
  );
}

export function ProfileForm({
  initialName,
  userId,
  onSaved,
}: {
  initialName: string;
  userId?: string;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const changed = name.trim() !== initialName;

  async function save() {
    if (!userId || !changed) return;
    setError(null);
    if (!name.trim()) return setError(t('client.settings.profile.name.missing'));
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', userId);
    setBusy(false);
    if (error) return setError(plainError(error));
    toast(t('client.settings.profile.saved'));
    await onSaved();
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <TextField
        label={t('client.settings.profile.name.label')}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        returnKeyType="done"
        onSubmitEditing={save}
        error={error ?? undefined}
        testID="profile-name"
      />
      <Button
        title={t('client.settings.profile.name.save')}
        variant="secondary"
        onPress={save}
        loading={busy}
        disabled={!changed}
        testID="profile-save"
      />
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
    if (password.length < MIN_PASSWORD) return setError(t('client.settings.password.short', { min: MIN_PASSWORD }));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(plainError(error));
    setPassword('');
    toast(t('client.settings.password.changed'));
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <TextField
        password
        label={t('client.settings.password.label')}
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        onSubmitEditing={save}
        error={error}
        testID="password-new"
      />
      <Button
        title={t('client.settings.password.change')}
        variant="secondary"
        onPress={save}
        loading={busy}
        disabled={!password}
        testID="password-change"
      />
    </View>
  );
}

// The phone's kind of face or fingerprint unlock, for the sentences that name it. The code list names the four kinds a
// phone can say; any other unlock is the messages' `other` branch.
type KindArg = Args['client.settings.biometric.title']['kind'];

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
    if (on && !(await confirmIdentity(t('client.settings.biometric.reason', { kind })))) {
      return setError(t('client.settings.biometric.failed', { kind }));
    }
    setLocked(false);
    save({ biometric: on });
  }

  return (
    <Group>
      <ListRow
        title={t('client.settings.biometric.title', { kind })}
        subtitle={error ?? t('client.settings.biometric.subtitle')}
        leading={<IconTile icon="lock-closed-outline" />}
        trailing={
          <Toggle
            accessibilityLabel={t('client.settings.biometric.title', { kind })}
            value={settings.biometric}
            onValueChange={toggle}
          />
        }
        last
      />
    </Group>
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
    <Section title={t('client.settings.reminder.title')}>
      <Chips options={REMINDER_OPTIONS} value={String(settings.reminder)} onChange={choose} wrap />
      <Text variant="footnote" tone="secondary">
        {!settings.reminder
          ? t('client.settings.reminder.off')
          : Platform.OS === 'web'
            ? t('client.settings.reminder.onWeb', { lead: leadLabel(settings.reminder) })
            : t('client.settings.reminder.on', { lead: leadLabel(settings.reminder) })}
      </Text>
      {blocked ? (
        <ErrorText testID="reminder-blocked">
          {Platform.OS === 'web' ? t('client.settings.reminder.blockedWeb') : t('client.settings.reminder.blocked')}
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
      </Section>
      <Section title={t('format.app.page.lengths')}>
        <Segmented
          testID="units-lengths"
          options={options(LENGTHS)}
          value={settings.lengths}
          onChange={(lengths) => save({ lengths })}
        />
      </Section>
    </>
  );
}

export function AppearancePickers() {
  const { settings } = useSettings();
  const save = useSaved();
  return (
    <>
      <Section title={t('client.settings.theme.title')}>
        <Segmented
          options={options(APPEARANCE)}
          value={settings.appearance}
          onChange={(appearance) => save({ appearance })}
        />
        <Text variant="footnote" tone="secondary">
          {t('client.settings.theme.note')}
        </Text>
      </Section>
      <Section title={t('client.settings.accent.title')}>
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
                style={[styles.swatchRing, selected && { borderColor: Colors.text }]}
                testID={`accent-${name}`}>
                <View style={[styles.swatch, { backgroundColor: ACCENTS[name].color }]}>
                  {selected ? <Ionicons name="checkmark" size={20} color={ACCENTS[name].on} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="footnote" tone="secondary">
          {t('client.settings.accent.note', { accent: settings.accent })}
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
      toast(t('client.settings.blocked.unblocked', { who: whoOf(person.name), name: person.name ?? '' }));
    } catch (e) {
      setError(plainError(e, t('client.settings.blocked.unblockFailed')));
    }
    setBusy(null);
  }

  if (failed)
    return (
      <Notice
        tone="danger"
        action={{
          label: t('client.settings.blocked.tryAgain'),
          onPress: () => {
            setFailed(false);
            setAttempt((n) => n + 1);
          },
          testID: 'blocked-retry',
        }}>
        {t('client.settings.blocked.loadFailed')}
      </Notice>
    );
  if (!blocked) return <SkeletonRows count={2} avatar />;
  return (
    <View style={{ gap: Spacing.two }}>
      {blocked.length ? (
        <Group>
          {blocked.map((person, i) => {
            const who = whoOf(person.name);
            return (
              <ListRow
                key={person.blocked_id}
                titleLines={0}
                title={who === 'named' && person.name ? person.name : t('client.settings.blocked.member')}
                leading={<Avatar url={person.avatar_url} name={person.name} size={40} />}
                trailing={
                  <Button
                    title={t('client.settings.blocked.unblock')}
                    variant="secondary"
                    size="small"
                    accessibilityLabel={t('client.settings.blocked.unblockSpoken', { who, name: person.name ?? '' })}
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
          title={t('client.settings.blocked.empty.title')}
          message={t('client.settings.blocked.empty.message')}
        />
      )}
      <ErrorText>{error}</ErrorText>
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
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  photo: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  photoButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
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
