import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { JoinCall } from '@/components/join-call';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  StatusPill,
  Text,
  type IconName,
  type StatusTone,
} from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { canCancel, personOf, yearOf } from '@/lib/book-times';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { timeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { refreshReminders } from '@/lib/reminders';
import {
  cancelMySession,
  endOf,
  ONLINE_LABEL,
  SESSION_STATUS,
  trainerFirst,
  trainerName,
  type Session,
} from '@/lib/sessions';

type StatusCode = 'cancelledByMe' | 'cancelled' | 'completed' | 'noShow' | 'unmarked' | 'bookedByMe' | 'booked';

// What the status row says, with its pill: the status row's code (client.booking.sheet.status) and the pill's key.
// A booked session that has ended waits for the trainer to mark it done or missed.
function statusOf(
  s: Session,
  ended: boolean,
): { icon: IconName; status: StatusCode; tone: StatusTone; pill: Key } {
  switch (s.status) {
    case 'cancelled':
      return {
        icon: 'close-circle-outline',
        status: s.cancelled_by_me ? 'cancelledByMe' : 'cancelled',
        tone: 'neutral',
        pill: SESSION_STATUS.cancelled,
      };
    case 'completed':
      return { icon: 'checkmark-circle-outline', status: 'completed', tone: 'success', pill: SESSION_STATUS.completed };
    case 'no_show':
      return { icon: 'remove-circle-outline', status: 'noShow', tone: 'neutral', pill: SESSION_STATUS.no_show };
    default:
      if (ended) {
        return { icon: 'time-outline', status: 'unmarked', tone: 'neutral', pill: 'client.booking.sheet.notMarked' };
      }
      return {
        icon: 'calendar-outline',
        status: s.booked_by_me ? 'bookedByMe' : 'booked',
        tone: 'neutral',
        pill: SESSION_STATUS.scheduled,
      };
  }
}

// One session, opened from a row in Plan › Sessions or Home: with whom, where, whether it repeats or
// uses a pack (never a price), and Cancel while the trainer allows it in the app; otherwise a message
// to the trainer. `onChanged` loads the list again after a cancel.
export function SessionSheet({
  session,
  onClose,
  onChanged,
}: {
  session: Session | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The last session shown stays while the sheet slides away.
  const [shown, setShown] = useState<Session | null>(session);
  if (session && session !== shown) {
    setShown(session);
    setError(null);
  }
  const picked = session ?? shown;
  if (!picked) return <Sheet visible={false} onClose={onClose} />;
  const s = picked;

  const start = new Date(s.starts_at);
  const name = trainerName(s);
  // The trainer in sentences: their first name, or "your trainer" when they have none.
  const first = trainerFirst(s);
  const nameArgs = { person: personOf(first), name: first };
  const ended = s.status === 'scheduled' && endOf(s) <= new Date();
  const status = statusOf(s, ended);
  const cancellable = canCancel(s);
  const until = s.cancel_until ? new Date(s.cancel_until) : null;
  const place = s.online ? t(ONLINE_LABEL) : s.location;

  function message() {
    onClose();
    router.push({ pathname: '/chat/[id]', params: { id: s.client_id, name, avatar: s.trainer_avatar ?? '' } });
  }

  async function cancel() {
    const sure = await confirm(
      t('client.booking.sheet.cancelTitle'),
      t('client.booking.sheet.cancelBody', nameArgs),
      t('client.booking.sheet.cancel'),
    );
    if (!sure) return;
    setBusy(true);
    setError(null);
    try {
      const now = await cancelMySession(s.id);
      haptic.success();
      toast(now ? t('client.booking.sheet.cancelled', nameArgs) : t('client.booking.sheet.cancelledAlready'));
      refreshReminders();
      onClose();
      onChanged();
    } catch (e) {
      haptic.warning();
      setError(plainError(e, t('client.booking.sheet.cancelFailed')));
      // The cut-off may have passed, or the trainer marked it meanwhile: show what is true now.
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={!!session}
      onClose={onClose}
      onClosed={() => setError(null)}
      title={t('client.booking.sheet.title', { start, year: yearOf(start), range: timeRange(start, endOf(s)) })}>
      <View testID="session-sheet" style={{ gap: Spacing.gutter }}>
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('client.booking.sheet.with', { person: personOf(s.trainer_name || s.business_name || ''), name })}
            titleLines={0}
            leading={
              // As wide as the icon tiles below, so the rows' lines start together.
              <View style={{ width: 36, alignItems: 'center' }}>
                <Avatar url={s.trainer_avatar} name={s.trainer_name || s.business_name || null} size={28} />
              </View>
            }
            compact
          />
          {place ? (
            <ListRow
              title={place}
              titleLines={2}
              leading={<IconTile icon={s.online ? 'videocam-outline' : 'location-outline'} />}
              compact
            />
          ) : null}
          {s.repeats ? (
            <ListRow title={t('client.booking.sheet.repeats')} titleLines={0} leading={<IconTile icon="repeat-outline" />} compact />
          ) : null}
          {s.on_pack ? (
            <ListRow title={t('client.booking.sheet.onPack')} titleLines={0} leading={<IconTile icon="albums-outline" />} compact />
          ) : null}
          <ListRow
            title={t('client.booking.sheet.status', { status: status.status, ...nameArgs })}
            titleLines={0}
            leading={<IconTile icon={status.icon} />}
            status={<StatusPill tone={status.tone} label={t(status.pill)} />}
            compact
            last
          />
        </Group>

        {cancellable && until ? (
          <View style={{ gap: Spacing.tight }}>
            <Text variant="footnote" tone="secondary">
              {t('client.booking.sheet.cancelUntil', { until, year: yearOf(until) })}
            </Text>
            <ErrorText>{error}</ErrorText>
            <JoinCall session={s} />
            <Button
              title={t('client.booking.sheet.cancel')}
              variant="destructive"
              onPress={cancel}
              loading={busy}
              testID="session-cancel"
            />
          </View>
        ) : (
          <View style={{ gap: Spacing.tight }}>
            {s.status === 'scheduled' && !ended ? (
              <Text variant="footnote" tone="secondary">
                {t('client.booking.sheet.toChange', nameArgs)}
              </Text>
            ) : null}
            <ErrorText>{error}</ErrorText>
            <JoinCall session={s} />
            <Button
              title={t('client.booking.sheet.message', nameArgs)}
              icon="chatbubble-outline"
              variant="secondary"
              onPress={message}
              testID="session-message"
            />
          </View>
        )}
      </View>
    </Sheet>
  );
}
