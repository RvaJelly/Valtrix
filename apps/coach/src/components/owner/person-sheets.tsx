import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Chips } from '@/components/chips';
import {
  CheckRow,
  DayRow,
  DaySheet,
  dayWords,
  Footnote,
  Line,
  MULTILINE,
  ownerProblem,
  todaySA,
  useShown,
} from '@/components/owner/parts';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, Notice, TextField, TextLink } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { dayMonthShort, inEnglish } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import {
  firstName,
  ownerAction,
  ownerBlockDevice,
  ownerEndFreeAccess,
  ownerEndTrial,
  ownerSendNotice,
  ownerSetFreeAccess,
  ownerSetHidden,
  ownerSetVerified,
  type Check,
  type DeviceRow,
  type Person,
} from '@/lib/owner';
import { ownerConfirm } from '@/lib/owner-confirm';
import { addDays, freeAccessEarliestEnd } from '@/lib/owner-rules';
import { dayFromKey } from '@/lib/zones';

// The smaller sheets on a person's page (design 8.5, 8.7, 8.11): a message, deleting the account, a
// phone, hiding from the Trainers list, Verified, ending free access and ending a trial. Identical in both
// apps.

export const nameOf = (p: Person) => p.name?.trim() || p.email || 'this account';
export const firstOf = (p: Person) => firstName(p.name ?? p.email);

// ---------- Send a message ----------

export type MessageStart = { person: Person; title?: string; body?: string };

