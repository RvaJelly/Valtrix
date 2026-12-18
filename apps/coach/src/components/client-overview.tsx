import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { DirIcon } from '@/components/dir';
import { canJoin, JoinCall } from '@/components/join-call';
import { openOutside } from '@/components/invite-sheet';
import { MarkPaidSheet } from '@/components/mark-paid-sheet';
import { SellPackSheet } from '@/components/sell-pack-sheet';
import { SessionRow } from '@/components/session-row';
import { Sheet } from '@/components/sheet';
import { ToMarkSheet } from '@/components/to-mark-sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  Group,
  IconTile,
  ListRow,
  Notice,
  ProgressBar,
  Section,
  Skeleton,
  SkeletonRows,
  StatStrip,
  StatusPill,
  Text,
  Toggle,
} from '@/components/ui';
import { Colors, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t } from '@/i18n';
import { APP_STATUS_LABELS, fullName, type AppStatus, type Client } from '@/lib/clients';
import { loadRules } from '@/lib/booking-rules';
import { longDate, timeRange } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney, priceFor, spokenMoney } from '@/lib/money';
import type { ClientOverview as OverviewRow } from '@/lib/overview';
import { loadClientCheckIns } from '@/lib/progress';
import { repeatLabel } from '@/lib/repeat-rules';
import { daysBetween, mondayOf, programWeek } from '@/lib/plan-dates';
import { addDays, dayKey, endOf, SESSION_COLUMNS, toMark, type Session } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { waChat, waNumber } from '@/lib/whatsapp';
import { owedLine as owedText } from '@/lib/paid';

type Sessions = { next: Session[]; past: Session[]; open: Session[] };

export type OverviewTab = 'overview' | 'plan' | 'progress';

// Where the overview row is while the page has none: still loading, failed (an error, or an answer without this
// client), or missing (an older database without the overview).
export type RowLoad = 'loading' | 'failed' | 'missing';

