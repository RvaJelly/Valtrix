import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Notice, Text } from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { askedAge, firstOf, personOf, yearOf } from '@/lib/book-times';
import { withdrawTime, type MyTimeRequest } from '@/lib/booking';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { timeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';

// A time the person asked their trainer for, still waiting for an answer: the day and time, their
// note, when they asked, and Withdraw. A time that passed before the trainer answered reads Expired.
export function WaitingSheet({
  request,
  onClose,
  onChanged,
}: {
  request: MyTimeRequest | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The trainer answered while the sheet was open.
  const [answered, setAnswered] = useState(false);
  const [shown, setShown] = useState<MyTimeRequest | null>(request);
  if (request && request !== shown) {
    setShown(request);
    setError(null);
    setAnswered(false);
  }
  const picked = request ?? shown;
  if (!picked) return <Sheet visible={false} onClose={onClose} />;
  const r = picked;

  // The trainer in sentences: their first name, or "your trainer" when they have none.
  const first = firstOf(r, '');
  const nameArgs = { person: personOf(first), name: first };
  const start = new Date(r.starts_at);
  const end = new Date(start.getTime() + r.duration_minutes * 60_000);
  const expired = r.status === 'expired';
  const declined = r.status === 'declined';
  // Answered or withdrawn meanwhile (the list loaded again while the sheet was open).
  const settled = answered || (r.status !== 'pending' && !expired && !declined);

  // Asked first, as every other withdraw and cancel is: a stray tap shouldn't give the time away.
  async function withdraw() {
    if (busy) return;
    const sure = await confirm(
      t('client.booking.waiting.withdrawTitle'),
      t('client.booking.waiting.withdrawBody', nameArgs),
      t('client.booking.waiting.withdrawConfirm'),
    );
    if (!sure) return;
    setBusy(true);
    setError(null);
    try {
      if (await withdrawTime(r.id)) {
        toast(t('client.booking.waiting.withdrawn'));
        onClose();
      } else setAnswered(true);
      onChanged();
    } catch (e) {
      haptic.warning();
      setError(plainError(e, t('client.booking.waiting.withdrawFailed')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={!!request}
      onClose={onClose}
      title={t('client.booking.waiting.title', { state: expired ? 'expired' : declined ? 'declined' : 'waiting', ...nameArgs })}>
      <View testID="waiting-sheet" style={{ gap: Spacing.gutter }}>
        <View style={{ gap: Spacing.one }}>
          <Text variant="headline" style={Tabular}>
            {t('client.booking.waiting.when', {
              start,
              year: yearOf(start),
              range: timeRange(start, end),
            })}
          </Text>
          <Text variant="footnote" tone="secondary">
            {t('client.booking.waiting.asked', { age: askedAge(new Date(r.created_at)), when: new Date(r.created_at) })}
          </Text>
        </View>
        {r.note ? (
          <View style={styles.quote}>
            <Text variant="callout" tone="secondary">
              {t('client.booking.waiting.note', { note: r.note })}
            </Text>
          </View>
        ) : null}
        {settled ? (
          <Notice onCard>
            {t('client.booking.waiting.settled', { state: r.status === 'withdrawn' ? 'withdrawn' : 'answered', ...nameArgs })}
          </Notice>
        ) : expired || declined ? (
          <Text variant="footnote" tone="secondary">
            {t('client.booking.waiting.closed', { state: expired ? 'expired' : 'declined', ...nameArgs })}
          </Text>
        ) : (
          <Text variant="footnote" tone="secondary">
            {t('client.booking.waiting.approves', nameArgs)}
          </Text>
        )}
        <ErrorText>{error}</ErrorText>
        {expired || declined ? (
          <Button
            title={t('client.booking.waiting.bookAnother')}
            variant="secondary"
            icon="calendar-outline"
            onPress={() => {
              onClose();
              router.push({ pathname: '/book', params: { trainer: r.trainer_id } });
            }}
          />
        ) : settled ? null : (
          <Button
            title={t('client.booking.waiting.withdraw')}
            variant="destructive"
            onPress={withdraw}
            loading={busy}
            testID="waiting-withdraw"
          />
        )}
      </View>
    </Sheet>
  );
}

const styles = themed(() => ({
  quote: {
    paddingStart: Spacing.tight,
    borderStartWidth: 2,
    borderStartColor: Colors.borderStrong,
  },
}));