export function MessageSheet({
  start,
  onClose,
  onDone,
}: {
  start: MessageStart | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(start);
  if (!shown) return null;
  return <MessageBody key={key} visible={!!start} start={shown} onClose={onClose} onDone={onDone} />;
}

function MessageBody({
  visible,
  start,
  onClose,
  onDone,
}: {
  visible: boolean;
  start: MessageStart;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(start.title ?? '');
  const [body, setBody] = useState(start.body ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (!title.trim() || !body.trim()) {
      haptic.error();
      setError(!title.trim() ? 'Give it a title.' : 'Write the message.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await ownerSendNotice(start.person.id, title, body);
      haptic.success();
      onClose();
      onDone?.();
      toast('Sent');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`Message ${firstOf(start.person)}`}
      footer={
        <>
          <ErrorText testID="message-error">{error}</ErrorText>
          <Button title="Send" size="large" loading={busy} onPress={send} testID="message-send" />
        </>
      }>
      <TextField label="Title" value={title} onChangeText={setTitle} maxLength={80} testID="message-title" />
      <TextField
        label="Message"
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={1000}
        style={MULTILINE}
        testID="message-body"
      />
      <Footnote>They’ll see it in Messages from Voltrix.</Footnote>
    </Sheet>
  );
}

// ---------- Delete the account ----------

export function DeleteSheet({
  person,
  onClose,
  onDeleted,
}: {
  person: Person | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { shown, key } = useShown(person);
  if (!shown) return null;
  return <DeleteBody key={key} visible={!!person} person={shown} onClose={onClose} onDeleted={onDeleted} />;
}

function DeleteBody({
  visible,
  person,
  onClose,
  onDeleted,
}: {
  visible: boolean;
  person: Person;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const first = firstOf(person);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unfinished, setUnfinished] = useState(false);

  async function remove() {
    if (!why.trim()) {
      haptic.error();
      setError('Say why, for the activity log.');
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('delete', `Delete ${first}’s account`))) return;
    setBusy(true);
    setError(null);
    try {
      const reply = await ownerAction('delete_account', { person: person.id, reason: why.trim() });
      if (reply.deleted) {
        haptic.success();
        onClose();
        onDeleted();
        toast(`${first}’s account is deleted`);
      } else {
        haptic.warning();
        setUnfinished(true);
      }
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`Delete ${first}’s account`}
      footer={
        <>
          <ErrorText testID="delete-error">{error}</ErrorText>
          <Button
            title={unfinished ? 'Try again' : 'Delete account'}
            variant="destructive"
            size="large"
            loading={busy}
            onPress={remove}
            testID="delete-confirm"
          />
        </>
      }>
      <TextField
        label="Why"
        value={why}
        onChangeText={(text) => {
          setWhy(text);
          setError(null);
        }}
        placeholder="For example: Asked by email on 12 October"
        maxLength={500}
        testID="delete-why"
      />
      <Footnote>
        This can’t be undone. Their account, posts, photos, videos and chat files are removed. Their suspension and its
        blocks stay, and so does the activity log.
      </Footnote>
      {unfinished ? <Notice tone="warning">Some files are still being removed. Try again to finish.</Notice> : null}
    </Sheet>
  );
}

// ---------- A phone ----------

const APP_NAME = { coach: 'Voltrix Coach', client: 'Voltrix' } as const;
const PLATFORM = { android: 'Android', ios: 'iPhone', web: 'Web browser' } as const;

// "Samsung SM-A155F", "iPhone 13", or the system's name when the phone didn't say its model. The system goes
// first in the detail line, so the title never ends in a dangling dot when it wraps.
export function phoneTitle(d: DeviceRow) {
  if (d.platform === 'web') return 'Web browser';
  return d.model?.trim() || PLATFORM[d.platform];
}

// "today", "yesterday", "3 days ago", "on 12 Oct"
function lastUsed(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return `on ${inEnglish(() => dayMonthShort(d))}`;
}

// "Voltrix Coach build 24 · Last used today · Also used by 1 other account"
export function phoneDetail(d: DeviceRow) {
  return [
    d.platform !== 'web' && d.model?.trim() ? PLATFORM[d.platform] : null,
    `${APP_NAME[d.app]}${d.build ? ` build ${d.build}` : ''}`,
    `Last used ${lastUsed(d.last_seen_at)}`,
    d.shared_with > 0 ? `Also used by ${d.shared_with} other ${d.shared_with === 1 ? 'account' : 'accounts'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

type PhoneLength = '7d' | '30d' | 'lifted';
const PHONE_LENGTHS: Record<PhoneLength, string> = { '7d': '7 days', '30d': '30 days', lifted: 'Until you lift it' };

export function PhoneSheet({
  device,
  onClose,
  onDone,
}: {
  device: DeviceRow | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(device);
  if (!shown) return null;
  return <PhoneBody key={key} visible={!!device} device={shown} onClose={onClose} onDone={onDone} />;
}

function PhoneBody({
  visible,
  device,
  onClose,
  onDone,
}: {
  visible: boolean;
  device: DeviceRow;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const [length, setLength] = useState<PhoneLength>('lifted');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function block() {
    haptic.warning();
    if (!(await ownerConfirm('action', 'Block this phone'))) return;
    setBusy(true);
    setError(null);
    try {
      const days = length === '7d' ? 7 : length === '30d' ? 30 : null;
      const until = days ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
      await ownerBlockDevice(device.id, null, until);
      haptic.success();
      onClose();
      onDone?.();
      toast('Phone blocked');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={phoneTitle(device)}
      footer={
        device.blocked ? undefined : (
          <>
            <ErrorText testID="phone-error">{error}</ErrorText>
            <Button
              title="Block this phone"
              variant="destructive"
              size="large"
              loading={busy}
              onPress={block}
              testID="phone-block"
            />
          </>
        )
      }>
      <View style={{ gap: Spacing.two }}>
        <Line icon="apps-outline">{`${APP_NAME[device.app]}${device.build ? `, build ${device.build}` : ''}`}</Line>
        {device.os_version ? (
          <Line icon="phone-portrait-outline">{`${PLATFORM[device.platform]} ${device.os_version}`}</Line>
        ) : null}
        <Line icon="time-outline">
          {`First used ${inEnglish(() => dayMonthShort(new Date(device.first_seen_at)))}, last used ${lastUsed(device.last_seen_at)}`}
        </Line>
        {device.shared_with > 0 ? (
          <Line icon="people-outline">
            {`Also used by ${device.shared_with} other ${device.shared_with === 1 ? 'account' : 'accounts'}`}
          </Line>
        ) : null}
      </View>
      {device.blocked ? (
        <>
          <Notice>This phone is blocked. No account can sign in or sign up on it.</Notice>
          <TextLink
            label="See Blocked"
            onPress={() => {
              onClose();
              router.push({ pathname: '/owner/blocked', params: { kind: 'device' } });
            }}
            testID="phone-see-blocked"
          />
        </>
      ) : (
        <>
          <Chips
            options={PHONE_LENGTHS}
            value={length}
            onChange={(v) => v && setLength(v)}
            wrap
            background={Colors.surfaceHigh}
            testIDPrefix="phone-length-"
          />
          <Footnote>They’ll be signed out on this phone, and it can’t be used for Voltrix again.</Footnote>
        </>
      )}
    </Sheet>
  );
}

// ---------- Hide from the Trainers list ----------

export function HideSheet({
  person,
  onClose,
  onDone,
}: {
  person: Person | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(person);
  if (!shown) return null;
  return <HideBody key={key} visible={!!person} person={shown} onClose={onClose} onDone={onDone} />;
}

function HideBody({
  visible,
  person,
  onClose,
  onDone,
}: {
  visible: boolean;
  person: Person;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const first = firstOf(person);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function hide() {
    setBusy(true);
    setError(null);
    try {
      await ownerSetHidden(person.id, true, why);
      haptic.success();
      onClose();
      onDone?.();
      toast('Hidden from the Trainers list');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`Hide ${first} from the Trainers list`}
      footer={
        <>
          <ErrorText testID="hide-error">{error}</ErrorText>
          <Button title="Hide" variant="secondary" size="large" loading={busy} onPress={hide} testID="hide-confirm" />
        </>
      }>
      <View style={{ gap: Spacing.two }}>
        <TextField
          label="Reason"
          optional
          value={why}
          onChangeText={setWhy}
          multiline
          style={MULTILINE}
          maxLength={500}
          testID="hide-why"
        />
        <Footnote>{`${first} reads this, with “You’re not in the Trainers list for now”.`}</Footnote>
      </View>
      <Footnote>Their clients, sessions and chats carry on as before.</Footnote>
    </Sheet>
  );
}

// ---------- Verified ----------

const CHECKS: { value: Check; label: string; hint?: string }[] = [
  { value: 'id', label: 'ID document', hint: 'Needed' },
  { value: 'qualification', label: 'Fitness qualification', hint: 'This or a registration is needed' },
  { value: 'registration', label: 'Professional registration', hint: 'This or a qualification is needed' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'first_aid', label: 'First aid' },
];

export const checkWords = (checks: string[] | null | undefined) =>
  (checks ?? [])
    .map(
      (c) =>
        ({
          id: 'ID',
          qualification: 'qualification',
          registration: 'registration',
          insurance: 'insurance',
          first_aid: 'first aid',
        })[c],
    )
    .filter(Boolean)
    .join(', ');

export function VerifiedSheet({
  person,
  onClose,
  onDone,
}: {
  person: Person | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(person);
  if (!shown) return null;
  return <VerifiedBody key={key} visible={!!person} person={shown} onClose={onClose} onDone={onDone} />;
}

function VerifiedBody({
  visible,
  person,
  onClose,
  onDone,
}: {
  visible: boolean;
  person: Person;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const first = firstOf(person);
  const verified = !!person.trainer?.verified;
  const [checks, setChecks] = useState<Check[]>((person.trainer?.verified_checks as Check[] | null) ?? []);
  const [note, setNote] = useState(person.trainer?.verified_note ?? '');
  const [busy, setBusy] = useState<'mark' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = checks.includes('id') && (checks.includes('qualification') || checks.includes('registration'));

  const flip = (c: Check) => {
    setError(null);
    setChecks((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));
  };

  async function mark() {
    if (!ready) {
      haptic.error();
      setError('Verified needs their ID and a current qualification or registration, checked by you.');
      return;
    }
    setBusy('mark');
    setError(null);
    try {
      await ownerSetVerified(person.id, true, checks, note);
      haptic.success();
      onClose();
      onDone?.();
      toast(verified ? 'Saved' : `${first} is verified`);
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(null);
  }

  async function unmark() {
    haptic.warning();
    if (
      !(await confirm(
        `Remove ${first}’s Verified badge?`,
        `${first} is told in the app, and clients no longer see the badge.`,
        'Remove',
      ))
    )
      return;
    setBusy('remove');
    setError(null);
    try {
      await ownerSetVerified(person.id, false, null);
      haptic.success();
      onClose();
      onDone?.();
      toast('Verified removed');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(null);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={verified ? `${first} is verified` : `Verify ${first}`}
      footer={
        <>
          <ErrorText testID="verified-error">{error}</ErrorText>
          <Button
            title={verified ? 'Save' : 'Mark as Verified'}
            size="large"
            loading={busy === 'mark'}
            disabled={!!busy}
            onPress={mark}
            testID="verified-mark"
          />
          {verified ? (
            <Button
              title="Remove Verified"
              variant="secondary"
              size="large"
              loading={busy === 'remove'}
              disabled={!!busy}
              onPress={unmark}
              testID="verified-remove"
            />
          ) : null}
        </>
      }>
      <Footnote>What you saw today</Footnote>
      <Group style={{ backgroundColor: Colors.tint }}>
        {CHECKS.map((c, i) => (
          <CheckRow
            key={c.value}
            title={c.label}
            subtitle={c.hint}
            checked={checks.includes(c.value)}
            onPress={() => flip(c.value)}
            last={i === CHECKS.length - 1}
            testID={`verified-check-${c.value}`}
          />
        ))}
      </Group>
      <TextField
        label="Note"
        optional
        value={note}
        onChangeText={setNote}
        multiline
        style={MULTILINE}
        maxLength={1000}
        placeholder="For example: HPCSA number checked online"
        testID="verified-note"
      />
      <Footnote>
        Verified means you saw their ID and a current qualification or registration today. The Terms say exactly this.
      </Footnote>
    </Sheet>
  );
}

// ---------- Ending free access ----------

export function FreeAccessSheet({
  person,
  onClose,
  onDone,
}: {
  person: Person | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(person);
  if (!shown) return null;
  return <FreeAccessBody key={key} visible={!!person} person={shown} onClose={onClose} onDone={onDone} />;
}

function FreeAccessBody({
  visible,
  person,
  onClose,
  onDone,
}: {
  visible: boolean;
  person: Person;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const first = firstOf(person);
  const [today] = useState(todaySA);
  const earliest = freeAccessEarliestEnd(today);
  const [day, setDay] = useState(() => {
    const planned = person.trainer?.free_access_ends_on;
    return planned && planned >= earliest ? planned : earliest;
  });
  const [why, setWhy] = useState('');
  const [asked, setAsked] = useState(false);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<'set' | 'now' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const suspended = person.status === 'suspended';

  async function setEnd() {
    setBusy('set');
    setError(null);
    try {
      await ownerEndFreeAccess(person.id, day, why);
      haptic.success();
      onClose();
      onDone?.();
      toast(`Free access ends ${inEnglish(() => dayMonthShort(dayFromKey(day)))}`);
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(null);
  }

  async function endNow() {
    haptic.warning();
    if (!(await ownerConfirm('action', `End ${first}’s free access now`))) return;
    setBusy('now');
    setError(null);
    try {
      await ownerSetFreeAccess(person.id, false, why || (asked ? 'They asked for it' : 'Suspended'));
      haptic.success();
      onClose();
      onDone?.();
      toast('Free access off');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(null);
  }

  function email() {
    if (!person.email) return;
    const body = `${why.trim() ? `${why.trim()} ` : ''}Your free access to Voltrix Coach ends on ${dayWords(day)}. After that, subscribe to keep using Voltrix Coach. Your clients, sessions and records stay.`;
    Linking.openURL(
      `mailto:${person.email}?subject=${encodeURIComponent('Your Voltrix Coach free access')}&body=${encodeURIComponent(body)}`,
    ).catch(() => {});
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`End ${first}’s free access`}
      footer={
        <>
          <ErrorText testID="free-error">{error}</ErrorText>
          <Button
            title="Set end date"
            size="large"
            loading={busy === 'set'}
            disabled={!!busy}
            onPress={setEnd}
            testID="free-set-end"
          />
          {suspended || asked ? (
            <Button
              title="End it now"
              variant="destructive"
              size="large"
              loading={busy === 'now'}
              disabled={!!busy}
              onPress={endNow}
              testID="free-end-now"
            />
          ) : null}
        </>
      }>
      <DayRow label="Ends on" day={day} onPress={() => setPicking(true)} testID="free-day" />
      <View style={{ gap: Spacing.two }}>
        <TextField
          label="Why"
          optional
          value={why}
          onChangeText={setWhy}
          multiline
          maxLength={500}
          style={MULTILINE}
          testID="free-why"
        />
        <Footnote>{`${first} reads this.`}</Footnote>
      </View>
      <Footnote>{`The Terms promise at least 30 days after you tell ${first}. ${first} is told now, in the app.`}</Footnote>
      {suspended ? null : (
        <Group style={{ backgroundColor: Colors.tint }}>
          <CheckRow
            title="They asked for it"
            subtitle="Then it can end now."
            checked={asked}
            onPress={() => setAsked((a) => !a)}
            last
            testID="free-asked"
          />
        </Group>
      )}
      {person.email ? (
        <Button title={`Email ${first} too`} variant="ghost" icon="mail-outline" onPress={email} testID="free-email" />
      ) : null}
      <DaySheet
        visible={picking}
        title="Free access ends on"
        from={earliest}
        to={addDays(today, 365)}
        value={day}
        onPick={setDay}
        onClose={() => setPicking(false)}
      />
    </Sheet>
  );
}

// ---------- Ending a trial ----------

export function EndTrialSheet({
  person,
  onClose,
  onDone,
}: {
  person: Person | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(person);
  if (!shown) return null;
  return <EndTrialBody key={key} visible={!!person} person={shown} onClose={onClose} onDone={onDone} />;
}

function EndTrialBody({
  visible,
  person,
  onClose,
  onDone,
}: {
  visible: boolean;
  person: Person;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const first = firstOf(person);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function end() {
    if (!why.trim()) {
      haptic.error();
      setError('Say why: they’ll read it.');
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('action', `End ${first}’s free trial`))) return;
    setBusy(true);
    setError(null);
    try {
      await ownerEndTrial(person.id, why);
      haptic.success();
      onClose();
      onDone?.();
      toast('Trial ended');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`End ${first}’s free trial`}
      footer={
        <>
          <ErrorText testID="trial-error">{error}</ErrorText>
          <Button
            title="End trial"
            variant="destructive"
            size="large"
            loading={busy}
            onPress={end}
            testID="trial-end"
          />
        </>
      }>
      <View style={{ gap: Spacing.two }}>
        <TextField
          label="Why"
          value={why}
          onChangeText={(text) => {
            setWhy(text);
            setError(null);
          }}
          multiline
          style={MULTILINE}
          maxLength={500}
          placeholder="For example: This business already had a free trial"
          testID="trial-why"
        />
        <Footnote>{`${first} reads this.`}</Footnote>
      </View>
      <Footnote>
        {`Only for misuse or a breach (Terms, section on closing or suspending an account). ${first} can’t start another trial.`}
      </Footnote>
    </Sheet>
  );
}
