import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { HoldPreview } from '@/components/hold-screen';
import {
  DayRow,
  DaySheet,
  Footnote,
  Happens,
  LoadProblem,
  MULTILINE,
  ownerProblem,
  ReasonChips,
  todaySA,
  ToggleRow,
  useShown,
  when,
} from '@/components/owner/parts';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  Segmented,
  SkeletonRows,
  Text,
  TextField,
} from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAccountStatus } from '@/lib/account-status';
import { haptic } from '@/lib/haptics';
import { curly, firstName, maskEmail, ownerAction, ownerPerson, ownerWarn, type Person } from '@/lib/owner';
import { ownerConfirm } from '@/lib/owner-confirm';
import {
  addDays,
  defaultLength,
  reason,
  suspendButton,
  suspendPath,
  UNDO_MS,
  untilFor,
  type Length,
  type ReasonCode,
} from '@/lib/owner-rules';

// The Suspend sheet (design 8.6) and Send a warning (8.7). The Terms ask for a warning first for most
// breaches, so the sheet suspends at once only for the reasons the Terms list, a breach the owner marks
// serious or repeated, or a warning whose day has passed; otherwise it sends a warning with its notice day.
// Identical in both apps.

export type SuspendStart = {
  personId: string;
  // Filled in when opened from a report or after removing something.
  code?: ReasonCode | null;
  length?: Length;
  // A line at the top, for what just happened (the law after a child-safety removal).
  notice?: string;
};

type Done = 'suspended' | 'changed' | 'lifted' | 'warned';

// "Until you lift it" doesn't fit a quarter of the sheet at 390 points, so it shows as "Until lifted".
const LENGTHS: { value: Length; label: string; accessibilityLabel?: string }[] = [
  { value: '1d', label: '1 day' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'lifted', label: 'Until lifted', accessibilityLabel: 'Until you lift it' },
];

type Form = {
  code: ReasonCode | null;
  words: string;
  wordsEdited: boolean;
  warning: string;
  warningEdited: boolean;
  note: string;
  // 'same': a change that keeps the suspension's end.
  length: Length | 'same';
  day: string | null;
  blockEmail: boolean;
  blockDevices: boolean;
  serious: boolean;
  giveDate: boolean;
  warnDay: string | null;
};

const suggested = (code: ReasonCode | null, kind: 'suspended' | 'warning') =>
  code ? curly(reason(code)?.[kind] ?? '') : '';

function startForm(person: Person, start: { code?: ReasonCode | null; length?: Length }): Form {
  const ban = person.ban;
  const code = start.code ?? ((ban?.reason_code as ReasonCode | undefined) || null);
  return {
    code,
    words: ban && !start.code ? curly(ban.reason) : suggested(code, 'suspended'),
    wordsEdited: !!ban && !start.code,
    warning: suggested(code, 'warning'),
    warningEdited: false,
    note: '',
    length: start.length ?? (ban ? (ban.permanent ? 'lifted' : 'same') : code ? defaultLength(code) : '7d'),
    day: null,
    blockEmail: true,
    blockDevices: true,
    serious: ban?.serious ?? false,
    giveDate: true,
    warnDay: null,
  };
}

// Loads the person when the sheet was opened without them (from a reel, a comment or a report).
function usePerson(id: string, given: Person | null | undefined) {
  const [loaded, setLoaded] = useState<{ id: string; person: Person | null; error: string | null }>({
    id,
    person: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (given) return;
    let live = true;
    ownerPerson(id).then(
      (person) => live && setLoaded({ id, person, error: null }),
      (e) => live && setLoaded({ id, person: null, error: ownerProblem(e) }),
    );
    return () => {
      live = false;
    };
  }, [given, id, attempt]);
  if (given) return { person: given, error: null, retry: () => {} };
  const mine = loaded.id === id ? loaded : { person: null, error: null };
  return { person: mine.person, error: mine.error, retry: () => setAttempt((n) => n + 1) };
}

export function SuspendSheet({
  start,
  person,
  onClose,
  onDone,
}: {
  start: SuspendStart | null;
  // The person when the page already has them.
  person?: Person | null;
  onClose: () => void;
  onDone?: (what: Done) => void;
}) {
  const { shown, key } = useShown(start);
  if (!shown) return null;
  return (
    <SuspendBody
      key={key}
      visible={!!start}
      start={shown}
      given={person?.id === shown.personId ? person : null}
      onClose={onClose}
      onDone={onDone}
    />
  );
}

