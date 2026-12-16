import { useState } from 'react';

import { Avatar } from '@/components/avatar';
import type { RequestOpening } from '@/components/request-sheet';
import { RowWithAction } from '@/components/row-action';
import { useToast } from '@/components/toast';
import { Button, ListRow, Text } from '@/components/ui';
import { t } from '@/i18n';
import { fullName } from '@/lib/clients';
import { timeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { askForPush } from '@/lib/push';
import { refreshReminders } from '@/lib/reminders';
import {
  answeredOne,
  answerTime,
  askedAge,
  isBusy,
  isSettled,
  type PersonRequest,
  type TimeRequest,
} from '@/lib/requests';
import { addFailure } from '@/lib/save-error';
import { whoOf } from '@/lib/update-words';

// "17:30–18:30": the span of time a client asked for, for the sentences that write it after its day. The times
// never break apart over two lines (word joiners round the dash).
export function askedRange(r: TimeRequest) {
  const start = new Date(r.starts_at);
  const end = new Date(start.getTime() + r.duration_minutes * 60_000);
  return timeRange(start, end).replace('–', '⁠–⁠');
}

// A client asking for a time, with Approve at the end as its own button. The row opens the request
// sheet; an Approve the database turns away (the time filled since, or the request settled) opens
// it too, with the reason, so the trainer decides there.
export function TimeRequestRow({
  request,
  last,
  onOpen,
  onApproved,
}: {
  request: TimeRequest;
  last?: boolean;
  onOpen: (request: TimeRequest, opening?: RequestOpening) => void;
  onApproved: (id: string) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const name = fullName(request);
  const first = request.first_name;
  const start = new Date(request.starts_at);
  const range = askedRange(request);
  const clashes = request.clashes ? 'yes' : 'no';

  async function approve() {
    if (busy) return;
    setBusy(true);
    try {
      await answerTime(request.id, true);
      answeredOne();
      askForPush('answered');
      haptic.success();
      toast(t('coach.home.request.booked', { first, day: start }));
      refreshReminders();
      setBusy(false);
      onApproved(request.id);
    } catch (e) {
      haptic.warning();
      const opening: RequestOpening = isBusy(e)
        ? { busy: true }
        : { error: await addFailure(e), settled: isSettled(e) };
      setBusy(false);
      onOpen(request, opening);
    }
  }

  return (
    <RowWithAction
      title={name}
      titleLines={2}
      subtitle={
        <Text variant="footnote" tone="secondary">
          {t('coach.home.request.asks', { day: start, range, clashes })}
        </Text>
      }
      leading={<Avatar name={name} size={40} />}
      onPress={() => onOpen(request)}
      accessibilityLabel={t('coach.home.request.asksSpoken', { name, day: start, range, clashes })}
      accessibilityHint={t('coach.home.request.hint')}
      testID={`request-row-${request.id}`}
      last={last}
      action={
        <Button
          title={t('coach.home.request.approve')}
          variant="secondary"
          size="small"
          oneLine
          onPress={approve}
          loading={busy}
          accessibilityLabel={t('coach.home.request.approveSpoken', { first, day: start })}
          testID={`home-approve-${request.id}`}
        />
      }
    />
  );
}

// Someone asking to train with the trainer. No Accept here: accepting links a person, so the
// trainer looks at the person sheet first.
export function PersonRequestRow({
  request,
  last,
  now,
  onOpen,
}: {
  request: PersonRequest;
  last?: boolean;
  now: number;
  onOpen: (request: PersonRequest) => void;
}) {
  const given = request.full_name?.trim() || '';
  const name = given || t('coach.home.person.someone');
  // "Asked to train 13 hours ago", in the same words as the person sheet's "Asked 13 hours ago".
  const when = new Date(request.created_at);
  const age = askedAge(request.created_at, now);
  return (
    <ListRow
      title={name}
      titleLines={2}
      subtitle={
        <Text variant="footnote" tone="secondary">
          {t('coach.home.person.askedToTrain', { age, when })}
        </Text>
      }
      leading={<Avatar url={request.avatar_url} name={name} size={40} />}
      onPress={() => onOpen(request)}
      accessibilityLabel={t('coach.home.person.wantsSpoken', { who: whoOf(given), name: given, age, when })}
      testID={`person-row-${request.id}`}
      last={last}
    />
  );
}
