import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, IconTile, ListRow, Notice, Section, Text, TextField } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAccountStatus } from '@/lib/account-status';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { firstName, NOT_READY } from '@/lib/owner';
import { REPORT_REASONS } from '@/lib/owner-rules';
import { blockPerson, reportPost, type ReportReason } from '@/lib/posts';
import { reportComment } from '@/lib/social';
import { supabase } from '@/lib/supabase';
import { deviceZone } from '@/lib/zones';

// Reporting a story, reel or comment (report_content) or a person (report_person), with the Community
// Rules' reasons: the four urgent ones first, under "Someone may be in danger", then the rest, an optional
// note and Send report. Then thanks, Block, and for an urgent reason where to get help now, wherever the
// person is (design 8.15).
// One component for both: `ReportFlow` sits inside a sheet that is already open (the reel menu, the
// comment panel, a request), `ReportSheet` is its own sheet, and `PersonMenu` is the "..." of a chat, a
// call or a trainer's profile. Identical in both apps.

export type ReportTarget =
  | { kind: 'reel' | 'story' | 'comment'; id: string; personId: string; name: string }
  | { kind: 'person'; id: string; name: string };

const NOTE_MAX = 500;

// An older database without report_content takes the report as before, under the nearest of its six
// reasons (as report_content itself files it); the note can't go with it.
const OLDER_REASON: Record<string, ReportReason> = {
  spam: 'spam',
  scam: 'spam',
  nudity: 'nudity',
  intimate_image: 'nudity',
  threat: 'violence',
  hate: 'hate',
  harassment: 'bullying',
};

async function sendReport(target: ReportTarget, reason: string, note: string) {
  const p_note = note.trim() || null;
  if (target.kind === 'person') {
    const { error } = await supabase.rpc('report_person', { p_person: target.id, p_reason: reason, p_note });
    if (!error) return;
    throw error.code === 'PGRST202' ? new Error(NOT_READY) : error;
  }
  const kind = target.kind === 'comment' ? 'comment' : 'post';
  const { error } = await supabase.rpc('report_content', {
    p_kind: kind,
    p_target: target.id,
    p_reason: reason,
    p_note,
  });
  if (!error) return;
  if (error.code !== 'PGRST202') throw error;
  const older = OLDER_REASON[reason] ?? 'other';
  if (kind === 'post') await reportPost(target.id, older);
  else await reportComment(target.id, older);
}

const personOf = (target: ReportTarget) => (target.kind === 'person' ? target.id : target.personId);

