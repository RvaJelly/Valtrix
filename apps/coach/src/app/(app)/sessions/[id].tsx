import { router, Stack, useLocalSearchParams } from 'expo-router';
import { cloneElement, useEffect, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';

import { HeaderTextButton } from '@/components/header-button';
import { canJoin, JoinCall } from '@/components/join-call';
import { PaySheet, type PayItem } from '@/components/pay-sheet';
import { PriceField } from '@/components/price-field';
import { repeatEndArgs, RepeatSheet } from '@/components/repeat-sheet';
import { ScopeSheet } from '@/components/scope-sheet';
import { SessionForm, type SessionInput } from '@/components/session-form';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Section,
  Segmented,
  Skeleton,
  StatusPill,
  Text,
  TextLink,
  type StatusTone,
} from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { T, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChat } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { dayOffset, timeRange, unitText } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney, moneyInput, parseMoney, priceFor, priceLabel } from '@/lib/money';
import { useGoBack } from '@/lib/nav';
import { loadOverview } from '@/lib/overview';
import { packFor } from '@/lib/pack-rules';
import { loadPacks, type Pack } from '@/lib/packs';
import type { PayMethod } from '@/lib/paid';
import { refreshReminders } from '@/lib/reminders';
import { clockTime, isSameWeekRefusal, repeatLabel, weekdayCode } from '@/lib/repeat-rules';
import { loadRepeat, moveThisAndLater, repeatClashes, stopRepeat, StopUnfinished, type Repeat } from '@/lib/repeats';
import { saveError } from '@/lib/save-error';
import {
  addDays,
  canMark,
  dayKey,
  endOf,
  formatDay,
  SESSION_COLUMNS,
  ownName,
  sessionName,
  STATUS_KEYS,
  timeKey,
  type Session,
  type SessionStatus,
} from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { dayFromKey, HOME_ZONE, zonedParts } from '@/lib/zones';

const PILLS: Partial<Record<SessionStatus, StatusTone>> = {
  completed: 'success',
  cancelled: 'neutral',
  no_show: 'warning',
};

// The status control, one choice for each status: Booked / Done / No-show / Cancelled. No-show shows
// once the session has started, and never for the trainer's own time (no client to miss it).
const CHOICES: readonly SessionStatus[] = ['scheduled', 'completed', 'no_show', 'cancelled'];
// The window of the no-show count the overview gives (`no_shows_30d`, public.clients_overview): a number in the
// toast's sentence is an argument, never a digit in its text (design-worldwide 4.4).
const NO_SHOW_WINDOW_DAYS = 30;

// A price as a message's arguments: { cost: 'price', price: 'R400' }, or cost 'free' (0) or 'none'.
function costArgs(cents: number | null, currency: string): { cost: 'price' | 'free' | 'none'; price: string } {
  if (cents == null) return { cost: 'none', price: '' };
  if (cents === 0) return { cost: 'free', price: '' };
  return { cost: 'price', price: formatMoney(cents, currency) };
}

// A way of paying as a message's code: 'other' is a select's own fallback, so the method Other is 'otherWay'.
function methodCode(method: PayMethod | null | undefined) {
  return method === 'other' ? 'otherWay' : (method ?? 'none');
}

// Monday 1 … Sunday 7 for a moment on the phone's clock.
function isoWeekday(d: Date) {
  return ((d.getDay() + 6) % 7) + 1;
}

function loadSession(id: string) {
  return supabase.from('sessions').select(SESSION_COLUMNS).eq('id', id).maybeSingle();
}

// The client's own price (null when they have none). Errors are thrown, so a failed read is never "no price".
async function loadClientPrice(clientId: string) {
  const { data, error } = await supabase.from('clients').select('session_price_cents').eq('id', clientId).maybeSingle();
  if (error) throw error;
  return (data as { session_price_cents: number | null } | null)?.session_price_cents ?? null;
}

// "Marked done Thu 8 Oct, 19:05".
function markedNote(s: Session) {
  if (!s.marked_at || s.status === 'scheduled') return null;
  const status = s.status === 'completed' ? 'completed' : s.status === 'no_show' ? 'noShow' : 'cancelled';
  return t('coach.calendar.session.markedNote', { status, at: new Date(s.marked_at) });
}

