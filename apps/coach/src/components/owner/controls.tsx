import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import {
  Footnote,
  LoadProblem,
  MULTILINE,
  OwnerPage,
  ownerProblem,
  Slow,
  ToggleRow,
  useOwnerData,
  when,
} from '@/components/owner/parts';
import { useToast } from '@/components/toast';
import { Card, ErrorText, IconButton, Section, SkeletonRows, Text, TextField } from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { buildNumber, platformName } from '@/lib/device';
import { inEnglish, time24 } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import {
  curly,
  ownerAppControls,
  ownerSetAppControls,
  ownerSetEarlyAccess,
  ownerSetEmailMode,
  type AppControls,
  type BuildKey,
} from '@/lib/owner';
import { ownerConfirm } from '@/lib/owner-confirm';

// Controls (design 8.13): maintenance, the oldest app builds allowed, update links, the appeal email,
// emails (link or code) and early access (release B+1), and the authenticator app. Each change saves on its
// own. Identical in both apps; the route says which app this is, for "Your build".

const BUILDS: {
  key: BuildKey;
  field: keyof AppControls;
  label: string;
  app: 'coach' | 'client';
  os: 'android' | 'ios';
}[] = [
  { key: 'coach_android', field: 'min_coach_android', label: 'Voltrix Coach, Android', app: 'coach', os: 'android' },
  { key: 'coach_ios', field: 'min_coach_ios', label: 'Voltrix Coach, iPhone', app: 'coach', os: 'ios' },
  { key: 'client_android', field: 'min_client_android', label: 'Voltrix, Android', app: 'client', os: 'android' },
  { key: 'client_ios', field: 'min_client_ios', label: 'Voltrix, iPhone', app: 'client', os: 'ios' },
];

