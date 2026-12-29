import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  Section,
  Segmented,
  Skeleton,
  SkeletonRows,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { fullName } from '@/lib/clients';
import { confirm } from '@/lib/confirm';
import {
  fillPrices,
  loadMoneyTotals,
  loadTotals,
  summarize,
  totalsIn,
  type MoneyTotals,
  type Summary,
} from '@/lib/earnings';
import { plainError } from '@/lib/errors';
import { monthYear, shortDate, time24 } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney, priceLabel, spokenMoney } from '@/lib/money';
import { addDays, dayKey, startOfDay, startOfWeek, type Session } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';

type Period = 'week' | 'month';
type Done = Pick<
  Session,
  'id' | 'client_id' | 'title' | 'starts_at' | 'duration_minutes' | 'price_cents' | 'currency'
> & {
  clients: { first_name: string; last_name: string | null; user_id: string | null } | null;
};

const PAGE = 100;
const DONE_COLUMNS =
  'id, client_id, title, starts_at, duration_minutes, price_cents, currency, clients(first_name, last_name, user_id)';

// From the start of the period `offset` periods from now, to the start of the next one.
function rangeOf(period: Period, offset: number, now: Date): [Date, Date] {
  if (period === 'week') {
    const from = addDays(startOfWeek(startOfDay(now)), offset * 7);
    return [from, addDays(from, 7)];
  }
  return [
    new Date(now.getFullYear(), now.getMonth() + offset, 1),
    new Date(now.getFullYear(), now.getMonth() + offset + 1, 1),
  ];
}

// What a week's messages take: its first and last days, and whether they are in one month.
function weekArgs([from, to]: [Date, Date]) {
  const last = addDays(to, -1);
  return {
    month: from.getMonth() === last.getMonth() ? ('same' as const) : ('different' as const),
    fromDay: from.getDate(),
    toDay: last.getDate(),
    from,
    to: last,
  };
}

// "5 – 11 Oct", "28 Sep – 4 Oct", "October 2026".
function rangeLabel(period: Period, range: [Date, Date]) {
  if (period === 'month') return monthYear(range[0]);
  return t('coach.money.earnings.weekRange', weekArgs(range));
}

// "Nothing earned this week yet", "Nothing earned in October 2026", "Nothing earned in 5 – 11 Oct".
function emptyTitle(period: Period, offset: number, range: [Date, Date]) {
  if (offset === 0) return t('coach.money.earnings.emptyNow', { period });
  if (period === 'month') return t('coach.money.earnings.emptyMonth', { month: range[0] });
  return t('coach.money.earnings.emptyWeek', weekArgs(range));
}

// A done session's name: its client's, its title, or the word for a session with neither.
function doneName(s: Done) {
  if (s.clients) return fullName(s.clients);
  return s.title ?? t('coach.money.earnings.untitled');
}