// The client page's first tab: the invite while they aren't in Voltrix, a summary, sessions to mark,
// the next session, the plan this week, a check-in waiting, recent sessions, about and notes.
export function ClientOverview({
  client,
  row,
  rowLoad,
  status,
  linked,
  usual,
  currency,
  country,
  reloads,
  onInvite,
  onPrice,
  onRestore,
  onTab,
  onEdit,
  onChanged,
  onRetry,
}: {
  client: Client;
  // clients_overview's row, or null while it loads or on an older database.
  row: OverviewRow | null;
  // Why there is no row yet (only read while row is null).
  rowLoad: RowLoad;
  // Where they are with Voltrix as the page shows it (a shared invite reads as sent).
  status: AppStatus;
  linked: boolean;
  usual: number | null;
  currency: string;
  country: string;
  // Goes up when the page reloads, so the sessions here load again too.
  reloads: number;
  onInvite: () => void;
  onPrice: () => void;
  // Puts an archived client back on the list.
  onRestore: () => void;
  onTab: (tab: OverviewTab, checkIn?: string) => void;
  onEdit: () => void;
  onChanged: () => void;
  // Loads the page again (Try again when the money couldn't be loaded).
  onRetry: () => Promise<unknown>;
}) {
  const toast = useToast();
  const [sessions, setSessions] = useState<Sessions | null>(null);
  // The last sessions load failed: a first load stays unknown (never "Nothing booked"), a reload keeps what was shown.
  const [sessionsFailed, setSessionsFailed] = useState(false);
  const [retryingSessions, setRetryingSessions] = useState(false);
  const [marking, setMarking] = useState(false);
  const [phoneSheet, setPhoneSheet] = useState(false);
  const [paying, setPaying] = useState(false);
  const [selling, setSelling] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // Online booking is on for the trainer: the Books in Voltrix row shows. Its value saves at once.
  const [bookingOn, setBookingOn] = useState(false);
  const [selfBooking, setSelfBooking] = useState<boolean | null>(null);
  const loads = useRef(0);
  const first = client.first_name;
  const now = new Date();
  const today = dayKey(now);
  const archived = client.status === 'archived';
  // The database refuses a paused client's bookings, so the page never says they can book.
  const paused = client.status === 'paused';
  // A line of footnote text as tall as the phone's text size makes it, for loading lines that stand in for one.
  const footnoteLine = (Type.footnote.lineHeight ?? 18) * useWindowDimensions().fontScale;

  const loadSessions = useCallback(() => {
    const id = ++loads.current;
    const at = new Date();
    return Promise.all([
      supabase
        .from('sessions')
        .select(SESSION_COLUMNS)
        .eq('client_id', client.id)
        .eq('status', 'scheduled')
        .gte('starts_at', at.toISOString())
        .order('starts_at')
        .limit(3),
      supabase
        .from('sessions')
        .select(SESSION_COLUMNS)
        .eq('client_id', client.id)
        .lt('starts_at', at.toISOString())
        .order('starts_at', { ascending: false })
        .limit(3),
      supabase
        .from('sessions')
        .select(SESSION_COLUMNS)
        .eq('client_id', client.id)
        .eq('status', 'scheduled')
        .gte('starts_at', addDays(at, -30).toISOString())
        .lt('starts_at', at.toISOString())
        .order('starts_at')
        .limit(50),
    ]).then(([next, past, open]) => {
      if (id !== loads.current) return;
      if (next.error || past.error || open.error) {
        // A failed reload keeps what was shown; a failed first load says so.
        setSessionsFailed(true);
        return;
      }
      setSessionsFailed(false);
      setSessions({
        next: (next.data ?? []) as unknown as Session[],
        past: (past.data ?? []) as unknown as Session[],
        open: ((open.data ?? []) as unknown as Session[]).filter((s) => toMark(s, at.getTime())),
      });
    });
  }, [client.id]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions, reloads]);

  // When the newest check-in was sent: "Last check-in" counts days like "Last workout", not weeks.
  const [checkedInAt, setCheckedInAt] = useState<string | null>(null);
  const checkInWeek = row?.last_check_in_week ?? null;
  useEffect(() => {
    if (!checkInWeek || !linked) return;
    let live = true;
    loadClientCheckIns(client.id, 1).then(
      (found) => live && setCheckedInAt(found[0]?.created_at || null),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [client.id, checkInWeek, linked, reloads]);

  useEffect(() => {
    let live = true;
    loadRules().then(
      (rules) => live && setBookingOn(rules.enabled),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);

  // Only what the database has said: unknown (null) until the overview row has come.
  const booksInApp: boolean | null = selfBooking ?? (row ? row.self_booking : null);
  async function switchSelfBooking(next: boolean) {
    setSelfBooking(next);
    const { error } = await supabase.from('clients').update({ self_booking: next }).eq('id', client.id);
    if (error) {
      setSelfBooking(!next);
      return toast(t('coach.records.saveFailed'));
    }
    toast(t('coach.records.saved'));
    onChanged();
  }

  const price = priceFor(client.session_price_cents, usual);
  const number = waNumber(client.phone, country);
  const nextSession = sessions?.next[0];
  const toMarkCount = sessions?.open.length ?? row?.open_sessions ?? 0;
  const listed = sessions ? [...sessions.next, ...sessions.past] : [];

  // Until the overview row has come, each figure is a dash, read as loading (or as not loaded), never "None yet" or 0.
  // `which` names the figure; the message quotes its label.
  const unknown = (which: 'done' | 'noShows' | 'lastWorkout' | 'lastCheckIn') => ({
    value: '–',
    spoken: t('coach.records.stat.unknown', { which, state: rowLoad }),
  });
  const done = {
    ...(row
      ? { value: row.sessions_done, spoken: t('coach.records.stat.doneSpoken', { count: row.sessions_done }) }
      : unknown('done')),
    label: t('coach.records.stat.done'),
    onPress: () => router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id } }),
  };
  const noShows = {
    ...(row
      ? {
          value: row.no_shows,
          spoken: t('coach.records.stat.noShowsSpoken', { count: row.no_shows, recent: row.no_shows_30d, days: 30 }),
        }
      : unknown('noShows')),
    label: t('coach.records.stat.noShows'),
    onPress: () => router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id, show: 'no_show' } }),
  };
  const stats = linked
    ? [
        done,
        noShows,
        {
          ...(row ? lastWorkout(row.last_workout_on, today) : unknown('lastWorkout')),
          label: t('coach.records.stat.lastWorkout'),
          onPress: () => onTab('plan'),
        },
        {
          ...(row ? lastCheckIn(checkInWeek, checkedInAt, today) : unknown('lastCheckIn')),
          label: t('coach.records.stat.lastCheckIn'),
          onPress: () => onTab('progress'),
        },
      ]
    : [
        done,
        noShows,
        {
          value: priceValue(price.cents, currency),
          label: t('coach.records.stat.price'),
          spoken: t('coach.records.stat.priceSpoken', {
            whose: price.cents == null ? 'none' : price.own ? 'own' : 'usual',
            price: price.cents == null ? '' : spokenMoney(price.cents, currency),
          }),
          onPress: onPrice,
        },
      ];

  const book = () => router.push({ pathname: '/sessions/new', params: { clientId: client.id } });
  const bookWeekly = () => router.push({ pathname: '/sessions/new', params: { client: client.id, repeat: '1' } });
  const toMoney = () => router.push({ pathname: '/clients/[id]/money', params: { id: client.id } });

  // ---------- Money: what's owed and the pack ----------
  // Only what the database has said. Until then (still loading, couldn't be loaded, or an older database that can't
  // say) Money says so, never "Paid up" or "No pack".
  const moneyState: 'known' | RowLoad = row ? (row.money_known ? 'known' : 'missing') : rowLoad;
  async function retry() {
    setRetrying(true);
    await onRetry();
    setRetrying(false);
  }
  async function retrySessions() {
    setRetryingSessions(true);
    await loadSessions();
    setRetryingSessions(false);
  }
  const owed = row?.owed_cents ?? 0;
  const owedLine = row ? owedText(row.owed_count, row.owed_since, row.owed_other) : '';
  const sellButton = !archived ? (
    <Button
      title={t('coach.records.sellPack')}
      variant="secondary"
      size="small"
      onPress={() => setSelling(true)}
      testID="overview-sell"
    />
  ) : null;
  const moneySection = (
    <Section
      title={t('coach.records.money')}
      action={{
        label: t('coach.records.money'),
        onPress: toMoney,
        accessibilityLabel: t('coach.records.moneyLabel', { first }),
      }}>
      {moneyState === 'loading' ? (
        <View testID="overview-money-loading">
          <MoneyLoading />
        </View>
      ) : moneyState === 'failed' ? (
        <View testID="overview-money-failed">
          <Notice
            tone="danger"
            action={{
              label: t('coach.records.tryAgain'),
              onPress: retry,
              loading: retrying,
              testID: 'overview-money-retry',
            }}>
            {t('coach.records.money.failed', { first })}
          </Notice>
        </View>
      ) : moneyState === 'missing' ? (
        <View testID="overview-money-missing">
          <Notice>{t('coach.records.money.missing', { first })}</Notice>
        </View>
      ) : (
        <View testID="overview-money">
          <Group>
            {owed > 0 || row?.owed_other ? (
              <ListRow
                title={t('coach.records.owes', { known: owed > 0 ? 'yes' : 'no', amount: formatMoney(owed, currency) })}
                titleLines={0}
                subtitle={owedLine}
                subtitleLines={0}
                leading={<IconTile icon="wallet-outline" />}
                trailing={
                  <Button
                    title={t('coach.records.markPaid')}
                    variant="secondary"
                    size="small"
                    onPress={() => setPaying(true)}
                    testID="overview-mark-paid"
                  />
                }
                compact
              />
            ) : (
              <ListRow
                title={t('coach.records.paidUp')}
                titleLines={0}
                leading={<IconTile icon="checkmark-circle-outline" />}
                onPress={toMoney}
                compact
              />
            )}
            {row?.pack_id && row.pack_left > 0 ? (
              <ListRow
                title={t('coach.records.pack.title', {
                  remaining: row.pack_left,
                  total: row.pack_total,
                  hasBooked: row.pack_booked > 0 ? 'yes' : 'no',
                  booked: row.pack_booked,
                })}
                titleLines={0}
                subtitle={
                  <View style={{ gap: Spacing.two, marginTop: 2 }}>
                    <Text variant="footnote" tone="secondary">
                      {row.pack_expires_on
                        ? t('coach.records.pack.ends', { end: row.pack_expires_on, paid: row.pack_paid ? 'yes' : 'no' })
                        : t('coach.records.pack.noEnd', { paid: row.pack_paid ? 'yes' : 'no' })}
                    </Text>
                    <ProgressBar progress={(row.pack_used + row.pack_booked) / Math.max(1, row.pack_total)} />
                  </View>
                }
                leading={<IconTile icon="albums-outline" />}
                onPress={toMoney}
                compact
                last
              />
            ) : (
              <ListRow
                title={row?.pack_id ? t('coach.records.pack.usedUp') : t('coach.records.pack.none')}
                titleLines={0}
                leading={<IconTile icon="albums-outline" />}
                trailing={sellButton}
                compact
                last
              />
            )}
          </Group>
        </View>
      )}
    </Section>
  );

  // ---------- The health form row ----------
  const health = row?.health ?? null;
  const healthRow =
    archived || (!health && linked) ? null : (
      <ListRow
        title={t('coach.records.health')}
        titleLines={0}
        subtitleLines={0}
        subtitle={
          health === 'doctor'
            ? undefined
            : health === 'doctor_ok' || (!health && row?.doctor_ok_on)
              ? t('coach.records.health.doctorOk', { day: row!.doctor_ok_on! })
              : health === 'clear'
                ? // A clear form is a signed one: the day it was signed is always there.
                  row?.health_signed_at
                  ? t('coach.records.health.clear', { day: new Date(row.health_signed_at) })
                  : undefined
                : health === 'missing'
                  ? t('coach.records.health.missing')
                  : t('coach.records.health.notOnApp')
        }
        status={
          health === 'doctor' ? <StatusPill tone="warning" label={t('coach.records.health.checkDoctor')} /> : null
        }
        leading={<IconTile icon="medkit-outline" />}
        onPress={() => router.push({ pathname: '/clients/[id]/health', params: { id: client.id } })}
        testID="overview-health"
        compact
      />
    );

  return (
    <View style={{ gap: Spacing.section }}>
      {archived ? (
        <Card testID="overview-archived">
          <Text variant="headline">{t('coach.records.archived.title', { first })}</Text>
          <Text variant="callout" tone="secondary" style={{ marginTop: Spacing.one }}>
            {t('coach.records.archived.body', { first })}
          </Text>
          <View style={{ marginTop: Spacing.gutter }}>
            <Button
              title={t('coach.records.restore')}
              variant="secondary"
              icon="arrow-undo-outline"
              onPress={onRestore}
            />
          </View>
        </Card>
      ) : status !== 'joined' ? (
        <InviteCard client={client} status={status} onInvite={onInvite} now={now} />
      ) : null}

      {/* Four in two rows, so each number keeps its room at 390 points. */}
      <View testID="overview-stats" style={{ gap: Spacing.two }}>
        {stats.length > 3 ? (
          <>
            <StatStrip items={stats.slice(0, 2)} />
            <StatStrip items={stats.slice(2)} />
          </>
        ) : (
          <StatStrip items={stats} />
        )}
      </View>

      {toMarkCount > 0 && sessions ? (
        <Group>
          <ListRow
            title={t('coach.records.toMark', { count: toMarkCount })}
            titleLines={0}
            leading={<IconTile icon="checkmark-done-outline" />}
            onPress={() => setMarking(true)}
            testID="overview-to-mark"
            last
          />
        </Group>
      ) : null}

      {moneySection}

      <Section title={t('coach.records.next.title')}>
        {!sessions && sessionsFailed ? (
          <View testID="overview-sessions-failed">
            <Notice
              tone="danger"
              action={{
                label: t('coach.records.tryAgain'),
                onPress: retrySessions,
                loading: retryingSessions,
                testID: 'overview-sessions-retry',
              }}>
              {t('coach.records.sessions.failed', { first })}
            </Notice>
          </View>
        ) : !sessions ? (
          <Group>
            <SkeletonRows count={1} />
          </Group>
        ) : nextSession ? (
          <NextSession session={nextSession} name={fullName(client)} onApp={linked} now={now} />
        ) : client.status === 'active' ? (
          // Two ways to book, side by side under the words, so neither squeezes the line.
          <Group>
            <ListRow
              title={t('coach.records.nothingBooked')}
              titleLines={0}
              subtitle={t('coach.records.bookNext', { first })}
              subtitleLines={0}
              leading={<IconTile icon="calendar-clear-outline" />}
              compact
              last
            />
            <View style={{ flexDirection: 'row', gap: Spacing.two, padding: Spacing.gutter, paddingTop: 0 }}>
              <Button
                title={t('coach.records.book')}
                variant="secondary"
                size="small"
                onPress={book}
                style={{ flex: 1 }}
              />
              <Button
                title={t('coach.records.bookWeekly')}
                variant="secondary"
                size="small"
                icon="repeat-outline"
                onPress={bookWeekly}
                style={{ flex: 1 }}
                testID="overview-book-weekly"
              />
            </View>
          </Group>
        ) : (
          <EmptyState
            compact
            icon="calendar-clear-outline"
            title={t('coach.records.nothingBooked')}
            message={archived ? t('coach.records.archivedNoBooking') : t('coach.records.pausedNoBooking')}
          />
        )}
      </Section>

      {row && (row.plan_planned_week > 0 || row.program_id) ? (
        <Section title={t('coach.records.planWeek.title')}>
          <Group>
            <ListRow
              title={planTitle(row, today)}
              titleLines={0}
              subtitleLines={0}
              subtitle={
                row.plan_planned_week
                  ? linked && row.plan_done_week != null
                    ? t('coach.records.planWeek.done', { done: row.plan_done_week, planned: row.plan_planned_week })
                    : t('coach.records.planWeek.workouts', { count: row.plan_planned_week })
                  : t('coach.records.planWeek.nothing')
              }
              leading={<IconTile icon="barbell-outline" />}
              onPress={() => onTab('plan')}
              last
            />
          </Group>
        </Section>
      ) : null}

      {row && row.unanswered_check_ins > 0 && row.unanswered_since ? (
        <Section title={t('coach.records.waiting.title')}>
          <Group>
            <ListRow
              title={t('coach.records.waiting.since', { since: new Date(row.unanswered_since) })}
              titleLines={0}
              subtitle={t('coach.records.waiting.count', { count: row.unanswered_check_ins })}
              subtitleLines={0}
              leading={<IconTile icon="chatbox-ellipses-outline" />}
              onPress={() => onTab('progress', row.unanswered_check_in_id ?? undefined)}
              last
            />
          </Group>
        </Section>
      ) : null}

      {(sessions && !listed.length) || (!sessions && sessionsFailed) ? null : (
        <Section
          title={t('coach.records.sessions.title')}
          action={{
            label: t('coach.records.seeAll'),
            onPress: () => router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id } }),
            accessibilityLabel: t('coach.records.seeAllLabel', { first }),
          }}>
          {!sessions ? (
            <Group>
              <SkeletonRows count={3} />
            </Group>
          ) : listed.length ? (
            // Coming up (soonest first), then the latest ones (newest first), each its own group.
            [sessions.next, sessions.past]
              .filter((part) => part.length)
              .map((part, p, all) => (
                <View key={p} style={{ gap: Spacing.two }}>
                  {all.length > 1 ? (
                    <Text variant="footnote" tone="secondary" accessibilityRole="header">
                      {part === sessions.next ? t('coach.records.comingUp') : t('coach.records.recent')}
                    </Text>
                  ) : null}
                  <Group>
                    {part.map((s, i) => (
                      <SessionRow key={s.id} session={s} variant="grouped" showDay price last={i === part.length - 1} />
                    ))}
                  </Group>
                </View>
              ))
          ) : null}
        </Section>
      )}

      <Section title={t('coach.records.about')}>
        <Group>
          {client.phone ? (
            <ListRow
              title={client.phone}
              leading={<IconTile icon="call-outline" />}
              onPress={() => setPhoneSheet(true)}
              accessibilityLabel={t('coach.records.phoneLabel', { phone: client.phone })}
              compact
            />
          ) : null}
          {client.email ? (
            <ListRow
              title={client.email}
              leading={<IconTile icon="mail-outline" />}
              accessibilityLabel={t('coach.records.emailLabel', { email: client.email })}
              compact
            />
          ) : null}
          <ListRow
            title={t('coach.records.price.title')}
            titleLines={0}
            subtitle={
              <Text variant="footnote" tone="secondary" style={Tabular}>
                {price.cents == null
                  ? t('coach.records.price.notSet')
                  : t('coach.records.price.line', {
                      free: price.cents === 0 ? 'yes' : 'no',
                      price: formatMoney(price.cents, currency),
                      first,
                      whose: price.own ? 'own' : 'usual',
                    })}
              </Text>
            }
            leading={<IconTile icon="cash-outline" />}
            onPress={onPrice}
            accessibilityLabel={t('coach.records.price.spoken', {
              whose: price.cents == null ? 'none' : price.own ? 'own' : 'usual',
              price: price.cents == null ? '' : spokenMoney(price.cents, currency),
            })}
            testID="overview-price"
            compact
          />
          <ListRow
            title={t('coach.records.voltrix')}
            subtitle={
              linked && row?.joined_at
                ? t('coach.records.joined', { day: new Date(row.joined_at) })
                : APP_STATUS_LABELS[status]
            }
            subtitleLines={0}
            leading={<IconTile icon="phone-portrait-outline" />}
            compact
          />
          {healthRow}
          {linked && bookingOn && !archived && !paused && booksInApp == null && rowLoad === 'loading' ? (
            // Whether they book stays unsaid, and the switch away, until the overview row says. Two lines and the
            // switch's room stand in for them, so the row is already the height it will be.
            <ListRow
              title={t('coach.records.booking.title')}
              titleLines={0}
              subtitle={
                <View>
                  {(['85%', '50%'] as const).map((width) => (
                    <View key={width} style={{ height: footnoteLine, justifyContent: 'center' }}>
                      <Skeleton width={width} height={10} radius={5} />
                    </View>
                  ))}
                </View>
              }
              trailing={<Skeleton width={50} height={30} radius={15} />}
              leading={<IconTile icon="calendar-number-outline" />}
              accessibilityLabel={t('coach.records.booking.loading')}
              testID="overview-self-booking-loading"
              compact
            />
          ) : linked && bookingOn && !archived && (paused || booksInApp != null) ? (
            <ListRow
              title={t('coach.records.booking.title')}
              subtitle={
                paused
                  ? t('coach.records.booking.paused', { first })
                  : booksInApp
                    ? t('coach.records.booking.on', { first })
                    : t('coach.records.booking.off', { first })
              }
              titleLines={0}
              subtitleLines={0}
              leading={<IconTile icon="calendar-number-outline" />}
              trailing={
                <Toggle
                  accessibilityLabel={t('coach.records.booking.title')}
                  value={!!booksInApp && !paused}
                  disabled={paused}
                  onValueChange={switchSelfBooking}
                  testID="overview-self-booking"
                />
              }
              compact
            />
          ) : null}
          {linked && row?.account_name ? (
            <View testID="overview-account">
              <ListRow
                title={t('coach.records.account.title')}
                titleLines={0}
                leading={<IconTile icon="person-circle-outline" />}
                subtitle={
                  <View style={{ gap: 2 }}>
                    <Text variant="footnote" tone="secondary" numberOfLines={1}>
                      {row.account_name}
                    </Text>
                    {sameName(row.account_name, fullName(client)) ? null : (
                      <Text variant="footnote" tone="tertiary">
                        {t('coach.records.account.notExpected', { first })}
                      </Text>
                    )}
                  </View>
                }
                compact
              />
            </View>
          ) : null}
          <ListRow
            title={t('coach.records.since', { since: new Date(client.created_at) })}
            titleLines={0}
            leading={<IconTile icon="time-outline" />}
            compact
            last
          />
        </Group>
      </Section>

      <Section
        title={t('coach.records.notes.title')}
        action={{
          label: client.notes ? t('coach.records.notes.edit') : t('coach.records.notes.add'),
          onPress: onEdit,
          accessibilityLabel: client.notes ? t('coach.records.notes.editLabel') : t('coach.records.notes.addLabel'),
        }}>
        <Card
          onPress={onEdit}
          accessibilityLabel={
            client.notes ? t('coach.records.notes.spoken', { notes: client.notes }) : t('coach.records.notes.addLabel')
          }>
          <Text variant="callout" tone={client.notes ? 'primary' : 'secondary'} numberOfLines={6}>
            {client.notes || t('coach.records.notes.placeholder')}
          </Text>
        </Card>
      </Section>

      <ToMarkSheet
        visible={marking}
        sessions={sessions?.open ?? []}
        onClose={() => setMarking(false)}
        onChanged={() => {
          loadSessions();
          onChanged();
        }}
      />
      <MarkPaidSheet
        clientId={paying ? client.id : null}
        first={first}
        expected={row?.owed_count}
        onClose={() => setPaying(false)}
        onDone={onChanged}
      />
      <SellPackSheet
        clientId={selling ? client.id : null}
        first={first}
        clientPriceCents={client.session_price_cents}
        onClose={() => setSelling(false)}
        onSold={() => {
          loadSessions();
          onChanged();
        }}
      />
      <Sheet visible={phoneSheet} onClose={() => setPhoneSheet(false)} title={client.phone ?? undefined}>
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('coach.records.phone.call')}
            leading={<IconTile icon="call-outline" />}
            chevron={false}
            compact
            onPress={() => {
              openOutside(`tel:${(client.phone ?? '').replace(/[^\d+]/g, '')}`);
              setPhoneSheet(false);
            }}
          />
          {number ? (
            <ListRow
              title={t('coach.records.phone.whatsapp')}
              leading={<IconTile icon="logo-whatsapp" />}
              chevron={false}
              compact
              onPress={() => {
                openOutside(waChat(number));
                setPhoneSheet(false);
              }}
            />
          ) : null}
          <ListRow
            title={t('coach.records.phone.copy')}
            leading={<IconTile icon="copy-outline" />}
            chevron={false}
            compact
            last
            onPress={async () => {
              setPhoneSheet(false);
              await Clipboard.setStringAsync(client.phone ?? '');
              toast(t('coach.records.phone.copied'));
            }}
          />
        </Group>
      </Sheet>
    </View>
  );
}

