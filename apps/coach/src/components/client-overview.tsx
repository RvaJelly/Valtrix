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
import { APP_STATUS_LABELS, fullName, type AppStatus, type Client } from '@/lib/clients';
import { loadRules } from '@/lib/booking-rules';
import { dayMonth, longDate, monthYear, time24, timeRange, weekdayLong } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney, priceFor, spokenMoney } from '@/lib/money';
import { waitedFor } from '@/lib/needs-you';
import type { ClientOverview as OverviewRow } from '@/lib/overview';
import { loadClientCheckIns } from '@/lib/progress';
import { daysBetween, mondayOf, programWeek } from '@/lib/plan-dates';
import { addDays, dayKey, endOf, fromDayKey, SESSION_COLUMNS, toMark, type Session } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { waChat, waNumber } from '@/lib/whatsapp';
import { itemCount, owedWords } from '@/lib/paid';
import { dayFromKey } from '@/lib/zones';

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
      return toast('Couldn’t save. Try again.');
    }
    toast('Saved');
    onChanged();
  }

  const price = priceFor(client.session_price_cents, usual);
  const priceText = price.cents == null ? 'Not set' : price.cents === 0 ? 'Free' : formatMoney(price.cents, currency);
  const number = waNumber(client.phone, country);
  const nextSession = sessions?.next[0];
  const toMarkCount = sessions?.open.length ?? row?.open_sessions ?? 0;
  const listed = sessions ? [...sessions.next, ...sessions.past] : [];

  // Until the overview row has come, each figure is a dash, read as loading (or as not loaded), never "None yet" or 0.
  const unknown = (label: string) => ({
    value: '–',
    spoken:
      rowLoad === 'loading'
        ? `${label}: loading`
        : rowLoad === 'failed'
          ? `${label} couldn’t be loaded`
          : `${label} not shown yet`,
  });
  const done = {
    ...(row ? { value: row.sessions_done, spoken: `${row.sessions_done} sessions done` } : unknown('Done')),
    label: 'Done',
    onPress: () => router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id } }),
  };
  const noShows = {
    ...(row
      ? { value: row.no_shows, spoken: `${row.no_shows} no-shows, ${row.no_shows_30d} in the last 30 days` }
      : unknown('No-shows')),
    label: 'No-shows',
    onPress: () => router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id, show: 'no_show' } }),
  };
  const stats = linked
    ? [
        done,
        noShows,
        {
          ...(row ? lastWorkout(row.last_workout_on, today) : unknown('Last workout')),
          label: 'Last workout',
          onPress: () => onTab('plan'),
        },
        {
          ...(row ? lastCheckIn(checkInWeek, checkedInAt, today) : unknown('Last check-in')),
          label: 'Last check-in',
          onPress: () => onTab('progress'),
        },
      ]
    : [
        done,
        noShows,
        {
          value: price.cents == null ? '–' : price.cents === 0 ? 'Free' : formatMoney(price.cents, currency),
          label: 'Price',
          spoken:
            price.cents == null
              ? 'No price set'
              : `${spokenMoney(price.cents, currency)} a session${price.own ? ', own price' : ''}`,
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
  const owedLine = row ? owedWords(itemCount(row.owed_count), row.owed_since, row.owed_other) : '';
  const packEnds = row?.pack_expires_on ? `Ends ${dayMonth(dayFromKey(row.pack_expires_on))}` : 'No end date';
  const sellButton = !archived ? (
    <Button
      title="Sell a pack"
      variant="secondary"
      size="small"
      onPress={() => setSelling(true)}
      testID="overview-sell"
    />
  ) : null;
  const moneySection = (
    <Section title="Money" action={{ label: 'Money', onPress: toMoney, accessibilityLabel: `${first}’s money` }}>
      {moneyState === 'loading' ? (
        <View testID="overview-money-loading">
          <MoneyLoading />
        </View>
      ) : moneyState === 'failed' ? (
        <View testID="overview-money-failed">
          <Notice
            tone="danger"
            action={{ label: 'Try again', onPress: retry, loading: retrying, testID: 'overview-money-retry' }}>
            {`${first}’s money couldn’t be loaded.`}
          </Notice>
        </View>
      ) : moneyState === 'missing' ? (
        <View testID="overview-money-missing">
          <Notice>{`${first}’s money shows here after the next update of Voltrix Coach.`}</Notice>
        </View>
      ) : (
        <View testID="overview-money">
          <Group>
            {owed > 0 || row?.owed_other ? (
              <ListRow
                title={owed > 0 ? `Owes ${formatMoney(owed, currency)}` : 'Owes money'}
                subtitle={owedLine}
                subtitleLines={2}
                leading={<IconTile icon="wallet-outline" />}
                trailing={
                  <Button
                    title="Mark paid"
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
                title="Paid up"
                leading={<IconTile icon="checkmark-circle-outline" />}
                onPress={toMoney}
                compact
              />
            )}
            {row?.pack_id && row.pack_left > 0 ? (
              <ListRow
                title={`Pack · ${row.pack_left} of ${row.pack_total} left${row.pack_booked ? ` · ${row.pack_booked} booked` : ''}`}
                titleLines={2}
                subtitle={
                  <View style={{ gap: Spacing.two, marginTop: 2 }}>
                    <Text variant="footnote" tone="secondary">
                      {`${packEnds} · ${row.pack_paid ? 'paid' : 'not paid yet'}`}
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
                title={row?.pack_id ? 'Pack used up' : 'No pack'}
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
        title="Health form"
        subtitle={
          health === 'doctor'
            ? undefined
            : health === 'doctor_ok' || (!health && row?.doctor_ok_on)
              ? `Doctor’s OK · ${dayMonth(dayFromKey(row!.doctor_ok_on!))}`
              : health === 'clear'
                ? `Filled in ${row?.health_signed_at ? dayMonth(new Date(row.health_signed_at)) : ''} · no flags`
                : health === 'missing'
                  ? 'Not filled in yet'
                  : 'Not on Voltrix'
        }
        status={health === 'doctor' ? <StatusPill tone="warning" label="Check with a doctor" /> : null}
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
          <Text variant="headline">{first} is archived</Text>
          <Text variant="callout" tone="secondary" style={{ marginTop: Spacing.one }}>
            Archived clients are off your lists, and you can’t book them or send an invite. Restore {first} to work
            together again.
          </Text>
          <View style={{ marginTop: Spacing.gutter }}>
            <Button title="Restore client" variant="secondary" icon="arrow-undo-outline" onPress={onRestore} />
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
            title={toMarkCount === 1 ? '1 session to mark' : `${toMarkCount} sessions to mark`}
            leading={<IconTile icon="checkmark-done-outline" />}
            onPress={() => setMarking(true)}
            testID="overview-to-mark"
            last
          />
        </Group>
      ) : null}

      {moneySection}

      <Section title="Next session">
        {!sessions && sessionsFailed ? (
          <View testID="overview-sessions-failed">
            <Notice
              tone="danger"
              action={{
                label: 'Try again',
                onPress: retrySessions,
                loading: retryingSessions,
                testID: 'overview-sessions-retry',
              }}>
              {`${first}’s sessions couldn’t be loaded.`}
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
              title="Nothing booked"
              subtitle={`Book ${first}’s next session.`}
              leading={<IconTile icon="calendar-clear-outline" />}
              compact
              last
            />
            <View style={{ flexDirection: 'row', gap: Spacing.two, padding: Spacing.gutter, paddingTop: 0 }}>
              <Button title="Book" variant="secondary" size="small" onPress={book} style={{ flex: 1 }} />
              <Button
                title="Book weekly"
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
            title="Nothing booked"
            message={archived ? 'Archived clients can’t be booked.' : 'Paused clients can’t be booked.'}
          />
        )}
      </Section>

      {row && (row.plan_planned_week > 0 || row.program_id) ? (
        <Section title="Plan this week">
          <Group>
            <ListRow
              title={planTitle(row, today)}
              subtitle={
                row.plan_planned_week
                  ? linked && row.plan_done_week != null
                    ? `${row.plan_done_week} of ${row.plan_planned_week} done`
                    : `${row.plan_planned_week} ${row.plan_planned_week === 1 ? 'workout' : 'workouts'}`
                  : 'Nothing due this week'
              }
              leading={<IconTile icon="barbell-outline" />}
              onPress={() => onTab('plan')}
              last
            />
          </Group>
        </Section>
      ) : null}

      {row && row.unanswered_check_ins > 0 && row.unanswered_since ? (
        <Section title="Waiting for you">
          <Group>
            <ListRow
              // The day and the month stay together on one line.
              title={`Check-in waiting since ${dayMonth(new Date(row.unanswered_since)).replace(' ', '\u00a0')}`}
              titleLines={2}
              subtitle={
                row.unanswered_check_ins > 1 ? `${row.unanswered_check_ins} check-ins to answer` : 'Reply to it'
              }
              leading={<IconTile icon="chatbox-ellipses-outline" />}
              onPress={() => onTab('progress', row.unanswered_check_in_id ?? undefined)}
              last
            />
          </Group>
        </Section>
      ) : null}

      {(sessions && !listed.length) || (!sessions && sessionsFailed) ? null : (
        <Section
          title="Sessions"
          action={{
            label: 'See all',
            onPress: () => router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id } }),
            accessibilityLabel: `See all sessions with ${first}`,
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
                      {part === sessions.next ? 'Coming up' : 'Recent'}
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

      <Section title="About">
        <Group>
          {client.phone ? (
            <ListRow
              title={client.phone}
              leading={<IconTile icon="call-outline" />}
              onPress={() => setPhoneSheet(true)}
              accessibilityLabel={`Phone ${client.phone}. Call, WhatsApp or copy`}
              compact
            />
          ) : null}
          {client.email ? (
            <ListRow
              title={client.email}
              leading={<IconTile icon="mail-outline" />}
              accessibilityLabel={`Email ${client.email}`}
              compact
            />
          ) : null}
          <ListRow
            title="Session price"
            subtitle={
              <Text variant="footnote" tone="secondary" style={Tabular}>
                {price.cents == null
                  ? 'Not set'
                  : `${priceText} · ${price.own ? `${first}’s own price` : 'your usual price'}`}
              </Text>
            }
            leading={<IconTile icon="cash-outline" />}
            onPress={onPrice}
            accessibilityLabel={`Session price: ${
              price.cents == null
                ? 'not set'
                : `${spokenMoney(price.cents, currency)}, ${price.own ? 'own price' : 'usual price'}`
            }`}
            testID="overview-price"
            compact
          />
          <ListRow
            title="Voltrix"
            subtitle={
              linked && row?.joined_at ? `Joined ${dayMonth(new Date(row.joined_at))}` : APP_STATUS_LABELS[status]
            }
            leading={<IconTile icon="phone-portrait-outline" />}
            compact
          />
          {healthRow}
          {linked && bookingOn && !archived && !paused && booksInApp == null && rowLoad === 'loading' ? (
            // Whether they book stays unsaid, and the switch away, until the overview row says. Two lines and the
            // switch's room stand in for them, so the row is already the height it will be.
            <ListRow
              title="Books in Voltrix"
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
              accessibilityLabel="Books in Voltrix: loading"
              testID="overview-self-booking-loading"
              compact
            />
          ) : linked && bookingOn && !archived && (paused || booksInApp != null) ? (
            <ListRow
              title="Books in Voltrix"
              subtitle={
                paused
                  ? `Paused clients can’t book. Unpause ${first} to let them book.`
                  : booksInApp
                    ? `${first} can book your open times in Voltrix.`
                    : `${first} can’t book in Voltrix. You book for them.`
              }
              subtitleLines={2}
              leading={<IconTile icon="calendar-number-outline" />}
              trailing={
                <Toggle
                  accessibilityLabel="Books in Voltrix"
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
                title="Voltrix account"
                leading={<IconTile icon="person-circle-outline" />}
                subtitle={
                  <View style={{ gap: 2 }}>
                    <Text variant="footnote" tone="secondary" numberOfLines={1}>
                      {row.account_name}
                    </Text>
                    {sameName(row.account_name, fullName(client)) ? null : (
                      <Text variant="footnote" tone="tertiary">
                        Not who you expected? Ask {first}, and archive this client if it’s someone else.
                      </Text>
                    )}
                  </View>
                }
                compact
              />
            </View>
          ) : null}
          <ListRow
            title={`Client since ${monthYear(new Date(client.created_at))}`}
            leading={<IconTile icon="time-outline" />}
            compact
            last
          />
        </Group>
      </Section>

      <Section
        title="Notes"
        action={{
          label: client.notes ? 'Edit' : 'Add',
          onPress: onEdit,
          accessibilityLabel: client.notes ? 'Edit notes' : 'Add notes',
        }}>
        <Card onPress={onEdit} accessibilityLabel={client.notes ? `Notes: ${client.notes}. Edit` : 'Add notes'}>
          <Text variant="callout" tone={client.notes ? 'primary' : 'secondary'} numberOfLines={6}>
            {client.notes || 'Injuries, preferences, anything useful to remember.'}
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
            title="Call"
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
              title="WhatsApp"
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
            title="Copy number"
            leading={<IconTile icon="copy-outline" />}
            chevron={false}
            compact
            last
            onPress={async () => {
              setPhoneSheet(false);
              await Clipboard.setStringAsync(client.phone ?? '');
              toast('Number copied');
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

// When they last logged a workout, short enough for the strip ("Today", "Yesterday", "3 days"), and the
// words a screen reader says.
function lastWorkout(day: string | null, today: string) {
  if (!day) return { value: 'None yet', spoken: 'No workout logged yet' };
  const days = Math.max(0, daysBetween(day, today));
  if (days === 0) return { value: 'Today', spoken: 'Last workout today' };
  if (days === 1) return { value: 'Yesterday', spoken: 'Last workout yesterday' };
  return { value: `${days}\u00a0days`, spoken: `Last workout ${days} days ago` };
}

// When they last checked in: "Today", "Yesterday", "4 days", as Last workout. Until the check-in's own
// time has loaded, the week it is for: "This week", "Last week", "3 weeks".
function lastCheckIn(week: string | null, sentAt: string | null, today: string) {
  if (!week) return { value: 'None yet', spoken: 'No check-in yet' };
  if (sentAt) {
    const days = Math.max(0, daysBetween(dayKey(new Date(sentAt)), today));
    if (days === 0) return { value: 'Today', spoken: 'Last check-in today' };
    if (days === 1) return { value: 'Yesterday', spoken: 'Last check-in yesterday' };
    return { value: `${days}\u00a0days`, spoken: `Last check-in ${days} days ago` };
  }
  const weeks = Math.max(0, Math.round(daysBetween(week, mondayOf(today)) / 7));
  if (weeks === 0) return { value: 'This week', spoken: 'Checked in this week' };
  if (weeks === 1) return { value: 'Last week', spoken: 'Last checked in last week' };
  return { value: `${weeks}\u00a0weeks`, spoken: `Last check-in ${weeks} weeks ago` };
}

function planTitle(row: OverviewRow, today: string) {
  if (!row.program_id || !row.program_name || !row.program_starts_on || !row.program_weeks) return 'This week’s plan';
  const where = programWeek(
    { starts_on: row.program_starts_on, weeks: row.program_weeks, ends_on: row.program_ends_on },
    today,
  );
  if (!where.started) return `${row.program_name} · Starts ${longDate(fromDayKey(row.program_starts_on))}`;
  return `${row.program_name} · Week ${where.week} of ${where.weeks}`;
}

// The client's next booked session: when, where, and Join while the call is on.
function NextSession({ session, name, onApp, now }: { session: Session; name: string; onApp: boolean; now: Date }) {
  const start = new Date(session.starts_at);
  const end = endOf(session);
  const place = session.online ? 'Video call' : session.location;
  return (
    <Card
      onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: session.id } })}
      accessibilityLabel={`Next session: ${longDate(start)}, ${timeRange(start, end)}${place ? `, ${place}` : ''}`}
      footer={canJoin(session, now.getTime()) ? <JoinCall session={session} name={name} onApp={onApp} /> : null}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
        <Text variant="headline" style={{ flex: 1 }}>
          {longDate(start)}
        </Text>
        <DirIcon name="chevron-forward" size={16} color={Colors.textTertiary} />
      </View>
      <Text variant="callout" style={[Tabular, { marginTop: Spacing.one }]}>
        {timeRange(start, end)}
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
            {`Every ${weekdayLong(start)} at ${time24(start)}`}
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
      headline = 'Invite sent';
      callout = client.invite_shared_at
        ? `You sent ${first} an invite ${waitedFor(client.invite_shared_at, now.getTime())} ago. They connect by entering the code from your message.`
        : `${first} has a Voltrix account with ${client.email}. Your invite is on their Home screen.`;
      button = <Button title="Send again" variant="secondary" icon="logo-whatsapp" onPress={onInvite} />;
      break;
    case 'declined':
      headline = `${first} said no to your invite`;
      callout = 'You’re not linked. You can invite them again when they’re ready.';
      button = <Button title="Invite again" variant="secondary" icon="logo-whatsapp" onPress={onInvite} />;
      break;
    case 'left':
      headline = client.invite_answered_at
        ? `${first} left on ${dayMonth(new Date(client.invite_answered_at))}`
        : `${first} left`;
      callout = `You no longer see their food diary, workouts, progress, check-ins, habits, chat or calls. Your notes, sessions and plans stay here. Only ${first} can rejoin on this client.`;
      button = <Button title="Invite again" variant="secondary" icon="logo-whatsapp" onPress={onInvite} />;
      break;
    case 'gone':
      headline = `${first} deleted their Voltrix account`;
      callout = 'Their chat and history stay with this client. To work with them again, add them as a new client.';
      button = (
        <Button
          title="Add as a new client"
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
      headline = 'Not on Voltrix yet';
      callout = `Invite ${first} on WhatsApp. They get the app and a code to connect with you.${
        client.email ? ` They can also sign up with ${client.email}.` : ''
      }`;
      button = <Button title="Invite on WhatsApp" icon="logo-whatsapp" onPress={onInvite} />;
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
// as "Loading".
function MoneyLoading() {
  return (
    <Group>
      <View accessible accessibilityLabel="Loading">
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
