import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, IconTile, ListRow, Notice, Section, Text, TextField } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useAccountStatus } from '@/lib/account-status';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { firstName } from '@/lib/owner';
import { REPORT_REASONS } from '@/lib/owner-rules';
import { blockPerson, reportPost, type ReportReason } from '@/lib/posts';
import { reasonLabel, reportComment, SocialError, whoOf } from '@/lib/social';
import { supabase } from '@/lib/supabase';
import { deviceZone } from '@/lib/zones';

// Reporting a story, reel or comment (report_content) or a person (report_person), with the Community
// Rules' reasons: the four urgent ones first, under "Someone may be in danger", then the rest, an optional
// note and Send report. Then thanks, Block, and for an urgent reason where to get help now, wherever the
// person is (design 8.15).
// One component for both: `ReportFlow` sits inside a sheet that is already open (the reel menu, the
// comment panel, a request), `ReportSheet` is its own sheet, and `PersonMenu` is the "..." of a chat, a
// call or a trainer's profile. Identical in both apps.
//
// A sentence about the person selects on who they are (lib/social.ts whoOf): their first name, the server's stand-in
// for a trainer or client without a name (a chat's or a call's name field), or no name, so each case is a whole
// sentence. Posts and comments pass their author's name as it is, empty when there is none.

export type ReportTarget =
  | { kind: 'reel' | 'story' | 'comment'; id: string; personId: string; name: string }
  | { kind: 'person'; id: string; name: string };

const NOTE_MAX = 500;

// Where to get help now (design 8.15): South Africa's numbers on a phone set to South African time.
const SA_POLICE = '10111';
const SA_EMERGENCY = '112';
const SA_SUICIDE_LINE = '0800 567 567';
// i18n-ignore: a web address, shown as it is
const HELPLINE_SITE = 'findahelpline.com';
const HELPLINE_URL = 'https://findahelpline.com';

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
    throw error.code === 'PGRST202' ? new SocialError('shared.social.report.notReady') : error;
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
  const who = whoOf(target.name, person);
  const named = { who, name: who === 'named' ? firstName(target.name) : '' };
  const reasons = REPORT_REASONS.filter((r) => (person ? r.person : r.content));
  const urgent = reasons.filter((r) => r.urgent);
  const others = reasons.filter((r) => !r.urgent);
  const chosenUrgent = urgent.some((r) => r.code === reason);
  // Voltrix is used worldwide: the local emergency number first, and South Africa's numbers only on a phone
  // set to South African time.
  const inSouthAfrica = deviceZone() === 'Africa/Johannesburg';
  const title =
    target.kind === 'person'
      ? t('shared.social.report.titlePerson', named)
      : t('shared.social.report.titleContent', { kind: target.kind });

  async function send() {
    if (!reason || busy) return;
    setBusy('send');
    setError(null);
    try {
      await sendReport(target, reason, note);
    } catch (e) {
      haptic.error();
      setError(e instanceof SocialError ? t(e.key) : plainError(e, t('shared.social.report.sendFailed')));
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
      t('shared.social.block.title', named),
      t('shared.social.block.message', named),
      t('shared.social.block.confirm'),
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
    toast(t('shared.social.block.done', named));
    if (onBlocked) onBlocked(personOf(target));
    else onDone();
  }

  if (step === 'thanks') {
    return (
      <View style={{ gap: Spacing.three }} testID="report-thanks">
        <View style={{ gap: Spacing.tight, alignItems: 'center', paddingTop: Spacing.two }}>
          <Ionicons name="checkmark-circle" size={44} color={Colors.success} />
          <Text variant="headline" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {t('shared.social.report.thanks.title')}
          </Text>
          <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            {t('shared.social.report.thanks.message', { kind: target.kind })}
          </Text>
        </View>
        {chosenUrgent ? (
          <Notice onCard>
            {t('shared.social.report.emergency', {
              place: inSouthAfrica ? 'southAfrica' : 'elsewhere',
              police: SA_POLICE,
              emergency: SA_EMERGENCY,
            })}
          </Notice>
        ) : null}
        {reason === 'self_harm' ? (
          <Notice
            onCard
            // The button goes under the words when its label doesn't fit beside them.
            style={{ flexWrap: 'wrap' }}
            action={{
              label: t('shared.social.report.findHelpline'),
              onPress: () => Linking.openURL(HELPLINE_URL).catch(() => {}),
              testID: 'report-helpline',
            }}>
            {t('shared.social.report.helpline', {
              place: inSouthAfrica ? 'southAfrica' : 'elsewhere',
              site: HELPLINE_SITE,
              phone: SA_SUICIDE_LINE,
            })}
          </Notice>
        ) : null}
        <ErrorText>{error}</ErrorText>
        <View style={{ gap: Spacing.tight }}>
          <Button title={t('shared.social.done')} onPress={onDone} disabled={!!busy} testID="report-done" />
          <Button
            title={t('shared.social.block.row', named)}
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
    const label = reasonLabel(r);
    return (
      <ListRow
        key={r.code}
        title={label}
        // A reason is never cut, in any language.
        titleLines={0}
        trailing={chosen ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
        chevron={false}
        compact
        accessibilityLabel={label}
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
      <Section title={t('shared.social.report.urgent')}>
        <Group style={{ backgroundColor: Colors.tint }}>{urgent.map((r, i) => row(r, i, urgent.length))}</Group>
      </Section>
      <Section title={t('shared.social.report.others')}>
        <Group style={{ backgroundColor: Colors.tint }}>{others.map((r, i) => row(r, i, others.length))}</Group>
      </Section>
      <TextField
        label={t('shared.social.report.note.label')}
        optional
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        multiline
        placeholder={t('shared.social.report.note.placeholder')}
        style={{ minHeight: 96, textAlignVertical: 'top', paddingTop: Spacing.tight }}
        testID="report-note"
      />
      <Text variant="footnote" tone="secondary">
        {person
          ? t('shared.social.report.anonymousPerson', named)
          : t('shared.social.report.anonymousContent', { who: whoOf(target.name), name: named.name })}
      </Text>
      <ErrorText testID="report-error">{error}</ErrorText>
      <View style={{ gap: Spacing.tight }}>
        <Button
          title={t('shared.social.report.send')}
          onPress={send}
          loading={busy === 'send'}
          disabled={!reason || !!busy}
          testID="report-send"
        />
        <Button title={t('shared.social.cancel')} variant="ghost" onPress={onCancel} disabled={!!busy} />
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
  const who = whoOf(shown?.name, true);
  const named = { who, name: who === 'named' ? firstName(shown?.name) : '' };
  const title =
    who === 'trainer'
      ? t('shared.social.person.yourTrainer')
      : who === 'client'
        ? t('shared.social.person.client')
        : shown?.name;

  return (
    <Sheet visible={!!person} onClose={onClose} title={reporting || !shown ? undefined : title}>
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
              title={t('shared.social.person.report', named)}
              titleLines={0}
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
                title={t('shared.social.owner.open')}
                titleLines={0}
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
          <Button title={t('shared.social.cancel')} variant="ghost" onPress={onClose} />
        </>
      ) : null}
    </Sheet>
  );
}