export function ReportFlow({
  target,
  onCancel,
  onSent,
  onDone,
  onBlocked,
}: {
  target: ReportTarget;
  onCancel: () => void;
  // The report went in: a reported comment or post can leave the list at once.
  onSent?: (target: ReportTarget) => void;
  // Done on the thanks step.
  onDone: () => void;
  // Blocked from the thanks step. Without it, Block finishes like Done.
  onBlocked?: (personId: string) => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'choose' | 'thanks'>('choose');
  const [busy, setBusy] = useState<'send' | 'block' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const person = target.kind === 'person';
  const first = firstName(target.name);
  const reasons = REPORT_REASONS.filter((r) => (person ? r.person : r.content));
  const urgent = reasons.filter((r) => r.urgent);
  const others = reasons.filter((r) => !r.urgent);
  const chosenUrgent = urgent.some((r) => r.code === reason);
  // Voltrix is used worldwide: the local emergency number first, and South Africa's numbers only on a phone
  // set to South African time.
  const inSouthAfrica = deviceZone() === 'Africa/Johannesburg';
  const title = person ? `Report ${first}` : `Report this ${target.kind}`;

  async function send() {
    if (!reason || busy) return;
    setBusy('send');
    setError(null);
    try {
      await sendReport(target, reason, note);
    } catch (e) {
      haptic.error();
      setError(plainError(e, 'Your report didn’t send. Check your connection and try again.'));
      setBusy(null);
      return;
    }
    haptic.success();
    setBusy(null);
    setStep('thanks');
    onSent?.(target);
  }

  async function block() {
    if (busy) return;
    haptic.warning();
    const sure = await confirm(
      `Block ${first}?`,
      `You won’t see each other’s stories, reels or comments. ${first} won’t be told. You can unblock them in Settings.`,
      'Block',
    );
    if (!sure) return;
    setBusy('block');
    setError(null);
    try {
      await blockPerson(personOf(target));
    } catch (e) {
      haptic.error();
      setError(plainError(e));
      setBusy(null);
      return;
    }
    haptic.success();
    setBusy(null);
    toast(`${first} is blocked`);
    if (onBlocked) onBlocked(personOf(target));
    else onDone();
  }

  if (step === 'thanks') {
    return (
      <View style={{ gap: Spacing.three }} testID="report-thanks">
        <View style={{ gap: Spacing.tight, alignItems: 'center', paddingTop: Spacing.two }}>
          <Ionicons name="checkmark-circle" size={44} color={Colors.success} />
          <Text variant="headline" accessibilityRole="header" style={{ textAlign: 'center' }}>
            Thanks for telling us
          </Text>
          <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            We look first at reports about children, self-harm, intimate images and threats.
            {person ? '' : ` You won’t see this ${target.kind} again.`}
          </Text>
        </View>
        {chosenUrgent ? (
          <Notice onCard>
            {`If someone is in danger right now, call your local emergency number.${
              inSouthAfrica ? ' In South Africa, call 10111 or 112.' : ''
            }`}
          </Notice>
        ) : null}
        {reason === 'self_harm' ? (
          <Notice
            onCard
            action={{
              label: 'Find a helpline',
              onPress: () => Linking.openURL('https://findahelpline.com').catch(() => {}),
              testID: 'report-helpline',
            }}>
            {`If it’s you, or you’re worried about someone, you can find a free, confidential helpline in your country at findahelpline.com.${
              inSouthAfrica
                ? ' In South Africa, SADAG’s Suicide Crisis Helpline is free on 0800 567 567, any time.'
                : ''
            }`}
          </Notice>
        ) : null}
        <ErrorText>{error}</ErrorText>
        <View style={{ gap: Spacing.tight }}>
          <Button title="Done" onPress={onDone} disabled={!!busy} testID="report-done" />
          <Button
            title={`Block ${first}`}
            variant="secondary"
            onPress={block}
            loading={busy === 'block'}
            disabled={!!busy}
            testID="report-block"
          />
        </View>
      </View>
    );
  }

  const row = (r: (typeof reasons)[number], i: number, count: number) => {
    const chosen = r.code === reason;
    return (
      <ListRow
        key={r.code}
        title={r.label}
        titleLines={2}
        trailing={chosen ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
        chevron={false}
        compact
        accessibilityLabel={r.label}
        accessibilityState={{ selected: chosen }}
        onPress={() => {
          haptic.select();
          setReason(r.code);
          setError(null);
        }}
        last={i === count - 1}
        testID={`report-reason-${r.code}`}
      />
    );
  };

  return (
    <View style={{ gap: Spacing.four }} testID="report-choose">
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Section title="Someone may be in danger">
        <Group style={{ backgroundColor: Colors.tint }}>{urgent.map((r, i) => row(r, i, urgent.length))}</Group>
      </Section>
      <Section title="Something else wrong">
        <Group style={{ backgroundColor: Colors.tint }}>{others.map((r, i) => row(r, i, others.length))}</Group>
      </Section>
      <TextField
        label="What happened?"
        optional
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        multiline
        placeholder="Tell us what happened, in your own words."
        style={{ minHeight: 96, textAlignVertical: 'top', paddingTop: Spacing.tight }}
        testID="report-note"
      />
      <Text variant="footnote" tone="secondary">
        {person ? `${first} won’t know who reported them.` : `${first} won’t know who reported it.`}
      </Text>
      <ErrorText testID="report-error">{error}</ErrorText>
      <View style={{ gap: Spacing.tight }}>
        <Button
          title="Send report"
          onPress={send}
          loading={busy === 'send'}
          disabled={!reason || !!busy}
          testID="report-send"
        />
        <Button title="Cancel" variant="ghost" onPress={onCancel} disabled={!!busy} />
      </View>
    </View>
  );
}

// A fresh report each time the sheet opens.
function useOpenCount(open: boolean) {
  const [state, setState] = useState({ open, count: open ? 1 : 0 });
  if (open !== state.open) setState({ open, count: open ? state.count + 1 : state.count });
  return state.count;
}

export function ReportSheet({
  target,
  onClose,
  onSent,
  onBlocked,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  onSent?: (target: ReportTarget) => void;
  onBlocked?: (personId: string) => void;
}) {
  // Keeps the report on screen while the sheet slides away.
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const shown = target ?? last;
  const opened = useOpenCount(!!target);
  return (
    <Sheet visible={!!target} onClose={onClose}>
      {shown ? (
        <ReportFlow
          key={`${opened}-${shown.kind}-${shown.id}`}
          target={shown}
          onCancel={onClose}
          onDone={onClose}
          onSent={onSent}
          onBlocked={
            onBlocked
              ? (id) => {
                  onBlocked(id);
                  onClose();
                }
              : undefined
          }
        />
      ) : null}
    </Sheet>
  );
}

// The "..." of a chat, a call or a trainer's profile: Report, and for the owner a way into the Owner
// centre's page for this person.
export function PersonMenu({
  person,
  onClose,
  onBlocked,
}: {
  person: { id: string; name: string } | null;
  onClose: () => void;
  onBlocked?: (personId: string) => void;
}) {
  const { owner } = useAccountStatus();
  const [last, setLast] = useState(person);
  if (person && person !== last) setLast(person);
  const shown = person ?? last;
  const opened = useOpenCount(!!person);
  const [step, setStep] = useState<{ opened: number; report: boolean }>({ opened, report: false });
  const reporting = step.opened === opened && step.report;
  const first = firstName(shown?.name);

  return (
    <Sheet visible={!!person} onClose={onClose} title={reporting || !shown ? undefined : shown.name}>
      {shown && reporting ? (
        <ReportFlow
          key={`${opened}-${shown.id}`}
          target={{ kind: 'person', id: shown.id, name: shown.name }}
          onCancel={onClose}
          onDone={onClose}
          onBlocked={
            onBlocked
              ? (id) => {
                  onBlocked(id);
                  onClose();
                }
              : undefined
          }
        />
      ) : shown ? (
        <>
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={`Report ${first}`}
              titleTone="danger"
              leading={<IconTile icon="flag-outline" color={Colors.danger} />}
              chevron={false}
              compact
              onPress={() => {
                haptic.select();
                setStep({ opened, report: true });
              }}
              last={!owner}
              testID="person-menu-report"
            />
            {owner ? (
              <ListRow
                title="Open in Owner centre"
                leading={<IconTile icon="shield-outline" />}
                compact
                onPress={() => {
                  onClose();
                  router.push({ pathname: '/owner/person/[id]', params: { id: shown.id } });
                }}
                last
                testID="person-menu-owner"
              />
            ) : null}
          </Group>
          <Button title="Cancel" variant="ghost" onPress={onClose} />
        </>
      ) : null}
    </Sheet>
  );
}