function SuspendBody({
  visible,
  start,
  given,
  onClose,
  onDone,
}: {
  visible: boolean;
  start: SuspendStart;
  given: Person | null;
  onClose: () => void;
  onDone?: (what: Done) => void;
}) {
  const toast = useToast();
  const status = useAccountStatus();
  const contact = status.service?.contact?.trim() || status.contact?.trim() || null;
  const { person, error: loadError, retry } = usePerson(start.personId, given);
  const [form, setForm] = useState<Form | null>(null);
  if (person && !form) setForm(startForm(person, start));
  const [today] = useState(todaySA);
  const [now] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState<'end' | 'notice' | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const change = (patch: Partial<Form>) => {
    setError(null);
    setForm((f) => (f ? { ...f, ...patch } : f));
  };

  if (!person || !form) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Suspend">
        {loadError ? (
          <LoadProblem words="Couldn’t load this account. Check your connection." error={loadError} onRetry={retry} />
        ) : (
          <SkeletonRows count={4} />
        )}
      </Sheet>
    );
  }

  const name = person.name?.trim() || person.email || 'this account';
  const first = firstName(person.name ?? person.email);
  const changing = !!person.ban;
  const paying = person.plan === 'paying';
  const path = changing
    ? ({ kind: 'suspend', why: 'immediate' } as const)
    : form.code
      ? suspendPath(form.code, { today, serious: form.serious, paying, warningUntil: person.warning?.notice_until })
      : null;
  const noticeDay = path?.kind === 'warn' ? (form.warnDay ?? path.noticeDay) : null;

  const chooseReason = (code: ReasonCode) => {
    change({
      code,
      words: form.wordsEdited ? form.words : suggested(code, 'suspended'),
      warning: form.warningEdited ? form.warning : suggested(code, 'warning'),
      length: changing || form.length === 'date' ? form.length : defaultLength(code),
    });
  };

  // When it would end, for "What happens" and the preview.
  let until: string | null = null;
  let untilKnown = true;
  if (form.length === 'same') until = person.ban?.until ?? null;
  else if (form.length === 'date' && !form.day) untilKnown = false;
  else until = untilFor(form.length, now, form.day);

  async function suspend() {
    if (!form || !person || !form.code) return;
    const words = form.words.trim();
    if (words.length < 3) {
      haptic.error();
      setError('Write what they’ll see: a sentence or two about why.');
      return;
    }
    if (form.length === 'date' && !form.day) {
      haptic.error();
      setError('Pick a day.');
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('action', changing ? `Change ${first}’s suspension` : `Suspend ${first}`))) return;
    setBusy(true);
    setError(null);
    try {
      const end = form.length === 'same' ? (person.ban?.until ?? null) : untilFor(form.length, Date.now(), form.day);
      const reply = await ownerAction('ban', {
        person: person.id,
        until: end,
        reason_code: form.code,
        reason: words,
        note: form.note.trim() || null,
        block_devices: form.blockDevices,
        block_email: form.blockEmail,
        serious: form.serious,
      });
      haptic.success();
      onClose();
      onDone?.(changing ? 'changed' : 'suspended');
      if (reply.pending.length) toast(`${first} is suspended. Signing out didn’t finish.`);
      else if (changing) toast('Suspension changed');
      else {
        const personId = person.id;
        toast(`${first} is suspended and signed out.`, {
          duration: UNDO_MS,
          action: {
            label: 'Undo',
            onPress: () => {
              ownerAction('unban', { person: personId, note: 'Undone straight away' }).then(
                () => {
                  haptic.success();
                  toast('Suspension lifted');
                  onDone?.('lifted');
                },
                (e) => {
                  haptic.error();
                  toast(ownerProblem(e));
                },
              );
            },
          },
        });
      }
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  async function warn() {
    if (!form || !person || !noticeDay) return;
    const words = form.warning.trim();
    if (words.length < 10) {
      haptic.error();
      setError('Write the warning: a sentence or two about what to change.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await ownerWarn(person.id, words, noticeDay);
      haptic.success();
      onClose();
      onDone?.('warned');
      toast('Warning sent');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  const counts = [
    [person.content.reels, 'reel', 'reels'],
    [person.content.stories_live, 'story', 'stories'],
    [person.content.comments, 'comment', 'comments'],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  const content =
    counts.length > 1 ? `${counts.slice(0, -1).join(', ')} and ${counts[counts.length - 1]}` : counts[0] || null;
  const openReports = person.reports_against.filter((r) => r.status === 'open').length;
  const clients = person.trainer?.clients ?? 0;
  const masked = maskEmail(person.email);

  const footer = !path ? null : path.kind === 'suspend' ? (
    <>
      <ErrorText testID="suspend-error">{error}</ErrorText>
      <Button
        title={suspendButton(form.length === 'same' ? 'date' : form.length, changing, form.day)}
        variant="destructive"
        size="large"
        loading={busy}
        onPress={suspend}
        testID="suspend-confirm"
      />
      <Footnote style={{ textAlign: 'center' }}>You can change or lift it at any time.</Footnote>
    </>
  ) : (
    <>
      <ErrorText testID="suspend-error">{error}</ErrorText>
      <Button title="Send warning" size="large" loading={busy} onPress={warn} testID="warn-send" />
    </>
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={changing ? `Change ${first}’s suspension` : `Suspend ${name}`}
      footer={footer}>
      {start.notice ? <Notice tone="warning">{start.notice}</Notice> : null}
      <ReasonChips value={form.code} onChange={chooseReason} />

      {!path ? (
        <Footnote>Choose why first. Most reasons start with a warning, as the Terms ask.</Footnote>
      ) : path.kind === 'warn' ? (
        <>
          <Notice>
            {paying
              ? `The Terms ask for a warning first for this. ${first} pays for Voltrix Coach, so the notice is ${path.businessDays} business days.`
              : `The Terms ask for a warning first for this. ${first} gets ${path.businessDays} business days to put it right.`}
          </Notice>
          <TextField
            label="Warning"
            value={form.warning}
            onChangeText={(warning) => change({ warning, warningEdited: true })}
            multiline
            style={MULTILINE}
            maxLength={600}
            placeholder="What they need to change"
            testID="warn-words"
          />
          <DayRow
            label={'A suspension may follow\u00A0from'}
            day={noticeDay}
            onPress={() => setPicking('notice')}
            testID="warn-day"
          />
          <ToggleRow
            title="Serious or repeated breach"
            subtitle="Suspends at once. Only for a serious breach, or after a warning they ignored."
            value={form.serious}
            onChange={(serious) => change({ serious })}
            testID="suspend-serious"
          />
          <Footnote>{`${first} reads this in Messages from Voltrix.`}</Footnote>
        </>
      ) : (
        <>
          {path.why === 'warning_ran_out' ? (
            <Notice>{`The warning’s date has passed, so you can suspend ${first} now.`}</Notice>
          ) : null}
          {!changing && form.code && !reason(form.code)?.immediate ? (
            <ToggleRow
              title="Serious or repeated breach"
              subtitle="Suspends at once. Only for a serious breach, or after a warning they ignored."
              value={form.serious}
              onChange={(serious) => change({ serious })}
              testID="suspend-serious"
            />
          ) : null}

          <View style={{ gap: Spacing.two }}>
            <Text variant="footnote" tone="secondary">
              How long
            </Text>
            <Segmented
              options={LENGTHS}
              value={form.length as Length}
              onChange={(length) => change({ length, day: null })}
              testID="suspend-length"
            />
            <DayRow
              label={form.length === 'same' ? 'Ends' : 'Other end'}
              day={form.length === 'date' ? form.day : null}
              value={form.length === 'same' ? when(person.ban?.until) : form.length === 'date' ? undefined : 'Choose'}
              onPress={() => setPicking('end')}
              testID="suspend-other-end"
            />
          </View>

          <TextField
            label={`What ${first} will see`}
            value={form.words}
            onChangeText={(words) => change({ words, wordsEdited: true })}
            multiline
            style={MULTILINE}
            maxLength={500}
            placeholder="A sentence or two about why"
            testID="suspend-words"
          />
          <View style={{ gap: Spacing.two }}>
            <TextField
              label="Private note"
              optional
              value={form.note}
              onChangeText={(note) => change({ note })}
              multiline
              style={MULTILINE}
              maxLength={2000}
              testID="suspend-note"
            />
            <Footnote>Only you see this.</Footnote>
          </View>

          {changing ? null : (
            <>
              <ToggleRow
                title="Block their email address and number"
                subtitle={`${masked ? `${masked}. ` : ''}So they can’t sign up again.`}
                value={form.blockEmail}
                onChange={(blockEmail) => change({ blockEmail })}
                testID="suspend-block-email"
              />
              {person.devices.length ? (
                <ToggleRow
                  title={`Block the phones they used (${person.devices.length})`}
                  subtitle="So no new account can be made on them."
                  value={form.blockDevices}
                  onChange={(blockDevices) => change({ blockDevices })}
                  testID="suspend-block-devices"
                />
              ) : null}
            </>
          )}

          {contact ? null : (
            <Notice tone="warning">Add an appeal email in Controls, so people can ask you to look again.</Notice>
          )}

          <Card style={{ backgroundColor: Colors.tint, gap: Spacing.three }} testID="suspend-happens">
            <Text variant="label" tone="secondary">
              What happens
            </Text>
            <Happens icon="log-out-outline">Signed out of Voltrix Coach and Voltrix on every phone and browser</Happens>
            <Happens icon="time-outline">
              {!untilKnown
                ? 'Can’t use either app until the day you pick'
                : until
                  ? `Can’t use either app until ${when(until)}`
                  : 'Can’t use either app until you lift it'}
            </Happens>
            {content ? <Happens icon="eye-off-outline">{`Their ${content} are hidden`}</Happens> : null}
            {person.role === 'trainer' && !person.is_owner ? (
              <>
                <Happens icon="people-outline">
                  {clients > 0
                    ? `${clients} ${clients === 1 ? 'client' : 'clients'} can’t book them, and they leave the Trainers list`
                    : 'They leave the Trainers list'}
                </Happens>
                <Happens icon="calendar-outline">
                  Clients see “can’t take bookings in the app right now”, never why
                </Happens>
              </>
            ) : null}
            {openReports > 0 ? (
              <Happens icon="flag-outline">
                {`${openReports} open ${openReports === 1 ? 'report about them is' : 'reports about them are'} closed, and the people who reported are told`}
              </Happens>
            ) : null}
            <Happens icon="mail-outline">
              {contact ? `They see your words and how to ask you to look again (${contact})` : 'They see your words'}
            </Happens>
          </Card>

          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={`Preview what ${first} sees`}
              leading={<IconTile icon="eye-outline" />}
              onPress={() => {
                haptic.select();
                setPreviewing(true);
              }}
              compact
              last
              testID="suspend-preview"
            />
          </Group>
          <HoldPreview
            visible={previewing}
            onClose={() => setPreviewing(false)}
            contact={contact}
            ban={{
              permanent: !until,
              reason: form.words.trim() || null,
              reason_code: form.code,
              since: null,
              until: untilKnown ? until : null,
            }}
          />
        </>
      )}

      <DaySheet
        visible={picking === 'end'}
        title="Suspended until"
        from={addDays(today, 1)}
        to={addDays(today, 365 * 2)}
        value={form.length === 'date' ? form.day : null}
        onPick={(day) => change({ length: 'date', day })}
        onClose={() => setPicking(null)}
      />
      {path?.kind === 'warn' ? (
        <DaySheet
          visible={picking === 'notice'}
          title="A suspension may follow from"
          from={path.noticeDay}
          to={addDays(path.noticeDay, 365)}
          value={noticeDay}
          onPick={(warnDay) => change({ warnDay })}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </Sheet>
  );
}

// ---------- Send a warning ----------

export function WarnSheet({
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
  return <WarnBody key={key} visible={!!person} person={shown} onClose={onClose} onDone={onDone} />;
}

function WarnBody({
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
  const [today] = useState(todaySA);
  const path = suspendPath('other', { today, serious: false, paying: person.plan === 'paying' });
  const earliest = path.kind === 'warn' ? path.noticeDay : addDays(today, 14);
  const first = firstName(person.name ?? person.email);
  const [code, setCode] = useState<ReasonCode | null>(null);
  const [words, setWords] = useState('');
  const [edited, setEdited] = useState(false);
  const [giveDate, setGiveDate] = useState(true);
  const [day, setDay] = useState(earliest);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const text = words.trim();
    if (text.length < 10) {
      haptic.error();
      setError('Write the warning: a sentence or two about what to change.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await ownerWarn(person.id, text, giveDate ? day : null);
      haptic.success();
      onClose();
      onDone?.();
      toast('Warning sent');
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
      title={`Warn ${first}`}
      footer={
        <>
          <ErrorText testID="warn-error">{error}</ErrorText>
          <Button title="Send warning" size="large" loading={busy} onPress={send} testID="warn-send" />
        </>
      }>
      <ReasonChips
        value={code}
        onChange={(next) => {
          setCode(next);
          if (!edited) setWords(suggested(next, 'warning'));
          setError(null);
        }}
      />
      <TextField
        label="Warning"
        value={words}
        onChangeText={(text) => {
          setWords(text);
          setEdited(true);
          setError(null);
        }}
        multiline
        style={MULTILINE}
        maxLength={600}
        placeholder="What they need to change"
        testID="warn-words"
      />
      <ToggleRow
        title="Give a date"
        subtitle={giveDate ? undefined : 'The warning says a suspension may follow, without a date.'}
        value={giveDate}
        onChange={setGiveDate}
        testID="warn-give-date"
      />
      {giveDate ? (
        <DayRow
          label={'A suspension may follow\u00A0from'}
          day={day}
          onPress={() => setPicking(true)}
          testID="warn-day"
        />
      ) : null}
      <Footnote>{`${first} reads this in Messages from Voltrix.`}</Footnote>
      <DaySheet
        visible={picking}
        title="A suspension may follow from"
        from={earliest}
        to={addDays(earliest, 365)}
        value={day}
        onPick={setDay}
        onClose={() => setPicking(false)}
      />
    </Sheet>
  );
}
