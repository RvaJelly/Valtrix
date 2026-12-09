import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { canJoin, JoinCall } from '@/components/join-call';
import { Group, ListRow, StatusPill, Text, textTools, type StatusTone } from '@/components/ui';
import { charWidth, Colors, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t } from '@/i18n';
import { dayOffset, shortDate, unitText } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney } from '@/lib/money';
import {
  endOf,
  formatDay,
  formatTime,
  ownName,
  sessionName,
  sessionWho,
  STATUS_KEYS,
  type Session,
  type SessionStatus,
} from '@/lib/sessions';

const PILLS: Partial<Record<SessionStatus, StatusTone>> = {
  completed: 'success',
  cancelled: 'neutral',
  no_show: 'warning',
};

// One session in a list: the time on the left, who and where, and a pill once it isn't just booked.
// `card` stands on its own; `grouped` is a row inside a Group (`last` drops its hairline).
// With `now`, an online session that can be joined gets its Join button under the row (beside the
// row's own button, not inside it, so screen readers reach both). `showDay` is for a list of one
// client's sessions: the row names the day instead of repeating the client.
export function SessionRow({
  session,
  variant = 'card',
  last,
  now,
  showDay,
  price,
}: {
  session: Session;
  variant?: 'card' | 'grouped';
  last?: boolean;
  now?: number;
  showDay?: boolean;
  // Shows the session's price at the end ("R400", "Free", nothing without one).
  price?: boolean;
}) {
  const start = new Date(session.starts_at);
  const cancelled = session.status === 'cancelled';
  const pill = PILLS[session.status];
  const place = {
    where: session.online ? 'online' : session.location ? 'place' : 'length',
    place: session.location ?? '',
    length: unitText(session.duration_minutes, 'minute'),
  } as const;
  const joinable = now !== undefined && canJoin(session, now);
  const lastLine = variant === 'card' || last;
  // 'Today', 'Tomorrow' or 'Mon 5 Oct': short, so a pill and a price still fit beside it.
  const title = showDay ? shortDay(start) : sessionName(session);
  // A pack session's price is its share of the pack: "From pack" says where it comes from instead.
  const cost: 'pack' | 'free' | 'price' | 'none' = !price
    ? 'none'
    : session.pack_id
      ? 'pack'
      : session.price_cents == null
        ? 'none'
        : session.price_cents === 0
          ? 'free'
          : 'price';
  const money = cost === 'price' ? formatMoney(session.price_cents ?? 0, session.currency ?? 'ZAR') : '';
  const repeats = !!session.series_id;
  // With a pill too, the price moves under the place, so the day and the place keep their room.
  const costBelow = !!pill && cost !== 'none';
  const row = (
    <>
      <ListRow
        title={title}
        titleLines={0}
        titleStyle={cancelled ? { color: Colors.textTertiary, textDecorationLine: 'line-through' } : undefined}
        subtitle={
          costBelow
            ? t('coach.calendar.row.whereCost', { ...place, cost, price: money })
            : t('coach.calendar.row.where', place)
        }
        // A long place takes more lines rather than being cut.
        subtitleLines={0}
        leading={
          <View style={[styles.time, { minWidth: timeColumnWidth() }]}>
            <Text variant="rowTitle" style={Tabular}>
              {formatTime(start)}
            </Text>
            <View style={styles.endLine}>
              <Text variant="footnote" tone="secondary" style={Tabular}>
                {formatTime(endOf(session))}
              </Text>
              {repeats ? <Ionicons name="repeat-outline" size={14} color={Colors.textSecondary} /> : null}
            </View>
          </View>
        }
        status={pill ? <StatusPill tone={pill} label={t(STATUS_KEYS[session.status])} /> : null}
        trailing={
          cost !== 'none' && !costBelow ? (
            <Text variant="footnote" tone="secondary" style={Tabular}>
              {cost === 'pack'
                ? t('coach.calendar.row.fromPack')
                : cost === 'free'
                  ? t('format.app.money.free')
                  : money}
            </Text>
          ) : null
        }
        onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: session.id } })}
        accessibilityLabel={t('coach.calendar.row.spoken', {
          day: !showDay ? 'none' : dayKind(start),
          on: start,
          start,
          end: endOf(session),
          person: sessionWho(session),
          name: ownName(session),
          repeats: repeats ? 'yes' : 'no',
          ...place,
          status: pill ? STATUS_CODES[session.status] : 'scheduled',
          cost,
          price: money,
        })}
        last={lastLine || joinable}
      />
      {joinable ? (
        <View style={[styles.join, { paddingStart: Spacing.gutter + timeColumnWidth() + Spacing.tight }, !lastLine && styles.joinLine]}>
          <JoinCall session={session} name={sessionName(session)} onApp={!!session.clients?.user_id} size="medium" />
        </View>
      ) : null}
    </>
  );
  return variant === 'card' ? <Group>{row}</Group> : row;
}

// The status as the spoken label's code.
const STATUS_CODES = {
  scheduled: 'scheduled',
  completed: 'completed',
  cancelled: 'cancelled',
  no_show: 'noShow',
} as const satisfies Record<SessionStatus, string>;

// Whether a day is today, tomorrow or another day, by its date (never by its words).
function dayKind(date: Date): 'today' | 'tomorrow' | 'date' {
  const offset = dayOffset(date);
  return offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : 'date';
}

function shortDay(date: Date) {
  return dayKind(date) === 'date' ? shortDate(date) : formatDay(date);
}

// The width of a list's time column: room for a late start time as the person's clock writes it ('22:30', or
// '10:30 PM', which is wider), measured from that formatted sample (design-worldwide 6.4) in the row title's type,
// and never narrower than the 54 it always had. Large text still grows it (a minimum, not a width).
export function timeColumnWidth(): number {
  const sample = formatTime(new Date(2000, 0, 1, 22, 30));
  const size = Number(Type.rowTitle.fontSize ?? 16);
  return Math.max(54, Math.ceil(textTools().count(sample) * charWidth('rowTitle') * size));
}

const styles = themed(() => ({
  // Grows with large text instead of cutting the times.
  time: {
    minWidth: 54,
  },
  endLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  // Lines up with the row's title: its start padding, with the time column's width, is set where it is drawn.
  join: {
    paddingEnd: Spacing.gutter,
    paddingBottom: Spacing.tight,
  },
  joinLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
}));