function sameName(a: string, b: string) {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const x = norm(a);
  const y = norm(b);
  return x === y || x.split(' ')[0] === y.split(' ')[0];
}

// The Price figure: no price yet, the word for a session the trainer charges nothing for (a state of its own, not
// a count, so no plural), or the amount as the app writes amounts (no message, so it keeps the strip's room in
// every language).
function priceValue(cents: number | null, currency: string) {
  if (cents == null) return '–';
  if (cents === 0) return t('coach.records.stat.free');
  return formatMoney(cents, currency);
}

// When they last logged a workout, short enough for the strip ("Today", "Yesterday", "3 days"), and the
// words a screen reader says ("Last workout 3 days ago"). A day after today (another clock) reads as today.
function lastWorkout(day: string | null, today: string) {
  if (!day) return { value: t('coach.records.stat.noneYet'), spoken: t('coach.records.stat.noWorkout') };
  const days = Math.max(0, daysBetween(day, today));
  return {
    value: t('coach.records.stat.day', { which: days === 0 ? 'today' : days === 1 ? 'yesterday' : 'days', days }),
    spoken: t('coach.records.stat.lastWorkoutSpoken', { when: days > 0 ? day : today }),
  };
}

// When they last checked in: "Today", "Yesterday", "4 days", as Last workout. Until the check-in's own
// time has loaded, the week it is for: "This week", "Last week", "3 weeks".
function lastCheckIn(week: string | null, sentAt: string | null, today: string) {
  if (!week) return { value: t('coach.records.stat.noneYet'), spoken: t('coach.records.stat.noCheckIn') };
  if (sentAt) {
    const sent = dayKey(new Date(sentAt));
    const days = Math.max(0, daysBetween(sent, today));
    return {
      value: t('coach.records.stat.day', { which: days === 0 ? 'today' : days === 1 ? 'yesterday' : 'days', days }),
      spoken: t('coach.records.stat.lastCheckInSpoken', { when: days > 0 ? sent : today }),
    };
  }
  const weeks = Math.max(0, Math.round(daysBetween(week, mondayOf(today)) / 7));
  const which = weeks === 0 ? 'this' : weeks === 1 ? 'last' : 'weeks';
  return {
    value: t('coach.records.stat.week', { which, weeks }),
    spoken: t('coach.records.stat.weekSpoken', { which, weeks }),
  };
}