// What the trainer earned in a week or a month: sessions marked done at the price they were
// booked for, with the done sessions under it.
export default function Earnings() {
  const { profile } = useAuth();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>('week');
  const [offset, setOffset] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  // money_totals: earned with pack shares, received, owed and packs (null on an older database).
  const [money, setMoney] = useState<MoneyTotals[] | null>(null);
  const [done, setDone] = useState<Done[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // Some clients have their own price, so filling prices can work without a usual price.
  const [clientPrices, setClientPrices] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [filling, setFilling] = useState(false);
  const loads = useRef(0);
  const showSkeleton = useDelayed(300);
  const currency = profile?.currency ?? 'ZAR';
  const usual = profile?.session_price_cents ?? null;

  const now = new Date();
  const range = rangeOf(period, offset, now);
  const label = rangeLabel(period, range);

  const load = useCallback(async () => {
    const id = ++loads.current;
    const [from, to] = rangeOf(period, offset, new Date());
    try {
      const [totals, list, own, moneyRows] = await Promise.all([
        loadTotals(from, to),
        supabase
          .from('sessions')
          .select(DONE_COLUMNS)
          .eq('status', 'completed')
          .gte('starts_at', from.toISOString())
          .lt('starts_at', to.toISOString())
          .order('starts_at', { ascending: false })
          .range(0, PAGE - 1),
        supabase.from('clients').select('id', { count: 'exact', head: true }).not('session_price_cents', 'is', null),
        // Null only on an older database; a failure fails the load rather than showing the older rule's figures.
        loadMoneyTotals(from, to),
      ]);
      if (id !== loads.current) return;
      if (list.error) throw list.error;
      const rows = (list.data ?? []) as unknown as Done[];
      setSummary(totals ? summarize(totals, currency) : null);
      setMoney(moneyRows);
      setDone(rows);
      setMore(rows.length === PAGE);
      setClientPrices(!own.error && (own.count ?? 0) > 0);
      setFailed(false);
    } catch {
      if (id === loads.current) setFailed(true);
    }
  }, [period, offset, currency]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function move(by: number) {
    haptic.select();
    setSummary(null);
    setMoney(null);
    setDone(null);
    setOffset((o) => o + by);
  }

  function choose(next: Period) {
    setSummary(null);
    setMoney(null);
    setDone(null);
    setOffset(0);
    setPeriod(next);
  }

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  async function showMore() {
    if (!done) return;
    setLoadingMore(true);
    const [from, to] = range;
    const { data, error } = await supabase
      .from('sessions')
      .select(DONE_COLUMNS)
      .eq('status', 'completed')
      .gte('starts_at', from.toISOString())
      .lt('starts_at', to.toISOString())
      .order('starts_at', { ascending: false })
      .range(done.length, done.length + PAGE - 1);
    setLoadingMore(false);
    if (error) return toast(plainError(error, t('coach.money.earnings.moreFailed')));
    const rows = (data ?? []) as unknown as Done[];
    setDone([...done, ...rows]);
    setMore(rows.length === PAGE);
  }

  async function fill() {
    const ok = await confirm(
      t('coach.money.earnings.fill.title'),
      t('coach.money.earnings.fill.body', { period }),
      t('coach.money.earnings.fill.confirm'),
    );
    if (!ok) return;
    setFilling(true);
    try {
      const count = await fillPrices(range[0], range[1]);
      haptic.success();
      toast(t('coach.money.earnings.priced', { count }));
      await load();
    } catch (e) {
      toast(plainError(e, t('coach.money.earnings.fillFailed')));
    }
    setFilling(false);
  }

  const ready = !!done && !failed;
  // Earned and booked ahead from money_totals when it's there (pack sessions at their share).
  const mt = money ? totalsIn(money, currency) : null;
  const earned = mt ? mt.earned_cents : (summary?.earned ?? 0);
  const ahead = mt ? mt.ahead_cents : (summary?.ahead ?? 0);
  const others = money
    ? money
        .filter((r) => r.currency !== currency && r.earned_cents)
        .map((r) => ({ currency: r.currency, cents: r.earned_cents }))
    : (summary?.others ?? []);
  const askForPrice = !!summary && usual == null && !summary.priced;
  // Sessions earning nothing for want of a price: from money_totals, done ones and charged no-shows;
  // on an older database, done ones only.
  const unpriced = mt ? mt.unpriced : (summary?.unpriced ?? 0);
  const canFill = usual != null || clientPrices;
  const empty = emptyTitle(period, offset, range);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ gap: Spacing.tight }}>
          <Segmented
            options={[
              { value: 'week', label: t('coach.money.earnings.week') },
              { value: 'month', label: t('coach.money.earnings.month') },
            ]}
            value={period}
            onChange={choose}
            testID="earnings-range"
          />
          <View style={styles.period}>
            <IconButton
              icon="chevron-back"
              label={t('coach.money.earnings.previous', { period })}
              onPress={() => move(-1)}
              testID="earnings-prev"
            />
            <Text variant="headline" style={[Tabular, styles.periodLabel]} testID="earnings-period">
              {label}
            </Text>
            <IconButton
              icon="chevron-forward"
              label={t('coach.money.earnings.next', { period })}
              onPress={() => move(1)}
              disabled={offset >= 1}
              testID="earnings-next"
            />
          </View>
        </View>

        {failed ? (
          <Notice
            tone="danger"
            action={{ label: t('coach.money.tryAgain'), onPress: retry, loading: retrying, testID: 'earnings-retry' }}>
            {done ? t('coach.money.earnings.refreshFailed') : t('coach.money.earnings.loadFailed')}
          </Notice>
        ) : null}

        {!ready ? (
          showSkeleton && !failed ? (
            <View
              style={{ gap: Spacing.section }}
              accessible
              accessibilityLabel={t('coach.money.earnings.loading')}
              testID="loading">
              <Skeleton height={132} radius={Radius.large} />
              <SkeletonRows count={3} avatar />
            </View>
          ) : null
        ) : (
          <>
            {!summary ? (
              <Notice>{t('coach.money.earnings.notReady')}</Notice>
            ) : askForPrice ? (
              <Card hero>
                <Text variant="headline">{t('coach.money.earnings.setPrice.title')}</Text>
                <Text variant="callout" tone="secondary" style={{ marginTop: Spacing.one }}>
                  {t('coach.money.earnings.setPrice.body')}
                </Text>
                <Button
                  title={t('coach.money.earnings.setPrice.button')}
                  onPress={() => router.push('/settings/prices')}
                  style={{ marginTop: Spacing.gutter }}
                />
              </Card>
            ) : (
              <View style={{ gap: Spacing.tight }}>
                <Card hero>
                  <Text variant="label" tone="secondary">
                    {t('coach.money.earnings.earned')}
                  </Text>
                  <Text
                    variant="stat"
                    // An amount of zero in the text face: the display face's square 0 reads as "RO".
                    style={[Tabular, styles.total, earned === 0 && { ...fontOf('textSemi') }]}
                    testID="earnings-total"
                    accessibilityLabel={t('coach.money.earnings.earnedSpoken', { amount: spokenMoney(earned, currency) })}>
                    {formatMoney(earned, currency)}
                  </Text>
                  <Text variant="footnote" tone="secondary">
                    {t('coach.money.earnings.counts', { done: summary.done, noShows: summary.noShows })}
                  </Text>
                </Card>
                {ahead > 0 ? (
                  <Text variant="callout" tone="secondary" style={Tabular}>
                    {t('coach.money.earnings.ahead', { amount: formatMoney(ahead, currency) })}
                  </Text>
                ) : null}
                {others.map((o) => (
                  <Text key={o.currency} variant="footnote" tone="secondary" style={Tabular}>
                    {t('coach.money.earnings.plus', { amount: formatMoney(o.cents, o.currency), currency: o.currency })}
                  </Text>
                ))}
              </View>
            )}

            {mt && !askForPrice ? (
              <Group>
                <ListRow
                  title={t('coach.money.earnings.received')}
                  titleLines={0}
                  leading={<IconTile icon="checkmark-circle-outline" />}
                  trailing={
                    <Text variant="callout" style={Tabular}>
                      {formatMoney(mt.received_cents, currency)}
                    </Text>
                  }
                  testID="earnings-received"
                  compact
                />
                <ListRow
                  title={t('coach.money.earnings.owedNow')}
                  titleLines={0}
                  leading={<IconTile icon="wallet-outline" />}
                  trailing={
                    <Text variant="callout" style={Tabular}>
                      {formatMoney(mt.owed_cents, currency)}
                    </Text>
                  }
                  onPress={() => router.push('/owed')}
                  testID="earnings-owed"
                  compact
                  last={!mt.pack_cents && !mt.packs_sold && !mt.expired_sessions}
                />
                {mt.pack_cents || mt.pack_sessions ? (
                  <ListRow
                    title={t('coach.money.earnings.fromPacks')}
                    titleLines={0}
                    subtitle={t('coach.money.earnings.sessions', { count: mt.pack_sessions })}
                    leading={<IconTile icon="albums-outline" />}
                    trailing={
                      <Text variant="callout" style={Tabular}>
                        {formatMoney(mt.pack_cents, currency)}
                      </Text>
                    }
                    testID="earnings-packs"
                    compact
                    last={!mt.packs_sold && !mt.expired_sessions}
                  />
                ) : null}
                {mt.packs_sold ? (
                  <ListRow
                    title={t('coach.money.earnings.packsSold')}
                    titleLines={0}
                    subtitle={t('coach.money.earnings.packs', { count: mt.packs_sold })}
                    leading={<IconTile icon="pricetag-outline" />}
                    trailing={
                      <Text variant="callout" style={Tabular}>
                        {formatMoney(mt.packs_sold_cents, currency)}
                      </Text>
                    }
                    testID="earnings-packs-sold"
                    compact
                    last={!mt.expired_sessions}
                  />
                ) : null}
                {mt.expired_sessions ? (
                  <ListRow
                    title={t('coach.money.earnings.expired')}
                    titleTone="secondary"
                    titleLines={0}
                    subtitle={t('coach.money.earnings.sessions', { count: mt.expired_sessions })}
                    leading={<IconTile icon="hourglass-outline" />}
                    trailing={
                      <Text variant="callout" tone="secondary" style={Tabular}>
                        {formatMoney(mt.expired_cents, currency)}
                      </Text>
                    }
                    compact
                    last
                  />
                ) : null}
              </Group>
            ) : null}

            {summary && unpriced > 0 && !askForPrice ? (
              <Notice
                testID="earnings-unpriced"
                action={
                  canFill
                    ? {
                        label: t('coach.money.earnings.usePrices'),
                        onPress: fill,
                        loading: filling,
                        testID: 'earnings-fill',
                      }
                    : {
                        label: t('coach.money.earnings.setYourPrice'),
                        onPress: () => router.push('/settings/prices'),
                        testID: 'earnings-fill',
                      }
                }>
                {t('coach.money.earnings.unpriced', { count: unpriced })}
              </Notice>
            ) : null}

            {done.length ? (
              <Section title={t('coach.money.earnings.done')}>
                <DoneList sessions={done} now={now} />
                {more ? (
                  <Button
                    title={t('coach.money.earnings.more')}
                    variant="ghost"
                    onPress={showMore}
                    loading={loadingMore}
                    testID="earnings-more"
                    style={{ alignSelf: 'center' }}
                  />
                ) : null}
              </Section>
            ) : (
              <EmptyState
                compact
                icon="cash-outline"
                title={empty}
                message={t('coach.money.earnings.emptyMessage')}
              />
            )}

            <Text variant="footnote" tone="secondary">
              {mt ? t('coach.money.earnings.footMoney') : t('coach.money.earnings.footOld')}
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

// Done sessions, newest first, under a label for each day.
function DoneList({ sessions, now }: { sessions: Done[]; now: Date }) {
  const days: { key: string; date: Date; rows: Done[] }[] = [];
  for (const s of sessions) {
    const date = new Date(s.starts_at);
    const key = dayKey(date);
    const day = days[days.length - 1];
    if (day?.key === key) day.rows.push(s);
    else days.push({ key, date, rows: [s] });
  }
  return (
    <View style={{ gap: Spacing.three }}>
      {days.map((day) => (
        <View key={day.key} style={{ gap: Spacing.two }}>
          <Text variant="footnote" tone="secondary">
            {shortDate(day.date, now)}
          </Text>
          <Group>
            {day.rows.map((s, i) => {
              const name = doneName(s);
              const price = priceLabel(s.price_cents, s.currency ?? 'ZAR');
              const start = new Date(s.starts_at);
              return (
                <ListRow
                  key={s.id}
                  title={name}
                  titleLines={0}
                  subtitle={time24(start)}
                  // No letters of the stand-in word in the circle.
                  leading={<Avatar name={s.clients || s.title ? name : null} size={40} />}
                  trailing={
                    <Text variant="callout" tone={price ? 'primary' : 'tertiary'} style={Tabular}>
                      {price ?? t('coach.money.earnings.noPrice')}
                    </Text>
                  }
                  onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: s.id } })}
                  accessibilityLabel={t('coach.money.earnings.rowSpoken', {
                    priced: s.price_cents == null ? 'no' : 'yes',
                    name,
                    start,
                    amount: s.price_cents == null ? '' : spokenMoney(s.price_cents, s.currency ?? 'ZAR'),
                  })}
                  testID={`earnings-row-${s.id}`}
                  last={i === day.rows.length - 1}
                />
              );
            })}
          </Group>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  period: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodLabel: {
    flex: 1,
    textAlign: 'center',
  },
  total: {
    fontSize: 40,
    lineHeight: 46,
    marginTop: Spacing.two,
    marginBottom: Spacing.one,
  },
}));