export default function SessionDetail() {
  const goBack = useGoBack();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // Deleting, so a second tap on a slow connection does nothing.
  const [deleting, setDeleting] = useState(false);
  // A status change on its way to the server; taps in the meantime are ignored.
  const saving = useRef(false);
  const { chats } = useChat();
  const { profile } = useAuth();
  const [pricing, setPricing] = useState(false);
  // The client's own price, for "Use {first}’s price", with whose it is: null when they have none.
  const [loadedPrice, setLoadedPrice] = useState<{ client: string; cents: number | null } | null>(null);
  // The client whose price couldn't be read (the sheet then offers no price of theirs, and stops waiting for one).
  const [priceFailedFor, setPriceFailedFor] = useState<string | null>(null);
  // The repeat this session belongs to, the client's packs, and the sheets that change them.
  const [repeat, setRepeat] = useState<Repeat | null>(null);
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [paying, setPaying] = useState<PayItem | null>(null);
  const [repeatOpen, setRepeatOpen] = useState(false);
  // Editing a repeat session asks "Change which sessions?" (or goes straight to this and later from
  // the repeat sheet); deleting one asks "Remove which sessions?".
  const [editScope, setEditScope] = useState<'ask' | 'later'>('ask');
  const [scope, setScope] = useState<{ kind: 'edit'; input: SessionInput } | { kind: 'remove' } | null>(null);
  const [laterLine, setLaterLine] = useState<string | null>(null);
  // The later sessions' clash check couldn't be done; Try again runs it once more.
  const [laterClashFailed, setLaterClashFailed] = useState(false);
  const [recounting, setRecounting] = useState(false);
  // The scope sheet's latest count, so an answer from an earlier opening can't replace it.
  const laterAsk = useRef(0);
  // "This and later" was refused for a day outside the week: the scope sheet says why next time.
  const [laterRefused, setLaterRefused] = useState(false);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    loadSession(id).then(({ data, error }) => {
      if (error) setError(plainError(error));
      else if (!data) setError(t('coach.calendar.session.notFound'));
      else setSession(data as unknown as Session);
    });
  }, [id]);

  async function reload() {
    const { data } = await loadSession(id);
    if (data) setSession(data as unknown as Session);
    return (data as unknown as Session | null) ?? null;
  }

  const seriesId = session?.series_id ?? null;
  useEffect(() => {
    if (!seriesId) return;
    let alive = true;
    loadRepeat(seriesId)
      .then((r) => alive && setRepeat(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [seriesId]);
  // The repeat as it is now, after this and later moved, or it stopped or got a new end.
  function reloadRepeat() {
    if (!seriesId) return;
    loadRepeat(seriesId)
      .then((r) => setRepeat(r))
      .catch(() => {});
  }

  const clientId = session?.client_id ?? null;
  // Undefined until this client's price has loaded.
  const clientPrice = clientId && loadedPrice?.client === clientId ? loadedPrice.cents : undefined;
  useEffect(() => {
    if (!clientId) return;
    let alive = true;
    loadClientPrice(clientId).then(
      (cents) => alive && setLoadedPrice({ client: clientId, cents }),
      () => alive && setPriceFailedFor(clientId),
    );
    loadPacks(clientId)
      .then((list) => alive && setPacks(list))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [clientId]);

  function reloadPacks() {
    if (clientId) loadPacks(clientId).then(setPacks, () => {});
  }

  // The price sheet offers the client's price only once it is known; a read that failed is tried again here.
  function openPrice() {
    setPricing(true);
    if (clientId && clientPrice === undefined) {
      setPriceFailedFor(null);
      loadClientPrice(clientId).then(
        (cents) => setLoadedPrice({ client: clientId, cents }),
        () => setPriceFailedFor(clientId),
      );
    }
  }

  // The status changes at once and is saved behind it; a failure puts it back. The toast offers Undo,
  // so a slip of the thumb (Cancelled instead of Done) is one tap to put right.
  async function changeStatus(status: SessionStatus, before: SessionStatus, undoable: boolean) {
    if (saving.current || !session) return;
    saving.current = true;
    if (status === 'completed') haptic.success();
    else haptic.select();
    setError(null);
    const markedBefore = session.marked_at;
    const marked = status === 'scheduled' ? null : new Date().toISOString();
    setSession((s) => (s ? { ...s, status, marked_at: marked } : s));
    const { error } = await supabase.from('sessions').update({ status }).eq('id', id);
    saving.current = false;
    if (error) {
      haptic.warning();
      setSession((s) => (s ? { ...s, status: before, marked_at: markedBefore } : s));
      return setError(plainError(error));
    }
    refreshReminders();
    let words = t('coach.calendar.session.markedToast', { status: status === 'no_show' ? 'noShow' : status });
    // A second no-show in 30 days is worth knowing about.
    if (status === 'no_show' && session.client_id) {
      const rows = await loadOverview(dayKey(new Date()), session.client_id).catch(() => null);
      const count = rows?.[0]?.no_shows_30d ?? 0;
      const first = session.clients?.first_name;
      if (count >= 2)
        words = t('coach.calendar.session.noShowAgain', {
          person: first ? 'named' : 'unknown',
          first: first ?? '',
          count,
          days: NO_SHOW_WINDOW_DAYS,
        });
    }
    toast(
      words,
      undoable
        ? { action: { label: t('coach.calendar.session.undo'), onPress: () => changeStatus(before, status, false) } }
        : undefined,
    );
  }

  function setStatus(status: SessionStatus) {
    if (!session || status === session.status) return;
    changeStatus(status, session.status, true);
  }

  async function remove() {
    if (
      deleting ||
      !(await confirm(
        t('coach.calendar.session.deleteAsk.title'),
        t('coach.calendar.session.deleteAsk.body'),
        t('coach.calendar.session.deleteAsk.confirm'),
      ))
    )
      return;
    setDeleting(true);
    setError(null);
    const { error } = await supabase.from('sessions').delete().eq('id', id);
    if (error) {
      setDeleting(false);
      return setError(plainError(error));
    }
    haptic.success();
    refreshReminders();
    goBack('/calendar');
  }

  // How many booked sessions of the repeat this one and the later ones are, for the scope sheet. A count or clash
  // check that couldn't be done says so, never "0 booked sessions" or no clashes. Asked `again` (Try again), the
  // line shown stays until the new answer.
  async function countLater(input?: SessionInput, again = false) {
    if (!session?.series_id) return;
    const ask = ++laterAsk.current;
    if (!again) {
      setLaterLine(null);
      setLaterClashFailed(false);
    }
    const from = new Date(session.starts_at);
    const [{ count, error: countError }, clashes] = await Promise.all([
      supabase
        .from('sessions')
        .select('id', { count: 'exact', head: true })
        .eq('series_id', session.series_id)
        .eq('status', 'scheduled')
        .gte('starts_at', session.starts_at),
      input
        ? repeatClashes(
            new Date(input.starts_at),
            input.duration_minutes,
            repeat?.ends_on ?? null,
            session.series_id,
          ).catch(() => 'failed' as const)
        : Promise.resolve([]),
    ]);
    if (ask !== laterAsk.current) return;
    const days = Array.isArray(clashes) ? new Set(clashes.map((c) => c.day)).size : 0;
    setLaterLine(
      t('coach.calendar.session.later', {
        booked: countError || count == null ? 'unknown' : 'counted',
        count: count ?? 0,
        from,
        clashes: days,
      }),
    );
    // A clash check that couldn't be done shows as its own notice, which large text never cuts off.
    setLaterClashFailed(clashes === 'failed');
  }

  async function recountLater() {
    if (scope?.kind !== 'edit') return;
    setRecounting(true);
    await countLater(scope.input, true);
    setRecounting(false);
  }

  // Only this session changes.
  async function saveOnly(input: SessionInput) {
    const { error } = await supabase.from('sessions').update(input).eq('id', id);
    if (error) return saveError(error);
    refreshReminders();
    // Stay on the session: show what was saved and say so.
    await reload();
    setEditing(false);
    toast(t('coach.calendar.session.updated'));
    return null;
  }

  // This session and the later ones move; the client, price and notes change on this one only. Asked from the scope
  // sheet, a refusal for a day outside the week makes the sheet say why next time.
  async function saveLater(input: SessionInput, fromScope = false) {
    if (!session) return null;
    try {
      const moved = await moveThisAndLater(
        session.id,
        new Date(input.starts_at),
        input.duration_minutes,
        input.location,
        input.online,
      );
      const own: Partial<SessionInput> = {};
      if (input.client_id !== session.client_id) own.client_id = input.client_id;
      if (input.title !== session.title) own.title = input.title;
      if (input.notes !== session.notes) own.notes = input.notes;
      if ('price_cents' in input) own.price_cents = input.price_cents;
      if (Object.keys(own).length) {
        const { error } = await supabase.from('sessions').update(own).eq('id', id);
        if (error) throw error;
      }
      haptic.success();
      refreshReminders();
      await reload();
      reloadRepeat();
      setLaterRefused(false);
      setEditing(false);
      setEditScope('ask');
      toast(t('coach.calendar.session.moved', { count: moved }));
      return null;
    } catch (e) {
      if (fromScope && isSameWeekRefusal(e)) setLaterRefused(true);
      return plainError(e, t('coach.calendar.session.moveFailed'));
    }
  }

  async function saveEdit(input: SessionInput) {
    if (!session) return null;
    const moved =
      new Date(input.starts_at).getTime() !== new Date(session.starts_at).getTime() ||
      input.duration_minutes !== session.duration_minutes ||
      input.location !== session.location ||
      input.online !== session.online;
    if (session.series_id && editScope === 'later') return saveLater(input);
    if (session.series_id && moved) {
      setEditing(false);
      setScope({ kind: 'edit', input });
      countLater(input);
      return null;
    }
    return saveOnly(input);
  }

  async function chooseScope(later: boolean) {
    const chosen = scope;
    setScope(null);
    if (!chosen) return;
    if (chosen.kind === 'remove') return later ? stop() : remove();
    const problem = later ? await saveLater(chosen.input, true) : await saveOnly(chosen.input);
    if (problem) {
      haptic.warning();
      setError(problem);
    }
  }

  // Stops the repeat from this session's day: its booked sessions from then on go.
  async function stop() {
    if (!session?.series_id || stopping) return;
    const first = session.clients?.first_name ?? '';
    const person = first ? 'named' : 'unknown';
    const ok = await confirm(
      t('coach.calendar.session.stopAsk.title', { person, first }),
      t('coach.calendar.session.stopAsk.body', { person, first, from: start0() }),
      t('coach.calendar.session.stopAsk.confirm'),
    );
    if (!ok) return;
    setRepeatOpen(false);
    const fromDay = zonedParts(start0(), repeat?.time_zone || profile?.time_zone || HOME_ZONE).day;
    const seriesOf = session.series_id;
    const wasBooked = session.status === 'scheduled';
    setStopping(true);
    const run = async (): Promise<void> => {
      try {
        const n = await stopRepeat(seriesOf, fromDay);
        haptic.success();
        refreshReminders();
        toast(t('coach.calendar.session.stopped', { count: n }));
        if (wasBooked) goBack('/calendar');
        else {
          setRepeat((r) => (r ? { ...r, ends_on: fromDay } : r));
          await reload();
          reloadRepeat();
        }
      } catch (e) {
        haptic.warning();
        if (e instanceof StopUnfinished) toast(e.message, { action: { label: t('coach.calendar.tryAgain'), onPress: run } });
        else setError(plainError(e, t('coach.calendar.session.stopFailed')));
      }
    };
    await run();
    setStopping(false);
  }

  function start0() {
    return new Date(session!.starts_at);
  }

  function askRemove() {
    if (session?.series_id) {
      setScope({ kind: 'remove' });
      countLater();
    } else remove();
  }

  if (!session) {
    return error ? (
      <EmptyState
        icon="calendar-clear-outline"
        title={t('coach.calendar.session.missing.title')}
        message={error}
        action={
          <Button
            title={t('coach.calendar.session.missing.back')}
            variant="secondary"
            onPress={() => goBack('/calendar')}
          />
        }
      />
    ) : (
      <View style={styles.content}>
        <Card hero style={{ gap: Spacing.tight }}>
          <Skeleton width={80} height={14} />
          <Skeleton width="70%" height={26} />
          <Skeleton width={140} height={20} />
          <Skeleton width={110} height={16} />
        </Card>
        <Skeleton height={40} radius={20} />
      </View>
    );
  }

  const start = new Date(session.starts_at);
  const end = endOf(session);
  const name = sessionName(session);
  // The client's name for the sentences shown only for a session with a client.
  const clientName = ownName(session);
  const now = new Date();
  const markable = canMark(session, now.getTime());
  const pill = PILLS[session.status];
  const onApp = !!session.clients?.user_id;
  const joinable = canJoin(session, new Date().getTime());
  const place = session.online
    ? t('coach.calendar.session.videoCall')
    : session.location || t('coach.calendar.session.noPlace');
  // Done and a no-show only make sense once the session has (nearly) started, and a no-show only with a client.
  const canNoShow = (markable && !!session.client_id) || session.status === 'no_show';
  const choices = CHOICES.filter((value) => value !== 'no_show' || canNoShow).map((value) => ({
    value,
    label: t(STATUS_KEYS[value]),
    accessibilityLabel: value === 'no_show' ? t('coach.calendar.session.noShowSpoken') : undefined,
    disabled: value === 'completed' && !markable && session.status !== 'completed',
  }));
  const note =
    markable || session.status !== 'scheduled'
      ? markedNote(session)
      : session.client_id
        ? t('coach.calendar.session.markLater.client')
        : t('coach.calendar.session.markLater.own');
  const currency = profile?.currency ?? 'ZAR';
  const showPrice = !!session.client_id || session.price_cents != null;
  const price = priceLabel(session.price_cents, session.currency ?? currency);
  // The client's first name in sentences: 'unknown' when it couldn't be read, and the sentence says "the client".
  const first = session.clients?.first_name ?? '';
  const person = first ? 'named' : 'unknown';
  const zone = repeat?.time_zone || profile?.time_zone || HOME_ZONE;
  const clock = zonedParts(start, zone);
  const onPack = session.pack_id ? (packs?.find((p) => p.id === session.pack_id) ?? null) : null;
  // A pack the session could use (not on one, not paid): "Use {first}’s pack" in the price sheet.
  const usablePack =
    !session.pack_id && !session.paid_on && session.client_id && session.status !== 'cancelled'
      ? packFor(packs ?? [], clock.day)
      : null;
  const priced = (session.price_cents ?? 0) > 0;
  const showPayment =
    !!session.client_id && !session.pack_id && priced && (session.status !== 'cancelled' || !!session.paid_on);
  const payItem: PayItem = {
    kind: 'session',
    id: session.id,
    paid_on: session.paid_on,
    paid_method: session.paid_method,
  };
  const cancelledBy =
    session.status === 'cancelled' && session.cancelled_by && session.marked_at
      ? t('coach.calendar.session.cancelledBy', { person, first, at: new Date(session.marked_at) })
      : null;
  const created = session.created_at ? new Date(session.created_at) : null;
  // When the client booked it: under a minute ago, a relative time, or the day when over a week ago.
  const age = !created
    ? 'unknown'
    : !(now.getTime() - created.getTime() >= 60_000)
      ? 'now'
      : dayOffset(created, now) <= -7
        ? 'old'
        : 'recent';
  const canRepeat = !session.series_id && !!session.client_id && start > now && session.status !== 'cancelled';
  const bookAgain = () =>
    router.push({
      pathname: '/sessions/new',
      params: {
        clientId: session.client_id ?? undefined,
        date: dayKey(addDays(start, 7)),
        time: timeKey(start),
        duration: String(session.duration_minutes),
        location: session.location ?? undefined,
        online: session.online ? '1' : undefined,
      },
    });

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerTitle: '',
          headerRight: () => (
            <HeaderTextButton
              title={t('coach.calendar.session.edit')}
              accessibilityLabel={t('coach.calendar.session.editSpoken')}
              onPress={() => setEditing(true)}
              testID="session-edit"
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card hero style={{ gap: Spacing.tight }}>
          <View style={styles.top}>
            <Text variant="label" tone="secondary" style={{ flex: 1 }}>
              {formatDay(start)}
            </Text>
            {pill ? <StatusPill tone={pill} label={t(STATUS_KEYS[session.status])} /> : null}
          </View>
          <Text
            variant="title"
            numberOfLines={3}
            accessibilityRole="header"
            style={session.status === 'cancelled' ? styles.struck : undefined}>
            {name}
          </Text>
          <View style={{ gap: Spacing.one }}>
            <Text variant="headline" style={Tabular}>
              <T
                k="coach.calendar.session.timeLength"
                args={{ range: timeRange(start, end), length: unitText(session.duration_minutes, 'minute') }}
                tags={{
                  length: (words) => (
                    <Text variant="callout" tone="secondary">
                      {words}
                    </Text>
                  ),
                }}
              />
            </Text>
            <View style={styles.place}>
              <Ionicons
                name={session.online ? 'videocam-outline' : 'location-outline'}
                size={16}
                color={Colors.textSecondary}
              />
              <Text variant="callout" tone="secondary" numberOfLines={2} style={{ flex: 1 }}>
                {place}
              </Text>
            </View>
            {session.series_id ? (
              <View style={styles.place} testID="session-repeat-line">
                <Ionicons name="repeat-outline" size={14} color={Colors.textSecondary} />
                <Text variant="footnote" tone="secondary" style={[Tabular, { flex: 1 }]}>
                  {repeatLabel(repeat?.weekday ?? clock.weekday, repeat?.start_time.slice(0, 5) ?? clock.time)}
                </Text>
              </View>
            ) : null}
          </View>
          {joinable || (session.client_id && onApp) ? (
            <View style={styles.actions}>
              <JoinCall
                session={session}
                name={name}
                avatar={chats.find((c) => c.chat_id === session.client_id)?.other_avatar}
                onApp={onApp}
              />
              {session.client_id && onApp ? (
                <Button
                  title={t('coach.calendar.session.message')}
                  icon="chatbubble-outline"
                  variant="secondary"
                  size="medium"
                  accessibilityLabel={t('coach.calendar.session.messageSpoken', { name: clientName })}
                  onPress={() => router.push({ pathname: '/chat/[id]', params: { id: session.client_id!, name } })}
                />
              ) : null}
            </View>
          ) : null}
        </Card>
        {session.client_id ? (
          <View style={styles.again}>
            <Button
              title={t('coach.calendar.session.bookAgain')}
              icon="add-circle-outline"
              variant="secondary"
              size="small"
              onPress={bookAgain}
              accessibilityLabel={t('coach.calendar.session.bookAgainSpoken', {
                name: clientName,
                weekday: weekdayCode(isoWeekday(addDays(start, 7))),
              })}
              testID="session-book-again"
            />
            {canRepeat ? (
              <Button
                title={t('coach.calendar.session.repeatWeekly')}
                icon="repeat-outline"
                variant="ghost"
                size="small"
                onPress={() => router.push({ pathname: '/sessions/new', params: { repeatFrom: session.id } })}
                testID="session-repeat"
              />
            ) : null}
          </View>
        ) : null}

        <Section title={t('coach.calendar.session.status')}>
          <Segmented options={choices} value={session.status} onChange={setStatus} testID="session-status" />
          {cancelledBy || note ? (
            <Text variant="footnote" tone="secondary" testID="session-mark-note">
              {cancelledBy ?? note}
            </Text>
          ) : null}
          {session.status === 'cancelled' && session.paid_on && !session.pack_id ? (
            <Text variant="footnote" tone="secondary">
              {t('coach.calendar.session.paidCancelled')}
            </Text>
          ) : null}
        </Section>

        <Details
          rows={[
            session.client_id ? (
              <ListRow
                key="client"
                title={name}
                subtitle={t('coach.calendar.session.client')}
                leading={<IconTile icon="person-outline" />}
                onPress={() => router.push({ pathname: '/clients/[id]', params: { id: session.client_id! } })}
                accessibilityLabel={t('coach.calendar.session.clientSpoken', { name: clientName })}
                compact
              />
            ) : null,
            showPrice && session.pack_id && session.status === 'cancelled' ? (
              // A cancelled session gives its place back to the pack: nothing was used or charged.
              <ListRow
                key="price"
                title={t('coach.calendar.session.price.title')}
                titleLines={0}
                subtitle={t('coach.calendar.session.price.backOnPack', { person, first })}
                subtitleLines={0}
                leading={<IconTile icon="cash-outline" />}
                trailing={
                  <Text variant="callout" tone="secondary">
                    {t('coach.calendar.session.price.notCharged')}
                  </Text>
                }
                testID="session-price"
                compact
              />
            ) : showPrice ? (
              <ListRow
                key="price"
                title={t('coach.calendar.session.price.title')}
                titleLines={0}
                subtitle={session.pack_id ? t('coach.calendar.session.price.fromPack', { person, first }) : undefined}
                subtitleLines={0}
                leading={<IconTile icon="cash-outline" />}
                trailing={
                  <Text variant="callout" tone={price ? 'primary' : 'tertiary'} style={Tabular}>
                    {price ?? t('coach.calendar.session.price.none')}
                  </Text>
                }
                onPress={openPrice}
                accessibilityLabel={t('coach.calendar.session.price.spoken', {
                  pack: session.pack_id ? person : 'none',
                  ...costArgs(session.price_cents, session.currency ?? currency),
                  first,
                })}
                testID="session-price"
                compact
              />
            ) : null,
            showPayment ? (
              session.paid_on ? (
                <ListRow
                  key="payment"
                  title={t('coach.calendar.session.payment.title')}
                  titleLines={0}
                  subtitle={t('coach.calendar.session.payment.paidOn', {
                    method: methodCode(session.paid_method),
                    paid: dayFromKey(session.paid_on),
                  })}
                  subtitleLines={0}
                  leading={<IconTile icon="checkmark-circle-outline" />}
                  trailing={
                    <Text variant="callout" tone="secondary">
                      {t('coach.calendar.session.payment.paid')}
                    </Text>
                  }
                  onPress={() => setPaying(payItem)}
                  testID="session-payment"
                  compact
                />
              ) : (
                <ListRow
                  key="payment"
                  title={t('coach.calendar.session.payment.title')}
                  titleLines={0}
                  subtitle={t('coach.calendar.session.payment.notPaid')}
                  subtitleLines={0}
                  leading={<IconTile icon="wallet-outline" />}
                  trailing={
                    <Button
                      title={t('coach.calendar.session.payment.markPaid')}
                      variant="secondary"
                      size="small"
                      onPress={() => setPaying(payItem)}
                      testID="session-mark-paid"
                    />
                  }
                  testID="session-payment"
                  compact
                />
              )
            ) : null,
            session.pack_id && session.status !== 'cancelled' ? (
              <ListRow
                key="pack-payment"
                title={t('coach.calendar.session.payment.title')}
                titleLines={0}
                // The whole line under the title, so the day is never cut short.
                subtitle={t('coach.calendar.session.payment.pack', {
                  state: onPack?.paid_on ? 'paid' : onPack ? 'unpaid' : 'unknown',
                  paid: onPack?.paid_on ? dayFromKey(onPack.paid_on) : start,
                })}
                subtitleLines={0}
                leading={<IconTile icon="albums-outline" />}
                onPress={() => router.push({ pathname: '/clients/[id]/money', params: { id: session.client_id! } })}
                testID="session-payment"
                compact
              />
            ) : null,
            session.series_id ? (
              <ListRow
                key="repeat"
                title={t('coach.calendar.session.repeats')}
                titleLines={0}
                subtitle={
                  repeat
                    ? t('coach.calendar.repeat.startEnd', {
                        start: clockTime(repeat.start_time.slice(0, 5)),
                        ...repeatEndArgs(repeat),
                      })
                    : undefined
                }
                subtitleLines={0}
                leading={<IconTile icon="repeat-outline" />}
                trailing={
                  <Text variant="callout" tone="secondary">
                    {t('coach.calendar.session.repeatsEvery', { weekday: weekdayCode(repeat?.weekday ?? clock.weekday) })}
                  </Text>
                }
                onPress={repeat ? () => setRepeatOpen(true) : undefined}
                testID="session-repeat-row"
                compact
              />
            ) : null,
            session.booked_by ? (
              <ListRow
                key="booked-by"
                title={t('coach.calendar.session.bookedBy.title')}
                titleLines={0}
                subtitle={t('coach.calendar.session.bookedBy.line', { person, first, age, when: created ?? now })}
                subtitleLines={0}
                leading={<IconTile icon="phone-portrait-outline" />}
                compact
              />
            ) : null,
            session.client_note ? (
              <ListRow
                key="note"
                title={t('coach.calendar.session.clientNote.title', { person, first })}
                titleLines={0}
                subtitle={t('coach.calendar.session.clientNote.quote', { note: session.client_note })}
                subtitleLines={3}
                leading={<IconTile icon="chatbox-ellipses-outline" />}
                compact
              />
            ) : null,
          ]}
        />

        {session.notes ? (
          <Section title={t('coach.calendar.session.notes')}>
            <Card>
              <Text variant="callout">{session.notes}</Text>
            </Card>
          </Section>
        ) : null}

        <ErrorText>{error}</ErrorText>

        <Group>
          <ListRow
            title={deleting ? t('coach.calendar.session.deleting') : t('coach.calendar.session.delete')}
            titleLines={0}
            titleTone="danger"
            leading={<IconTile icon="trash-outline" color={Colors.danger} />}
            chevron={false}
            compact
            last
            onPress={askRemove}
            accessibilityState={{ disabled: deleting || stopping }}
            testID="session-delete"
          />
        </Group>
      </ScrollView>

      <Sheet visible={pricing} onClose={() => setPricing(false)} title={t('coach.calendar.session.priceSheet')}>
        <SessionPrice
          key={pricing ? 'open' : 'closed'}
          session={session}
          currency={session.currency ?? currency}
          clientPrice={
            session.client_id && clientPrice !== undefined
              ? priceFor(clientPrice, profile?.session_price_cents ?? null)
              : null
          }
          priceLoading={!!session.client_id && clientPrice === undefined && priceFailedFor !== session.client_id}
          person={person}
          first={first}
          onPack={!!session.pack_id}
          usablePack={usablePack}
          onSaved={async () => {
            await reload();
            reloadPacks();
            setPricing(false);
            haptic.success();
            toast(t('coach.calendar.session.saved'));
          }}
          onPackChanged={async (on) => {
            const fresh = await reload();
            reloadPacks();
            setPricing(false);
            haptic.success();
            toast(
              on
                ? t('coach.calendar.session.packOn', { person, first })
                : t('coach.calendar.session.packOff', costArgs(fresh?.price_cents ?? null, fresh?.currency ?? currency)),
            );
          }}
        />
      </Sheet>

      <PaySheet
        item={paying}
        first={first}
        onClose={() => setPaying(null)}
        onChanged={(paidOn, method) => setSession((s) => (s ? { ...s, paid_on: paidOn, paid_method: method } : s))}
      />

      <RepeatSheet
        visible={repeatOpen}
        repeat={repeat}
        person={session.client_id ? person : 'own'}
        first={first}
        onClose={() => setRepeatOpen(false)}
        onChangeLater={() => {
          setRepeatOpen(false);
          setEditScope('later');
          setEditing(true);
        }}
        onStop={stop}
        onEnded={(endsOn) => {
          setRepeat((r) => (r ? { ...r, ends_on: endsOn } : r));
          reloadRepeat();
          reload().then((fresh) => {
            if (!fresh) goBack('/calendar');
          });
        }}
      />

      <ScopeSheet
        visible={!!scope}
        title={
          scope?.kind === 'remove' ? t('coach.calendar.session.scope.remove') : t('coach.calendar.session.scope.change')
        }
        laterSubtitle={laterLine}
        clashCheck={
          scope?.kind === 'edit' ? { failed: laterClashFailed, retrying: recounting, onRetry: recountLater } : undefined
        }
        note={scope?.kind === 'edit' && laterRefused ? t('errors.server.pickDayInSame') : undefined}
        danger={scope?.kind === 'remove'}
        onOnly={() => chooseScope(false)}
        onLater={() => chooseScope(true)}
        onClose={() => setScope(null)}
      />

      <Sheet
        visible={editing}
        onClose={() => {
          setEditing(false);
          setEditScope('ask');
        }}
        title={
          editScope === 'later' ? t('coach.calendar.session.editSheet.later') : t('coach.calendar.session.editSheet.title')
        }>
        <SessionForm
          inSheet
          initial={session}
          day={start}
          submitLabel={
            editScope === 'later'
              ? t('coach.calendar.session.editSheet.submitLater')
              : t('coach.calendar.session.editSheet.submit')
          }
          inRepeat={!!session.series_id}
          onSubmit={saveEdit}
        />
      </Sheet>
    </>
  );
}

// The session's own price: typed, or the client's price as it is now.
function SessionPrice({
  session,
  currency,
  clientPrice,
  priceLoading,
  person,
  first,
  onPack,
  usablePack,
  onSaved,
  onPackChanged,
}: {
  session: Session;
  currency: string;
  clientPrice: { cents: number | null; own: boolean } | null;
  // The client's price is still loading: its "Use … price" line keeps a place.
  priceLoading: boolean;
  // The client's first name, or 'unknown' when it couldn't be read.
  person: 'named' | 'unknown';
  first: string;
  // On a pack now; or a pack it could use.
  onPack: boolean;
  usablePack: Pack | null;
  onSaved: (cents: number | null) => void;
  onPackChanged: (on: boolean) => void;
}) {
  const [text, setText] = useState(moneyInput(session.price_cents));
  const [busy, setBusy] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseMoney(text, currency);

  async function save() {
    if (parsed.error) return;
    setBusy(true);
    setError(null);
    const { error: failure } = await supabase
      .from('sessions')
      .update({ price_cents: parsed.cents })
      .eq('id', session.id);
    setBusy(false);
    if (failure) {
      haptic.warning();
      return setError(plainError(failure, t('coach.calendar.session.price.saveFailed')));
    }
    onSaved(parsed.cents);
  }

  // Off the pack (the database prices it like a new booking), or onto one.
  async function setPack(packId: string | null) {
    setPackBusy(true);
    setError(null);
    const { error: failure } = await supabase.from('sessions').update({ pack_id: packId }).eq('id', session.id);
    setPackBusy(false);
    if (failure) {
      haptic.warning();
      return setError(plainError(failure, t('coach.calendar.session.price.changeFailed')));
    }
    onPackChanged(!!packId);
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <PriceField
        label={t('coach.calendar.session.price.field')}
        value={text}
        onChangeText={setText}
        currency={currency}
        placeholder={t('coach.calendar.session.price.placeholder')}
        error={parsed.error}
      />
      {clientPrice?.cents != null && clientPrice.cents !== parsed.cents ? (
        <View style={{ alignItems: 'flex-start' }}>
          <TextLink
            label={t('coach.calendar.session.price.use', {
              whose: clientPrice.own ? person : 'usual',
              first,
              price: formatMoney(clientPrice.cents, currency),
            })}
            onPress={() => setText(moneyInput(clientPrice.cents))}
          />
        </View>
      ) : priceLoading ? (
        <View
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.two }}
          accessible
          accessibilityLabel={t('shared.blocks.loading')}
          testID="loading">
          <Skeleton width={180} height={14} radius={7} />
        </View>
      ) : null}
      <Text variant="footnote" tone="secondary">
        {onPack ? t('coach.calendar.session.price.packShare') : t('coach.calendar.session.price.earnings')}
      </Text>
      <ErrorText>{error}</ErrorText>
      <Button
        title={t('coach.calendar.session.price.save')}
        onPress={save}
        loading={busy}
        disabled={!!parsed.error || packBusy}
      />
      {onPack ? (
        <Button
          title={t('coach.calendar.session.price.offPack')}
          variant="ghost"
          onPress={() => setPack(null)}
          loading={packBusy}
          disabled={busy}
          testID="price-off-pack"
        />
      ) : usablePack ? (
        <Button
          title={t('coach.calendar.session.price.usePack', { person, first })}
          variant="ghost"
          onPress={() => setPack(usablePack.id)}
          loading={packBusy}
          disabled={busy}
          testID="price-use-pack"
        />
      ) : null}
    </View>
  );
}

// The session's details: only the rows that apply, the last without a hairline.
function Details({ rows }: { rows: (ReactElement<{ last?: boolean }> | null)[] }) {
  const shown = rows.filter((r): r is ReactElement<{ last?: boolean }> => !!r);
  if (!shown.length) return null;
  return <Group>{shown.map((r, i) => (i === shown.length - 1 ? cloneElement(r, { last: true }) : r))}</Group>;
}

const styles = themed(() => ({
  content: {
    gap: Spacing.section,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  struck: {
    textDecorationLine: 'line-through',
    color: Colors.textTertiary,
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actions: {
    gap: Spacing.tight,
    marginTop: Spacing.two,
  },
  again: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: -Spacing.four,
  },
}));