function planTitle(row: OverviewRow, today: string) {
  if (!row.program_id || !row.program_name || !row.program_starts_on || !row.program_weeks) {
    return t('coach.records.planWeek.plan');
  }
  const where = programWeek(
    { starts_on: row.program_starts_on, weeks: row.program_weeks, ends_on: row.program_ends_on },
    today,
  );
  if (!where.started) {
    return t('coach.records.planWeek.starts', { program: row.program_name, day: row.program_starts_on });
  }
  return t('coach.records.planWeek.week', { program: row.program_name, week: where.week, weeks: where.weeks });
}

// The client's next booked session: when, where, and Join while the call is on.
function NextSession({ session, name, onApp, now }: { session: Session; name: string; onApp: boolean; now: Date }) {
  const start = new Date(session.starts_at);
  const end = endOf(session);
  const place = session.online ? t('coach.records.next.videoCall') : session.location;
  const times = timeRange(start, end);
  return (
    <Card
      onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: session.id } })}
      accessibilityLabel={t('coach.records.next.spoken', {
        start,
        times,
        where: session.online ? 'video' : session.location ? 'place' : 'none',
        place: session.location ?? '',
      })}
      footer={canJoin(session, now.getTime()) ? <JoinCall session={session} name={name} onApp={onApp} /> : null}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
        <Text variant="headline" style={{ flex: 1 }}>
          {longDate(start)}
        </Text>
        <DirIcon name="chevron-forward" size={16} color={Colors.textTertiary} />
      </View>
      <Text variant="callout" style={[Tabular, { marginTop: Spacing.one }]}>
        {times}
      </Text>
      {place ? (
        <Text variant="callout" tone="secondary" numberOfLines={2} style={{ marginTop: 2 }}>
          {place}
        </Text>
      ) : null}
      {session.series_id ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.two }}>
          <Ionicons name="repeat-outline" size={14} color={Colors.textSecondary} />
          <Text variant="footnote" tone="secondary" style={Tabular}>
            {repeatLabel(start.getDay() || 7, `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`)}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

