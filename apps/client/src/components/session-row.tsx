import { View } from 'react-native';

import { JoinCall } from '@/components/join-call';
import { Divider, Group, ListRow, StatusPill, Text, type StatusTone } from '@/components/ui';
import { Colors, Spacing, Tabular } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { timeRange, unitText, weekdayShort } from '@/lib/format';
import { personOf, yearOf } from '@/lib/book-times';
import { Ionicons } from '@/lib/ionicons';
import { endOf, SESSION_STATUS, trainerFirst, type Session, type SessionStatus } from '@/lib/sessions';

// The months as codes, for the month under a day.
const MONTH_CODES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const;

// The status as the spoken label's code (said once the session is no longer booked, unless cancelled, which the
// label says with who cancelled it).
const STATUS_CODES = {
  scheduled: 'none',
  completed: 'completed',
  cancelled: 'none',
  no_show: 'noShow',
} as const satisfies Record<SessionStatus, string>;

const PILLS: Partial<Record<SessionStatus, StatusTone>> = {
  completed: 'success',
  cancelled: 'neutral',
  no_show: 'neutral',
};

// One session in a list. With `showDay` a date block (MON / 12) leads the row, and with `showMonth`
// the month under it (a list with no month headers); otherwise the time does. The trainer's name shows
// when `showTrainer` (the client may have several). A cancelled one says who cancelled it.
// `card` stands on its own; `grouped` is a row inside a Group (`last` drops its hairline).
// `muted` quietens a past session. With `join`, an online session's "Join video call" shows
// under its row, inside the group, while the call is open. With `onPress` the row opens the
// session (its sheet). A session made by a weekly repeat booking carries a small repeat mark.
export function SessionRow({
  session,
  showDay,
  showMonth,
  showTrainer = true,
  variant = 'card',
  last,
  muted,
  join,
  onPress,
}: {
  session: Session;
  showDay?: boolean;
  showMonth?: boolean;
  showTrainer?: boolean;
  variant?: 'card' | 'grouped';
  last?: boolean;
  muted?: boolean;
  join?: boolean;
  onPress?: () => void;
}) {
  const start = new Date(session.starts_at);
  const range = timeRange(start, endOf(session));
  const cancelled = session.status === 'cancelled';
  const pill = PILLS[session.status];
  const first = trainerFirst(session);
  // Who cancelled it, where (a video call, the place, or the length when no place is set), and the trainer.
  const parts = {
    by: cancelled ? (session.cancelled_by_me ? 'me' : 'trainer') : 'none',
    where: session.online ? 'online' : session.location ? 'place' : 'length',
    place: session.location ?? '',
    length: unitText(session.duration_minutes, 'minute'),
    trainer: showTrainer && !cancelled ? 'shown' : 'hidden',
    person: personOf(first),
    name: first,
  } as const;
  const subtitle = t('client.booking.row.subtitle', parts);
  const spoken = t('client.booking.row.spoken', {
    ...parts,
    day: showDay ? (showMonth ? 'withMonth' : 'withWeekday') : 'none',
    year: yearOf(start),
    dayNumber: start.getDate(),
    start,
    range,
    repeats: session.repeats ? 'yes' : 'no',
    status: pill && !cancelled ? STATUS_CODES[session.status] : 'none',
  });
  const row = (
    <ListRow
      title={range}
      // A 12-hour range ('10:00 am–11:00 am') or a long place takes more lines rather than being cut.
      titleLines={0}
      subtitleLines={0}
      titleTone={muted ? 'secondary' : undefined}
      titleStyle={[Tabular, cancelled && { color: Colors.textTertiary, textDecorationLine: 'line-through' }]}
      subtitle={subtitle}
      leading={
        showDay ? (
          // Three lines with the month, so the row grows to keep air above and below them.
          <View style={{ minWidth: 44, alignItems: 'center', paddingVertical: showMonth ? Spacing.two : 0 }}>
            <Text variant="label" tone="secondary">
              {weekdayShort(start)}
            </Text>
            <Text variant="title">{fmt().number(start.getDate())}</Text>
            {showMonth ? (
              <Text variant="label" tone="secondary">
                {/* The month on its own, under the day (no date style gives it alone, so it is the catalogue's). */}
                {t('client.booking.row.month', { month: MONTH_CODES[start.getMonth()] })}
              </Text>
            ) : null}
          </View>
        ) : undefined
      }
      status={
        pill ? (
          <StatusPill tone={pill} label={t(SESSION_STATUS[session.status])} testID={`session-status-${session.id}`} />
        ) : null
      }
      trailing={
        session.repeats ? (
          <Ionicons
            name="repeat-outline"
            size={14}
            color={Colors.textSecondary}
            accessibilityLabel={t('client.booking.row.repeats')}
            testID={`session-repeats-${session.id}`}
          />
        ) : null
      }
      chevron={onPress ? undefined : false}
      onPress={onPress}
      accessibilityLabel={onPress ? spoken : undefined}
      accessibilityHint={onPress ? t('client.booking.row.opens') : undefined}
      testID={`session-row-${session.id}`}
      last={variant === 'card' || last || join}
    />
  );
  if (join) {
    // The hairline goes under the Join button, so the button stays with its own session.
    const grouped = (
      <View>
        {row}
        <JoinCall
          session={session}
          size="medium"
          style={{ marginHorizontal: Spacing.gutter, marginBottom: Spacing.tight }}
        />
        {variant === 'grouped' && !last ? <Divider inset={Spacing.gutter} /> : null}
      </View>
    );
    return variant === 'card' ? <Group>{grouped}</Group> : grouped;
  }
  return variant === 'card' ? <Group>{row}</Group> : row;
}
