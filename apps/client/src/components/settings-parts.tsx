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
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { biometricName, confirmIdentity } from '@/lib/biometrics';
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
import { supabase } from '@/lib/supabase';
import { loadTrainers, type Trainer } from '@/lib/trainers';

export const APPEARANCE: Record<SettingsValues['appearance'], string> = {
  light: 'Light',
  dark: 'Dark',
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
// "Loading" while it is asked for, then a notice with Try again. `what` names it: "Your profile couldn't be
// loaded."
export function ProfileWait({ what }: { what: string }) {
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
        action={{ label: 'Try again', onPress: retry, loading: busy, testID: 'profile-wait-retry' }}>
        {`${what} couldn’t be loaded.`}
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
      toast('Saved');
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
        toast('Photo saved');
      }
    } catch (e) {
      setError(plainError(e, 'The photo could not be saved.'));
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
    toast('Photo removed');
  }

  return (
    <View style={styles.photo}>
      <Avatar url={url} name={name} size={96} />
      <View style={styles.photoButtons}>
        <Button
          title={url ? 'Change photo' : 'Add a photo'}
          variant="secondary"
          size="medium"
          onPress={change}
          loading={busy === 'change'}
        />
        {url ? (
          <Button title="Remove" variant="ghost" size="medium" onPress={remove} loading={busy === 'remove'} />
        ) : null}
      </View>
      <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
        Your photo shows on your stories and reels.
      </Text>
      <ErrorText>{error}</ErrorText>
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
    if (!name.trim()) return setError('Enter your name.');
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', userId);
    setBusy(false);
    if (error) return setError(plainError(error));
    toast('Profile saved');
    await onSaved();
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <TextField
        label="Your name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        returnKeyType="done"
        onSubmitEditing={save}
        error={error ?? undefined}
      />
      <Button title="Save name" variant="secondary" onPress={save} loading={busy} disabled={!changed} />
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
        onChangeText={setPassword}
        autoComplete="new-password"
        onSubmitEditing={save}
        error={error}
      />
      <Button title="Change password" variant="secondary" onPress={save} loading={busy} disabled={!password} />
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
    if (on && !(await confirmIdentity(`Turn on ${name} for Voltrix`))) {
      return setError(`${name} didn’t work, so it is still off.`);
    }
    setLocked(false);
    save({ biometric: on });
  }

  return (
    <Group>
      <ListRow
        title={`Unlock with ${name}`}
        subtitle={error ?? 'Asked each time the app opens'}
        leading={<IconTile icon="lock-closed-outline" />}
        trailing={
          <Toggle accessibilityLabel={`Unlock with ${name}`} value={settings.biometric} onValueChange={toggle} />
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
    <Section title="Before each session">
      <Chips options={REMINDER_OPTIONS} value={String(settings.reminder)} onChange={choose} wrap />
      <Text variant="footnote" tone="secondary">
        {settings.reminder
          ? `A notification ${leadLabel(settings.reminder)} before every booked session.`
          : 'Session reminders are off.'}
        {Platform.OS === 'web' && settings.reminder ? ' On a computer, only while Voltrix is open.' : ''}
      </Text>
      {blocked ? (
        <ErrorText>
          {Platform.OS === 'web'
            ? 'Notifications are blocked in this browser. Allow them for this site, then pick a time again.'
            : 'Notifications are off for Voltrix. Turn them on in your phone settings, then pick a time again.'}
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
  if (!blocked) return <SkeletonRows count={2} avatar />;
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
        <EmptyState compact icon="hand-left-outline" title="No one blocked" message="People you block show up here." />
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