// Where the client is with Voltrix while they aren't in it, and the one thing to do about it.
function InviteCard({
  client,
  status,
  onInvite,
  now,
}: {
  client: Client;
  status: AppStatus;
  onInvite: () => void;
  now: Date;
}) {
  const first = client.first_name;
  let headline: string;
  let callout: string;
  let button: ReactNode;
  switch (status) {
    case 'invited':
      headline = t('coach.records.invite.sent');
      callout = client.invite_shared_at
        ? t('coach.records.invite.sentShared', {
            first,
            when: new Date(Math.min(Date.parse(client.invite_shared_at), now.getTime())),
          })
        : t('coach.records.invite.sentAccount', { first, email: client.email ?? '' });
      button = (
        <Button
          title={t('coach.records.invite.sendAgain')}
          variant="secondary"
          icon="logo-whatsapp"
          onPress={onInvite}
        />
      );
      break;
    case 'declined':
      headline = t('coach.records.invite.declined', { first });
      callout = t('coach.records.invite.declinedBody');
      button = (
        <Button title={t('coach.records.invite.again')} variant="secondary" icon="logo-whatsapp" onPress={onInvite} />
      );
      break;
    case 'left':
      headline = client.invite_answered_at
        ? t('coach.records.invite.leftOn', { first, day: new Date(client.invite_answered_at) })
        : t('coach.records.invite.left', { first });
      callout = t('coach.records.invite.leftBody', { first });
      button = (
        <Button title={t('coach.records.invite.again')} variant="secondary" icon="logo-whatsapp" onPress={onInvite} />
      );
      break;
    case 'gone':
      headline = t('coach.records.invite.gone', { first });
      callout = t('coach.records.invite.goneBody');
      button = (
        <Button
          title={t('coach.records.invite.addNew')}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/clients/new',
              params: { first: client.first_name, last: client.last_name ?? '', phone: client.phone ?? '' },
            })
          }
        />
      );
      break;
    default:
      headline = t('coach.records.invite.notYet');
      callout = client.email
        ? t('coach.records.invite.notYetBodyEmail', { first, email: client.email })
        : t('coach.records.invite.notYetBody', { first });
      button = <Button title={t('coach.records.inviteOnWhatsApp')} icon="logo-whatsapp" onPress={onInvite} />;
  }
  return (
    <View testID="overview-invite">
      <Card>
        <Text variant="headline">{headline}</Text>
        <Text variant="callout" tone="secondary" style={{ marginTop: Spacing.one }}>
          {callout}
        </Text>
        <View style={{ marginTop: Spacing.gutter }}>{button}</View>
      </Card>
    </View>
  );
}