type BackBy = 'none' | '30' | '60' | '120' | '240';
const BACK_BY: Record<BackBy, string> = {
  none: 'Not set',
  '30': 'In 30 min',
  '60': 'In 1 hour',
  '120': 'In 2 hours',
  '240': 'In 4 hours',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type EmailMode = NonNullable<AppControls['email_mode']>;
const EMAIL_MODES: Record<EmailMode, string> = { link: 'Link', both: 'Both', code: 'Code' };
const EMAIL_MODE_NOW: Record<EmailMode, string> = {
  link: 'Emails carry a link, as they always have. Every version of the apps works this way.',
  both: 'Emails carry an 8-digit code and a link. New versions ask for the code; older ones use the link.',
  code: 'Emails carry only the code. Older versions can’t use it, so they need to update first.',
};
// What to do in Supabase around each move (supabase/EMAIL-CODES.md): going on, the templates first; going back
// to Link, the switch first.
const EMAIL_MODE_ASK: Record<EmailMode, { title: string; words: string }> = {
  link: {
    title: 'Go back to Link?',
    words:
      'Switch first, then paste the link templates back into Supabase. From Code, switch to Both and paste the “Both” templates first, so no email goes out without a link.',
  },
  both: {
    title: 'Switch to Both?',
    words:
      'In Supabase first, set the code length to 8 and paste the “Both” templates, so every email carries the code. Then the apps ask for it.',
  },
  code: {
    title: 'Switch to Code?',
    words:
      'Paste the code-only templates into Supabase first. Older versions can’t confirm an email without a link, so ask them to update first under App versions.',
  },
};

export function ControlsView({ app }: { app: 'coach' | 'client' }) {
  const toast = useToast();
  const load = useCallback(() => ownerAppControls(), []);
  const { data: c, error, reload, set } = useOwnerData(load);
  const [busy, setBusy] = useState<string | null>(null);

  async function save(what: string, changes: Partial<AppControls>, words = 'Saved') {
    setBusy(what);
    try {
      const next = await ownerSetAppControls(changes);
      set(() => next);
      haptic.success();
      toast(words);
      return true;
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function maintenance(on: boolean) {
    if (!on) {
      await save('maintenance', { maintenance: false }, 'Maintenance is off');
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('action', 'Turn on maintenance'))) return;
    const sure = await confirm(
      'Turn on maintenance?',
      'Everyone but you sees the maintenance screen until you turn it off.',
      'Turn on',
    );
    if (!sure) return;
    await save('maintenance', { maintenance: true }, 'Maintenance is on');
  }

  // Turning this on is a lock-out too, so it asks first, the same as maintenance.
  async function unknownBuilds(on: boolean, people: number) {
    if (on) {
      haptic.warning();
      if (!(await ownerConfirm('action', 'Ask older versions to update'))) return;
      const sure = await confirm(
        'Ask older versions to update?',
        people > 0
          ? `${people} ${people === 1 ? 'person' : 'people'} used an older version this week. They’ll see the update screen.`
          : 'Anyone on an older version will see the update screen.',
        'Turn on',
      );
      if (!sure) return;
    }
    await save('unknown', { block_unknown_builds: on });
  }

  async function emailMode(mode: EmailMode) {
    if (mode === c?.email_mode) return;
    haptic.warning();
    if (!(await ownerConfirm('action', 'Change how emails confirm'))) return;
    const ask = EMAIL_MODE_ASK[mode];
    if (!(await confirm(ask.title, ask.words, 'Switch', false))) return;
    setBusy('email');
    try {
      const next = await ownerSetEmailMode(mode);
      set(() => next);
      haptic.success();
      toast(`Email mode: ${EMAIL_MODES[mode]}`);
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    } finally {
      setBusy(null);
    }
  }

  async function earlyAccess(on: boolean) {
    if (on) {
      haptic.warning();
      if (!(await ownerConfirm('action', 'Turn on early access'))) return;
      const sure = await confirm(
        'Turn on early access?',
        'Every trainer who signs up while it’s on gets Voltrix Coach free. They keep it when you turn early access off, until you end it on their page.',
        'Turn on',
        false,
      );
      if (!sure) return;
    }
    setBusy('early');
    try {
      const next = await ownerSetEarlyAccess(on);
      set(() => next);
      haptic.success();
      toast(on ? 'Early access is on' : 'Early access is off');
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    } finally {
      setBusy(null);
    }
  }

  if (!c) {
    return (
      <OwnerPage testID="owner-controls">
        {error ? (
          <LoadProblem words="Couldn’t load the controls. Check your connection." error={error} onRetry={reload} />
        ) : (
          <Slow>
            <View style={{ gap: Spacing.section }}>
              <SkeletonRows count={3} />
              <SkeletonRows count={4} />
            </View>
          </Slow>
        )}
      </OwnerPage>
    );
  }

  const mine = buildNumber();
  const myKey = `${app}_${platformName()}`;
  const back = c.maintenance_until ? new Date(c.maintenance_until) : null;

  return (
    <OwnerPage onRefresh={reload} testID="owner-controls">
      <Section title="Maintenance">
        <View style={{ gap: Spacing.three }}>
          <ToggleRow
            title="Maintenance"
            subtitle={c.maintenance ? 'On. Everyone but you sees the maintenance screen.' : 'Off'}
            value={c.maintenance}
            onChange={maintenance}
            disabled={busy === 'maintenance'}
            testID="controls-maintenance"
          />
          <SavedField
            label="Message"
            optional
            value={c.maintenance_message ? curly(c.maintenance_message) : ''}
            placeholder="We’re making Voltrix better. Everything you saved is safe."
            maxLength={280}
            multiline
            onSave={(text) => save('message', { maintenance_message: text.trim() || null })}
            testID="controls-message"
          />
          <View style={{ gap: Spacing.two }}>
            <Text variant="footnote" tone="secondary">
              {back ? `Back by ${inEnglish(() => time24(back))}` : 'Back by'}
            </Text>
            <Chips
              options={BACK_BY}
              value={null}
              onChange={(v) => {
                if (!v) return;
                save('back', {
                  maintenance_until: v === 'none' ? null : new Date(Date.now() + Number(v) * 60_000).toISOString(),
                });
              }}
              wrap
              testIDPrefix="controls-back-"
            />
            <Footnote>This only changes the message. Maintenance stays on until you turn it off.</Footnote>
          </View>
        </View>
      </Section>

      <Section title="App versions">
        <View style={{ gap: Spacing.tight }}>
          {BUILDS.map((b) => (
            <BuildRow
              key={b.key}
              label={b.label}
              value={Number(c[b.field] ?? 0)}
              inUse={c.builds_30d[b.key] ?? {}}
              latest={c.latest_builds?.[b.key] ?? null}
              mine={myKey === b.key ? mine : null}
              onSave={(n) => save(b.key, { [b.field]: n } as Partial<AppControls>)}
              testID={`controls-build-${b.key}`}
            />
          ))}
          <ToggleRow
            title="Ask older versions to update"
            subtitle={
              c.unknown_build_people_7d > 0
                ? `${c.unknown_build_people_7d} ${c.unknown_build_people_7d === 1 ? 'person' : 'people'} used an older version this week. They’ll see the update screen.`
                : 'Nobody used an older version this week.'
            }
            value={c.block_unknown_builds}
            onChange={(v) => unknownBuilds(v, c.unknown_build_people_7d)}
            disabled={busy === 'unknown'}
            testID="controls-unknown-builds"
          />
        </View>
      </Section>

      <Section title="Update links">
        <View style={{ gap: Spacing.three }}>
          <SavedField
            label="Voltrix Coach"
            value={c.update_url_coach ?? ''}
            placeholder="https://"
            keyboardType="url"
            check={(v) => (v && !/^https:\/\//i.test(v) ? 'Use a link that starts with https://' : null)}
            onSave={(text) => save('url_coach', { update_url_coach: text.trim() || null })}
            testID="controls-url-coach"
          />
          <SavedField
            label="Voltrix"
            value={c.update_url_client ?? ''}
            placeholder="https://"
            keyboardType="url"
            check={(v) => (v && !/^https:\/\//i.test(v) ? 'Use a link that starts with https://' : null)}
            onSave={(text) => save('url_client', { update_url_client: text.trim() || null })}
            testID="controls-url-client"
          />
        </View>
      </Section>

      <Section title="Appeals">
        <View style={{ gap: Spacing.two }}>
          <SavedField
            label="Appeal email"
            value={c.appeal_contact ?? ''}
            placeholder="help@example.com"
            keyboardType="email-address"
            check={(v) => (v && !EMAIL.test(v.trim()) ? 'That doesn’t look like an email address.' : null)}
            onSave={(text) => save('appeal', { appeal_contact: text.trim() || null })}
            testID="controls-appeal"
          />
          <Footnote>Shown on every refusal screen, so people can ask you to look again.</Footnote>
        </View>
      </Section>

      {c.email_mode ? (
        <Section title="Emails">
          <View style={{ gap: Spacing.two }}>
            <Text variant="footnote" tone="secondary">
              Email mode
            </Text>
            <Chips
              options={EMAIL_MODES}
              value={c.email_mode}
              onChange={(v) => {
                if (v && busy !== 'email') emailMode(v);
              }}
              wrap
              testIDPrefix="controls-email-"
            />
            <Footnote>{EMAIL_MODE_NOW[c.email_mode]}</Footnote>
            <Footnote>
              For sign-up, a new password and a new email address. The email templates in Supabase must match this
              switch: your release notes say what to paste there, and when. Go from Link to Both, then to Code about a
              month later.
            </Footnote>
          </View>
        </Section>
      ) : null}

      {typeof c.early_access === 'boolean' ? (
        <Section title="Early access">
          <View style={{ gap: Spacing.two }}>
            <ToggleRow
              title="Voltrix Coach free for new trainers"
              subtitle={
                c.early_access
                  ? 'On. Every trainer who signs up gets free access.'
                  : 'Off. New trainers get the free trial, then the plan.'
              }
              value={c.early_access}
              onChange={earlyAccess}
              disabled={busy === 'early'}
              testID="controls-early-access"
            />
            <Footnote>
              Turning it off takes free access from nobody. You can end it for one trainer on their page.
            </Footnote>
          </View>
        </Section>
      ) : null}

      <Section title="Security">
        <View style={{ gap: Spacing.two }}>
          <ToggleRow
            title="Ask for my authenticator app"
            subtitle="Owner actions need a code from it as well as your password."
            value={c.owner_requires_mfa}
            onChange={(v) => save('mfa', { owner_requires_mfa: v })}
            disabled={c.aal !== 'aal2' || busy === 'mfa'}
            testID="controls-mfa"
          />
          {c.aal !== 'aal2' ? <Footnote>Authenticator set-up comes in a later update.</Footnote> : null}
        </View>
      </Section>

      {c.updated_at ? <Footnote>{`Last changed ${when(c.updated_at)}`}</Footnote> : null}
    </OwnerPage>
  );
}

// A field that saves when you leave it (or press return), if it changed and reads well.
function SavedField({
  label,
  value,
  onSave,
  check,
  optional,
  placeholder,
  maxLength,
  multiline,
  keyboardType,
  testID,
}: {
  label: string;
  value: string;
  onSave: (text: string) => Promise<boolean>;
  check?: (text: string) => string | null;
  optional?: boolean;
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  keyboardType?: 'url' | 'email-address';
  testID?: string;
}) {
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(value);
  const [problem, setProblem] = useState<string | null>(null);
  // A new value from the server (another phone) replaces the field when it wasn't being changed.
  if (value !== saved) {
    setSaved(value);
    if (text === saved) setText(value);
  }

  async function commit() {
    if (text.trim() === saved.trim()) return;
    const wrong = check?.(text.trim()) ?? null;
    setProblem(wrong);
    if (wrong) {
      haptic.error();
      return;
    }
    if (!(await onSave(text))) setText(saved);
  }

  return (
    <View style={{ gap: Spacing.two }}>
      <TextField
        label={label}
        optional={optional}
        value={text}
        onChangeText={(t) => {
          setText(t);
          setProblem(null);
        }}
        onBlur={commit}
        onSubmitEditing={multiline ? undefined : commit}
        placeholder={placeholder}
        maxLength={maxLength}
        multiline={multiline}
        style={multiline ? MULTILINE : undefined}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType ? 'none' : 'sentences'}
        autoCorrect={!keyboardType}
        testID={testID}
      />
      <ErrorText>{problem}</ErrorText>
    </View>
  );
}

// "Oldest build allowed" with − and +, saved a moment after the last tap. + stops at the newest build any phone
// has used (or the value already saved, if that's higher), so one stray tap can't ask everyone to update to a
// build that doesn't exist yet.
function BuildRow({
  label,
  value,
  inUse,
  latest,
  mine,
  onSave,
  testID,
}: {
  label: string;
  value: number;
  inUse: Record<string, number>;
  latest: number | null;
  mine: number | null;
  onSave: (n: number) => Promise<boolean>;
  testID?: string;
}) {
  const [shown, setShown] = useState(value);
  const [server, setServer] = useState(value);
  if (value !== server) {
    setServer(value);
    setShown(value);
  }
  const saveNow = useEffectEvent((n: number) => {
    onSave(n).then((ok) => {
      if (!ok) setShown(server);
    });
  });
  useEffect(() => {
    if (shown === server) return;
    const timer = setTimeout(() => saveNow(shown), 900);
    return () => clearTimeout(timer);
  }, [server, shown]);

  const builds = Object.entries(inUse)
    .map(([b, people]) => [Number(b), people] as const)
    .filter(([b]) => Number.isFinite(b))
    .sort((a, b) => a[0] - b[0]);
  const older = builds.filter(([b]) => b < shown).reduce((sum, [, n]) => sum + n, 0);
  const top = Math.max(latest ?? 0, value);

  return (
    <Card style={{ gap: Spacing.two }} testID={testID}>
      <View style={styles.buildHead}>
        <View style={{ flex: 1, gap: Spacing.one }}>
          <Text variant="rowTitle">{label}</Text>
          <Text variant="footnote" tone="secondary">
            Oldest build allowed
          </Text>
        </View>
        <View style={styles.stepper}>
          <IconButton
            icon="remove"
            variant="tonal"
            label={`Lower the oldest build for ${label}`}
            disabled={shown <= 0}
            onPress={() => setShown((n) => Math.max(0, n - 1))}
          />
          <Text
            variant="headline"
            style={[Tabular, styles.value]}
            accessibilityLabel={shown === 0 ? 'Any build' : `Build ${shown}`}
            accessibilityLiveRegion="polite">
            {shown === 0 ? 'Any' : String(shown)}
          </Text>
          <IconButton
            icon="add"
            variant="tonal"
            label={`Raise the oldest build for ${label}`}
            disabled={shown >= top}
            onPress={() => setShown((n) => Math.min(top, n + 1))}
          />
        </View>
      </View>
      <Footnote>
        {builds.length
          ? `In use: ${builds.map(([b, n]) => `${b}\u00A0(${n}\u00A0${n === 1 ? 'person' : 'people'})`).join(', ')}`
          : 'Not used in the last 30 days'}
      </Footnote>
      {mine ? <Footnote>{`Your build: ${mine}`}</Footnote> : null}
      {older > 0 ? (
        <Text variant="footnote" tone="warning">
          Phones on older builds will be asked to update.
        </Text>
      ) : null}
    </Card>
  );
}

const styles = themed(() => ({
  buildHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  value: {
    minWidth: 44,
    textAlign: 'center',
    color: Colors.text,
  },
}));
