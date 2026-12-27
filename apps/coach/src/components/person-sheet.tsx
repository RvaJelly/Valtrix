import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { openOutside } from '@/components/invite-sheet';
import { ReportFlow } from '@/components/report-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Card, ErrorText, Group, IconTile, ListRow, Text, TextLink, Toggle } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { settledRefusal } from '@/lib/clients';
import { plainError } from '@/lib/errors';
import { dayOffset } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { answeredOne, answerPerson, type PersonRequest } from '@/lib/requests';
import { addFailure } from '@/lib/save-error';
import { supabase } from '@/lib/supabase';
import { waChat, waNumber } from '@/lib/whatsapp';

// Whether the person has a name, for the sentences about them (the no-name case is its own branch, design-worldwide
// 7.8).
type Who = 'named' | 'unknown';
const whoOf = (name: string | null): Who => (name ? 'named' : 'unknown');

// A client row made more than a minute ago: one the database brought back rather than made.
function madeBeforeThisMinute(createdAt: string): boolean {
  return Date.now() - Date.parse(createdAt) > 60_000;
}

// Someone declined can ask again after this many days (the database's rule).
const ASK_AGAIN_DAYS = 30;

// How long ago they asked, for "Asked …": less than a minute, more than a week (a date), or in between (relative).
function askedAge(at: Date, now = new Date()): 'now' | 'day' | 'recent' {
  if (!(now.getTime() - at.getTime() >= 60_000)) return 'now';
  return dayOffset(at, now) <= -7 ? 'day' : 'recent';
}