// Money's placeholder, shaped like its two rows when the client owes and has a pack (a line under the first
// title; a line and the pack's bar under the second), so the page doesn't move when the money comes. It reads
// as "Loading", and its test id tells the harness the page is still loading in any language.
function MoneyLoading() {
  return (
    <Group>
      <View accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
        {[false, true].map((pack) => (
          <View key={String(pack)} style={moneyLoading.row}>
            <View style={moneyLoading.leading}>
              <Skeleton width={36} height={36} radius={10} />
            </View>
            <View style={[moneyLoading.body, !pack && moneyLoading.line]}>
              <View style={moneyLoading.title}>
                <Skeleton width={pack ? '55%' : '40%'} height={12} radius={6} />
              </View>
              <View style={pack && moneyLoading.pack}>
                <View style={moneyLoading.footnote}>
                  <Skeleton width={pack ? '45%' : '35%'} height={10} radius={5} />
                </View>
                {pack ? <Skeleton height={4} radius={2} /> : null}
              </View>
            </View>
          </View>
        ))}
      </View>
    </Group>
  );
}

// The sizes of a compact ListRow in ui.tsx: a title line of 22, a footnote line of 18, 10 above and below.
const moneyLoading = themed(() => ({
  row: { flexDirection: 'row', paddingStart: Spacing.gutter },
  leading: { justifyContent: 'center', marginEnd: Spacing.tight },
  body: { flex: 1, gap: 2, paddingVertical: 10, paddingEnd: Spacing.gutter },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  title: { height: 22, justifyContent: 'center' },
  footnote: { height: 18, justifyContent: 'center' },
  // The pack's line and bar sit together, as in the loaded row.
  pack: { gap: Spacing.two, marginTop: 2 },
}));