// Someone asking to train with the trainer: who, their note, what accepting means, then Accept or
// Decline (with the choice to block them). `gone` turns it off when the request was settled while
// open.
export function PersonSheet({
  request,
  onClose,
  onAnswered,
  gone,
}: {
  request: PersonRequest | null;
  onClose: () => void;
  // The opener reloads (after an answer, or a refusal that settled it).
  onAnswered: () => void;
  gone?: boolean;
}) {
  const toast = useToast();
  const { profile } = useAuth();
  const [shown, setShown] = useState(request);
  const [step, setStep] = useState<'look' | 'decline' | 'report'>('look');
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  // Fresh each time it opens, or opens on another person.
  const [wasOpen, setWasOpen] = useState(!!request);
  if (!!request !== wasOpen) setWasOpen(!!request);
  if (request && (request.id !== shown?.id || !wasOpen)) {
    setShown(request);
    setStep('look');
    setBlock(false);
    setBusy(null);
    setError(null);
    setSettled(false);
  }
  const r = request ?? shown;
  if (!r) return <Sheet visible={false} onClose={onClose} />;

  // Their name, or none: a sentence about someone with no name has its own words (design-worldwide 7.8).
  const fullName = r.full_name?.trim() || null;
  const name = fullName ?? t('coach.clients.person.someone');
  const first = fullName ? fullName.split(/\s+/)[0] : '';
  const who = { who: whoOf(fullName), first };
  const off = settled || !!gone || r.status !== 'pending';
  const number = waNumber(r.phone, profile?.country ?? 'ZA');

  // A refusal: its sentence shows, and one that means the request isn't waiting any more (by its key) turns the
  // buttons off.
  function refused(e: unknown, words: string) {
    haptic.warning();
    if (settledRefusal(e)) {
      setSettled(true);
      onAnswered();
    }
    setError(words);
  }

  async function accept() {
    if (!r || busy) return;
    setBusy('accept');
    setError(null);
    let clientId: string | null;
    try {
      clientId = await answerPerson(r.id, true);
    } catch (e) {
      setBusy(null);
      return refused(e, await addFailure(e));
    }
    answeredOne();
    // A row older than this minute means the person trained with this trainer before (or had an
    // invite waiting): the database brought it back with its history.
    let back = false;
    if (clientId) {
      const { data } = await supabase.from('clients').select('created_at').eq('id', clientId).maybeSingle();
      back = !!data && madeBeforeThisMinute((data as { created_at: string }).created_at);
    }
    haptic.success();
    toast(t(back ? 'coach.clients.person.acceptedBack' : 'coach.clients.person.accepted', who));
    setBusy(null);
    onAnswered();
    onClose();
    if (clientId) router.push({ pathname: '/clients/[id]', params: { id: clientId } });
  }

  async function decline() {
    if (!r || busy) return;
    setBusy('decline');
    setError(null);
    try {
      await answerPerson(r.id, false, block);
    } catch (e) {
      setBusy(null);
      return refused(e, plainError(e, t('coach.clients.person.answerFailed')));
    }
    answeredOne();
    haptic.select();
    toast(t('coach.clients.person.declined'));
    setBusy(null);
    onAnswered();
    onClose();
  }

  if (step === 'report') {
    return (
      <Sheet visible={!!request} onClose={onClose}>
        <ReportFlow
          target={{ kind: 'person', id: r.user_id, name }}
          onCancel={() => setStep('look')}
          onDone={onClose}
          onBlocked={() => {
            // Blocking settles the request (the database declines it), so the list reloads.
            onAnswered();
            onClose();
          }}
        />
      </Sheet>
    );
  }

  if (step === 'decline') {
    return (
      <Sheet visible={!!request} onClose={onClose} title={t('coach.clients.person.declineTitle', who)}>
        <Text variant="callout" tone="secondary">
          {t('coach.clients.person.askAgain', { ...who, days: ASK_AGAIN_DAYS })}
        </Text>
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('coach.clients.person.block', who)}
            subtitle={block ? t('coach.clients.person.blockMeans') : undefined}
            titleLines={0}
            subtitleLines={0}
            trailing={
              <Toggle
                accessibilityLabel={t('coach.clients.person.block', who)}
                value={block}
                onValueChange={setBlock}
                disabled={!!busy}
                testID="person-block"
              />
            }
            compact
            last
          />
        </Group>
        <ErrorText testID="person-error">{error}</ErrorText>
        <View style={{ gap: Spacing.tight }}>
          <Button
            title={t('coach.clients.person.decline')}
            variant="destructive"
            onPress={decline}
            loading={busy === 'decline'}
            disabled={off}
            testID="person-decline-confirm"
          />
          <Button title={t('coach.clients.person.back')} variant="ghost" onPress={() => setStep('look')} disabled={!!busy} />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet visible={!!request} onClose={onClose} title={name}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
        <Avatar url={r.avatar_url} name={fullName} size={64} />
        <View style={{ flex: 1, gap: Spacing.one }}>
          <Text variant="headline">{t('coach.clients.person.wants')}</Text>
          <Text variant="footnote" tone="secondary">
            {t('coach.clients.person.asked', { age: askedAge(new Date(r.created_at)), when: new Date(r.created_at) })}
          </Text>
        </View>
      </View>
      {r.note ? (
        // A tinted card, so the note stands apart on the sheet in both themes.
        <Card style={{ backgroundColor: Colors.tint }}>
          <Text variant="callout">{t('coach.clients.person.note', { note: r.note })}</Text>
        </Card>
      ) : null}
      {/* Their number only while the request waits: once it is withdrawn or declined it's gone. */}
      {r.phone && !off ? (
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t(number ? 'coach.clients.person.whatsApp' : 'coach.clients.person.call', { phone: r.phone })}
            titleLines={0}
            leading={<IconTile icon={number ? 'logo-whatsapp' : 'call-outline'} />}
            onPress={() => openOutside(number ? waChat(number) : `tel:${r.phone!.replace(/[^\d+]/g, '')}`)}
            compact
            last
          />
        </Group>
      ) : null}
      <View style={{ gap: Spacing.two }}>
        <Text variant="callout">
          {t('coach.clients.person.accepting', who)}
        </Text>
        <Text variant="footnote" tone="secondary">
          {t('coach.clients.person.agreed', who)}
        </Text>
      </View>
      {gone ? (
        <Text variant="footnote" tone="secondary">
          {t('coach.clients.person.gone')}
        </Text>
      ) : null}
      <ErrorText testID="person-error">{error}</ErrorText>
      <View style={{ gap: Spacing.tight }}>
        <Button
          title={t('coach.clients.person.accept', who)}
          onPress={accept}
          loading={busy === 'accept'}
          disabled={off || (!!busy && busy !== 'accept')}
          testID="person-accept"
        />
        <Button
          title={t('coach.clients.person.decline')}
          variant="secondary"
          onPress={() => {
            setError(null);
            setStep('decline');
          }}
          disabled={off || !!busy}
          testID="person-decline"
        />
      </View>
      <TextLink label={t('coach.clients.person.report', who)} onPress={() => setStep('report')} testID="person-report" />
    </Sheet>
  );
}
