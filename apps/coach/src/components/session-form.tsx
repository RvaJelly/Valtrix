import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';

import { router } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { Chips } from '@/components/chips';
import { DayPickSheet } from '@/components/day-pick-sheet';
import { logicalScroll, logicalStart, scrollToStart, useRTL } from '@/components/dir';
import { PriceField } from '@/components/price-field';
import { UntilRows } from '@/components/repeat-sheet';
import { Sheet } from '@/components/sheet';
import { StickyFooter } from '@/components/sticky-footer';
import {
  Button,
  ErrorText,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  SearchField,
  Skeleton,
  SkeletonRows,
  Text,
  TextField,
  TextLink,
  Toggle,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, Tabular, themed, withAlpha } from '@/constants/theme';
import { t } from '@/i18n';
import { align } from '@/i18n/direction';
import { searchMatches } from '@/i18n/runtime';
import { useAuth } from '@/lib/auth';
import { fullName, type Client } from '@/lib/clients';
import { hoursTime } from '@/lib/hours';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney, moneyInput, parseMoney, priceFor } from '@/lib/money';
import { packFor } from '@/lib/pack-rules';
import { loadPacks, type Pack } from '@/lib/packs';
import { clockTime, repeatLabel, seriesCount, untilDay, untilOptions, weekdayCode } from '@/lib/repeat-rules';
import { repeatClashes, type Clash } from '@/lib/repeats';
import {
  addDays,
  combine,
  dayKey,
  durationOptions,
  formatDay,
  overlaps,
  SESSION_COLUMNS,
  ownName,
  sessionWho,
  START_TIMES,
  startOfDay,
  timeKey,
  type Session,
} from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { isSessionStandIn } from '@/lib/stand-ins';
import { addDaysKey, deviceZone, HOME_ZONE, sameZone, zonedParts, zoneCity } from '@/lib/zones';

export type SessionInput = {
  client_id: string | null;
  title: string | null;
  starts_at: string;
  duration_minutes: number;
  location: string | null;
  notes: string | null;
  online: boolean;
  // Only when it should change: left out, the database prices a booking from the client's own
  // price or the usual one, and an edit keeps the session's price.
  price_cents?: number | null;
};

const NO_CLIENT = 'none';

// Booking every week: the repeat's last day (null: no end), the days left out because something else
// is booked then, and how many sessions that makes now.
export type RepeatChoice = { until: string | null; skip: string[]; count: number };

// How far ahead the database books a repeat with no end date, in weeks.
const AHEAD_WEEKS = 12;

type Props = {
  // The session being edited (with its id), or the day and client to start a new one with.
  initial?: Partial<SessionInput> & { id?: string };
  day: Date;
  submitLabel: string;
  // `repeat` only when booking with Repeat every week on.
  onSubmit: (input: SessionInput, repeat: RepeatChoice | null) => Promise<string | null>;
  // Booking: offer Repeat every week (on from the start with `startRepeat`).
  repeatable?: boolean;
  startRepeat?: boolean;
  // Editing a session of a repeat: client, price and notes change this one only.
  inRepeat?: boolean;
  // Inside a sheet: the sheet scrolls, and the button sits at the end of the form. Otherwise the
  // form scrolls by itself and the button stays in a bar at the bottom.
  inSheet?: boolean;
  children?: ReactNode;
};

type ClientChoice = Pick<Client, 'id' | 'first_name' | 'last_name' | 'session_price_cents'>;

function orNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

// Where the start times open: the chosen time, or else the first free quarter hour from now (today)
// or from 06:00 (another day), so the trainer doesn't scroll past times that make no sense.
function sensibleTime(day: Date, duration: number, bookings: Session[], now = new Date()) {
  const from = startOfDay(day).getTime() === startOfDay(now).getTime() ? timeKey(now) : '06:00';
  const free = START_TIMES.find(
    (t) =>
      t >= from &&
      !bookings.some((b) => overlaps({ starts_at: combine(day, t).toISOString(), duration_minutes: duration }, b)),
  );
  return free ?? START_TIMES.find((t) => t >= from) ?? START_TIMES[START_TIMES.length - 1];
}

export function SessionForm({
  initial,
  day: initialDay,
  submitLabel,
  onSubmit,
  repeatable,
  startRepeat,
  inRepeat,
  inSheet,
  children,
}: Props) {
  const initialStart = initial?.starts_at ? new Date(initial.starts_at) : null;
  // Null until loaded: a failed read says so, never "no active clients".
  const [clients, setClients] = useState<ClientChoice[] | null>(null);
  const [clientsFailed, setClientsFailed] = useState(false);
  const [clientsLoad, setClientsLoad] = useState(0);
  // The load the last answer was for: Try again shows it is trying until the new answer comes.
  const [clientsAnswered, setClientsAnswered] = useState(0);
  const [who, setWho] = useState<string | null>(initial?.client_id ?? (initial?.title ? NO_CLIENT : null));
  const [picking, setPicking] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [day, setDay] = useState(startOfDay(initialStart ?? initialDay));
  const [time, setTime] = useState<string | null>(initialStart ? timeKey(initialStart) : null);
  const [duration, setDuration] = useState<string | null>(String(initial?.duration_minutes ?? 60));
  const [location, setLocation] = useState(initial?.location ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [online, setOnline] = useState(initial?.online ?? false);
  const editing = !!initial?.id;
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'ZAR';
  const usual = profile?.session_price_cents ?? null;
  // Booking: empty until typed. Editing: the price the session keeps.
  const [price, setPrice] = useState(editing ? moneyInput(initial?.price_cents ?? null) : '');
  const [priceTouched, setPriceTouched] = useState(false);
  // The day's other bookings: null while they load, 'failed' when they couldn't be checked.
  const [dayBookings, setDayBookings] = useState<Session[] | null | 'failed'>(null);
  const [dayLoad, setDayLoad] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Repeat every week (booking only).
  const zone = profile?.time_zone || HOME_ZONE;
  const [repeat, setRepeat] = useState(!!(repeatable && startRepeat));
  const [untilChoice, setUntilChoice] = useState('none');
  const [untilPicked, setUntilPicked] = useState<string | null>(null);
  const [untilOpen, setUntilOpen] = useState(false);
  const [pickingUntil, setPickingUntil] = useState(false);
  // The clash check's answer and what it was asked about: 'failed' when the check couldn't be done, 'missing' on an
  // older database that can't check. Only a real answer for what is shown says "No clashes".
  const [clashAnswer, setClashAnswer] = useState<{ key: string; value: Clash[] | 'failed' | 'missing' } | null>(null);
  const [clashTries, setClashTries] = useState(0);
  const [showClashes, setShowClashes] = useState(false);
  const [bookAnyway, setBookAnyway] = useState(false);
  // The picked client's packs, read once per client (booking only); 'failed' when they couldn't be read. `load` is
  // the load it answers, so Try again shows it is trying until the new answer comes.
  const [packs, setPacks] = useState<{ client: string; list: Pack[] | 'failed'; load: number } | null>(null);
  const [packsLoad, setPacksLoad] = useState(0);

  useEffect(() => {
    let live = true;
    const load = clientsLoad;
    supabase
      .from('clients')
      .select('id, first_name, last_name, session_price_cents')
      .eq('status', 'active')
      .order('first_name')
      .then(({ data, error }) => {
        if (!live) return;
        setClientsFailed(!!error);
        setClientsAnswered(load);
        if (!error) setClients((data as ClientChoice[]) ?? []);
      });
    return () => {
      live = false;
    };
  }, [clientsLoad]);

  // The day's other bookings, to warn about double-booking.
  useEffect(() => {
    let live = true;
    supabase
      .from('sessions')
      .select(SESSION_COLUMNS)
      .eq('status', 'scheduled')
      .gte('starts_at', day.toISOString())
      .lt('starts_at', addDays(day, 1).toISOString())
      .then(({ data, error }) => {
        if (!live) return;
        setDayBookings(error ? 'failed' : ((data as unknown as Session[]) ?? []).filter((s) => s.id !== initial?.id));
      });
    return () => {
      live = false;
    };
  }, [day, initial?.id, dayLoad]);
  const known = Array.isArray(dayBookings) ? dayBookings : null;
  const retryingClients = clientsFailed && clientsAnswered !== clientsLoad;

  // ---------- Repeat every week ----------

  const startsAt = time ? combine(day, time) : null;
  const minutes = Number(duration ?? 60);
  // The repeat's days are on the trainer's clock (the database's too).
  const onClock = startsAt ? zonedParts(startsAt, zone) : null;
  const firstDay = onClock?.day ?? dayKey(day);
  const today = zonedParts(new Date(), zone).day;
  const until =
    untilChoice === 'none'
      ? null
      : untilChoice === 'pick'
        ? untilPicked
        : untilDay(firstDay, Number(untilChoice.slice(1)));
  const repeatOn = !!repeatable && !editing && repeat;
  const startIso = startsAt?.toISOString() ?? null;
  // The repeat's clashes for the day, time, length and Until shown: 'loading' until their answer comes.
  const clashKey = repeatOn && startIso ? `${startIso} ${minutes} ${until ?? ''} ${clashTries}` : null;
  const clashes = !clashKey ? null : clashAnswer?.key === clashKey ? clashAnswer.value : 'loading';
  // While the check runs again (a new time, length or Until, or Try again), the last answer stays on screen, quieter,
  // so nothing jumps; Book waits for the new one. Only the very first check shows "Checking".
  const checking = clashes === 'loading';
  const shownClashes = checking && clashAnswer ? clashAnswer.value : clashes;
  const found = Array.isArray(shownClashes) ? shownClashes : [];
  const clashDays = [...new Set(found.map((c) => c.day))];
  const skip = bookAnyway ? [] : clashDays;
  const count = seriesCount(firstDay, until, today, skip);
  const phoneZone = deviceZone();
  const otherZone = !!phoneZone && !sameZone(phoneZone, zone);

  // The clashes of the next 12 weeks, 400 ms after the day, time, length or Until last changed. Until the answer
  // for what is shown comes, the form says it is checking and doesn't book.
  useEffect(() => {
    if (!clashKey || !startIso) return;
    let live = true;
    const timer = setTimeout(() => {
      repeatClashes(new Date(startIso), minutes, until).then(
        (answer) => live && setClashAnswer({ key: clashKey, value: answer ?? 'missing' }),
        () => live && setClashAnswer({ key: clashKey, value: 'failed' }),
      );
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [clashKey, minutes, startIso, until]);
  // Booking every week waits for the clash check of the time shown (none is needed before a time is picked).
  const clashWait = repeatOn && !!startIso && (clashes === null || clashes === 'loading' || clashes === 'failed');
  // How many sessions it books is known from a clash answer (the last one, while it checks again).
  const counted = Array.isArray(shownClashes) || shownClashes === 'missing';

  // The client's packs, for the price line.
  const packClient = !editing && who && who !== NO_CLIENT ? who : null;
  useEffect(() => {
    if (!packClient) return;
    let live = true;
    const load = packsLoad;
    loadPacks(packClient)
      .then((list) => live && setPacks({ client: packClient, list, load }))
      .catch(() => live && setPacks({ client: packClient, list: 'failed', load }));
    return () => {
      live = false;
    };
  }, [packClient, packsLoad]);
  // Until the packs are known, the price says nothing about what the database will charge.
  const packState = !packClient
    ? 'none'
    : packs?.client !== packClient
      ? 'loading'
      : packs.list === 'failed'
        ? 'failed'
        : 'ready';
  const retryingPacks = packState === 'failed' && packs?.load !== packsLoad;

  const listed = who === NO_CLIENT ? null : (clients?.find((x) => x.id === who) ?? null);
  // A paused or archived client stays on their own session while it is edited: "Current client".
  const current = !listed && !!who && who !== NO_CLIENT && !!clients;
  const clientName = listed ? fullName(listed) : current ? t('coach.calendar.form.currentClient') : null;
  // A client is chosen but the list with their name hasn't come yet.
  const nameLoading = !!who && who !== NO_CLIENT && !clients;

  const times = time && !START_TIMES.includes(time) ? [...START_TIMES, time].sort() : START_TIMES;
  const scrollTo = time ?? (known ? sensibleTime(day, Number(duration ?? 60), known) : null);

  const mine =
    time && duration ? { starts_at: combine(day, time).toISOString(), duration_minutes: Number(duration) } : null;
  const clash = mine && known ? (known.find((s) => overlaps(mine, s)) ?? null) : null;

  const parsedPrice = parseMoney(price, currency);
  const picked = clients?.find((x) => x.id === who) ?? null;
  // What the database will use when no price is typed. The field shows the currency, so only the amount.
  const amount = (cents: number) => ({ cost: cents === 0 ? 'free' : 'amount', amount: moneyInput(cents) }) as const;
  const pack =
    packClient && packs?.client === packClient && packs.list !== 'failed' ? packFor(packs.list, firstDay) : null;
  // The picked client's first name in sentences; 'unknown' while the list with it hasn't come (they say "their").
  const first = picked?.first_name ?? '';
  const whose = first ? 'named' : 'unknown';
  const pricePlaceholder = pack
    ? t('coach.calendar.form.price.fromPack', { person: whose, first })
    : editing && (priceTouched || who === initial?.client_id)
      ? t('coach.calendar.form.price.none')
      : packState === 'loading' || packState === 'failed' || !Array.isArray(clients)
        ? ''
        : picked?.session_price_cents != null
          ? t('coach.calendar.form.price.theirs', { ...amount(picked.session_price_cents), first: picked.first_name })
          : usual != null
            ? t('coach.calendar.form.price.usual', amount(usual))
            : t('coach.calendar.form.price.noneSet');

  // The price to send, if any: a typed one; on an edit, a cleared one (null), or null for a new client
  // so the database prices it for them.
  function priceToSend(): { price_cents?: number | null } {
    if (who === NO_CLIENT) return editing && initial?.price_cents != null && priceTouched ? { price_cents: null } : {};
    if (!editing) return price.trim() ? { price_cents: parsedPrice.cents } : {};
    if (priceTouched) return { price_cents: parsedPrice.cents };
    if (who !== initial?.client_id) return { price_cents: null };
    return {};
  }

  async function submit() {
    setError(null);
    if (!who) return setError(t('coach.calendar.form.error.client'));
    if (who === NO_CLIENT && !title.trim()) return setError(t('coach.calendar.form.error.title'));
    if (!time) return setError(t('coach.calendar.form.error.time'));
    if (who !== NO_CLIENT && parsedPrice.error) return setError(parsedPrice.error);
    if (repeatOn && untilChoice === 'pick' && !untilPicked) return setError(t('coach.calendar.form.error.lastDay'));
    if (clashWait) return setError(t('coach.calendar.form.error.checking'));
    if (repeatOn && count === 0) return setError(t('coach.calendar.form.error.allClash'));
    setBusy(true);
    const problem = await onSubmit(
      {
        client_id: who === NO_CLIENT ? null : who,
        title: who === NO_CLIENT ? title.trim() : null,
        starts_at: combine(day, time).toISOString(),
        duration_minutes: Number(duration ?? 60),
        location: orNull(location),
        notes: orNull(notes),
        // A video call needs a client to call.
        online: who !== NO_CLIENT && online,
        ...priceToSend(),
      },
      repeatOn ? { until, skip, count } : null,
    );
    setBusy(false);
    if (problem) {
      haptic.warning();
      setError(problem);
    }
  }

  const button = (
    <Button
      title={
        repeatOn
          ? !counted
            ? t('coach.calendar.form.book.sessions')
            : t('coach.calendar.form.book.count', { count })
          : submitLabel
      }
      onPress={submit}
      loading={busy}
      disabled={clashWait}
      testID="session-form-submit"
    />
  );

  // The price line under the field: the pack the session will use, if any.
  const rate = priceFor(picked?.session_price_cents ?? null, usual).cents;
  const lastSessionDay = (() => {
    let last: string | null = null;
    const end = until && until < addDaysKey(today, 83) ? until : addDaysKey(today, 83);
    for (let d = firstDay; d <= end; d = addDaysKey(d, 7)) if (!skip.includes(d)) last = d;
    return last;
  })();
  // The pack's last day, when a repeat runs past it.
  const packEnds =
    pack && repeatOn && pack.expires_on && lastSessionDay && lastSessionDay > pack.expires_on
      ? ({ ends: 'yes', endsOn: dayFromKeyLocal(pack.expires_on) } as const)
      : ({ ends: 'no', endsOn: dayFromKeyLocal(firstDay) } as const);
  // More sessions than the pack has left: the first ones use it, the rest are priced.
  const packUse = !pack ? null : repeatOn && count > pack.sessions_left ? 'split' : 'uses';
  const packLine = !pack
    ? null
    : packUse === 'split'
      ? t('coach.calendar.form.pack.split', {
          person: whose,
          first,
          remaining: pack.sessions_left,
          cost: rate == null ? 'none' : rate === 0 ? 'free' : 'price',
          price: rate ? formatMoney(rate, currency) : '',
          ...packEnds,
        } as const)
      : t('coach.calendar.form.pack.uses', {
          person: whose,
          first,
          remaining: pack.sessions_left,
          total: pack.sessions_total,
          repeat: repeatOn ? 'yes' : 'no',
          ...packEnds,
        } as const);

  const untilValue =
    until == null
      ? untilChoice === 'pick'
        ? t('coach.calendar.repeat.until.pick')
        : t('coach.calendar.repeat.until.none')
      : !counted
        ? t('coach.calendar.form.until.day', { until: dayFromKeyLocal(until) })
        : t('coach.calendar.form.until.dayCount', { until: dayFromKeyLocal(until), count });

  const repeatBlock =
    repeatable && !editing ? (
      <View style={styles.field}>
        <Group style={inSheet ? { backgroundColor: Colors.tint } : undefined}>
          <ListRow
            title={t('coach.calendar.form.repeat.title')}
            titleLines={0}
            subtitle={
              onClock ? repeatLabel(onClock.weekday, onClock.time) : t('coach.calendar.form.repeat.pickTime')
            }
            subtitleLines={0}
            leading={<IconTile icon="repeat-outline" />}
            trailing={
              <Toggle
                accessibilityLabel={t('coach.calendar.form.repeat.title')}
                value={repeat}
                onValueChange={(on) => {
                  setRepeat(on);
                  setError(null);
                  if (!on) {
                    setShowClashes(false);
                    setBookAnyway(false);
                  }
                }}
                testID="session-form-repeat"
              />
            }
            last={!repeat}
          />
          {repeat ? (
            <UntilRow
              value={untilValue}
              tone={checking && counted ? 'tertiary' : 'secondary'}
              onPress={() => setUntilOpen(true)}
            />
          ) : null}
        </Group>
        {repeat ? (
          <>
            <Text variant="footnote" tone="secondary">
              {onClock
                ? t('coach.calendar.form.repeat.from', {
                    weekday: weekdayCode(onClock.weekday),
                    start: clockTime(onClock.time),
                    from: dayFromKeyLocal(firstDay),
                    end: until == null ? 'none' : 'until',
                    weeks: AHEAD_WEEKS,
                  })
                : t('coach.calendar.form.repeat.pickTimeWeeks')}
            </Text>
            {clashDays.length ? (
              <View
                style={[{ gap: Spacing.two }, checking && { opacity: 0.5 }]}
                accessibilityState={{ busy: checking }}
                testID={checking ? 'session-form-clash-rechecking' : undefined}>
                <Notice
                  tone="warning"
                  onCard={inSheet}
                  action={{
                    label: showClashes ? t('coach.calendar.form.clash.hide') : t('coach.calendar.form.clash.show'),
                    onPress: () => setShowClashes((v) => !v),
                    testID: 'session-form-clash-show',
                  }}>
                  {bookAnyway
                    ? t('coach.calendar.form.clash.doubleBooked', { count: clashDays.length })
                    : t('coach.calendar.form.clash.skipped', { count: clashDays.length })}
                </Notice>
                {showClashes ? (
                  <Group style={inSheet ? { backgroundColor: Colors.tint } : undefined}>
                    {found.map((c, i, all) => (
                      <ListRow
                        key={`${c.day}-${c.starts_at}-${i}`}
                        title={t('coach.calendar.form.clash.row', {
                          at: new Date(c.starts_at),
                          // The database names a booking with neither a client nor a title 'Session' (a stand-in).
                          person: isSessionStandIn(c.name) ? 'untitled' : 'named',
                          name: c.name,
                        })}
                        titleLines={0}
                        titleStyle={Tabular}
                        compact
                        last={i === all.length - 1}
                      />
                    ))}
                  </Group>
                ) : null}
                <View style={{ alignItems: 'flex-start' }}>
                  {bookAnyway ? (
                    <TextLink
                      label={t('coach.calendar.form.clash.skip')}
                      onPress={() => setBookAnyway(false)}
                      testID="session-form-clash-skip"
                    />
                  ) : (
                    <TextLink
                      label={t('coach.calendar.form.clash.anyway')}
                      onPress={() => setBookAnyway(true)}
                      testID="session-form-clash-anyway"
                    />
                  )}
                </View>
              </View>
            ) : shownClashes === 'failed' ? (
              <Notice
                tone="danger"
                onCard={inSheet}
                action={{
                  label: t('coach.calendar.tryAgain'),
                  onPress: () => setClashTries((n) => n + 1),
                  loading: checking,
                  testID: 'session-form-clash-retry',
                }}>
                {t('coach.calendar.form.clash.failed')}
              </Notice>
            ) : Array.isArray(shownClashes) && !checking && onClock ? (
              <Text variant="footnote" tone="secondary" testID="session-form-no-clashes">
                {t('coach.calendar.form.clash.none', { weeks: AHEAD_WEEKS })}
              </Text>
            ) : (Array.isArray(shownClashes) || shownClashes === 'loading') && checking && onClock ? (
              <Text variant="footnote" tone="secondary" testID="session-form-clash-checking">
                {t('coach.calendar.form.clash.checking', { weeks: AHEAD_WEEKS })}
              </Text>
            ) : null}
            {otherZone && onClock ? (
              <Text variant="footnote" tone="secondary">
                {t('coach.calendar.form.repeat.zone', { start: clockTime(onClock.time), city: zoneCity(zone) })}
              </Text>
            ) : null}
          </>
        ) : null}
      </View>
    ) : null;

  const fields = (
    <>
      <View style={styles.field}>
        <Text variant="footnote" tone="secondary" style={styles.label}>
          {t('coach.calendar.form.client.label')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('coach.calendar.form.client.spoken', {
            state:
              who === NO_CLIENT
                ? 'none'
                : current
                  ? 'current'
                  : clientName
                    ? 'named'
                    : nameLoading
                      ? 'loading'
                      : 'empty',
            name: listed ? fullName(listed) : '',
          })}
          onPress={() => setPicking(true)}
          testID="session-form-client"
          style={({ pressed }) => [styles.picker, pressed && { backgroundColor: Colors.tintPressed }]}>
          {who === NO_CLIENT ? (
            <Ionicons name="time-outline" size={22} color={Colors.textSecondary} />
          ) : clientName ? (
            <Avatar name={listed ? clientName : null} size={28} />
          ) : null}
          {nameLoading ? (
            <View style={{ flex: 1 }} testID="session-form-client-loading">
              <Skeleton width="45%" height={14} radius={7} />
            </View>
          ) : (
            <Text
              variant="body"
              tone={who ? 'primary' : 'secondary'}
              style={{ flex: 1, ...fontOf(who ? 'textMedium' : 'text') }}>
              {who === NO_CLIENT
                ? t('coach.calendar.form.client.none')
                : (clientName ?? t('coach.calendar.form.client.choose'))}
            </Text>
          )}
          <Ionicons name="chevron-down" size={18} color={Colors.textSecondary} />
        </Pressable>
        {clientsFailed && !clients ? (
          <Notice
            tone="danger"
            onCard={inSheet}
            action={{
              label: t('coach.calendar.tryAgain'),
              onPress: () => setClientsLoad((n) => n + 1),
              loading: retryingClients,
              testID: 'session-form-clients-retry',
            }}>
            {t('coach.calendar.form.client.loadFailed')}
          </Notice>
        ) : clients && clients.length === 0 && !initial?.client_id ? (
          <Text variant="footnote" tone="secondary">
            {t('coach.calendar.form.client.noneActive')}
          </Text>
        ) : null}
      </View>
      {who === NO_CLIENT ? (
        <TextField
          label={t('coach.calendar.form.title.label')}
          value={title}
          onChangeText={setTitle}
          autoCapitalize="sentences"
          placeholder={t('coach.calendar.form.title.placeholder')}
          maxLength={120}
        />
      ) : null}

      <View style={styles.field}>
        <Text variant="footnote" tone="secondary" style={styles.label}>
          {t('coach.calendar.form.day.label')}
        </Text>
        <View style={styles.dayRow}>
          <IconButton
            icon="chevron-back"
            variant="tonal"
            label={t('coach.calendar.form.day.previous')}
            testID="session-form-prev-day"
            onPress={() => {
              haptic.select();
              setDayBookings(null);
              setDay(addDays(day, -1));
            }}
          />
          <Text variant="headline" style={styles.dayText} accessibilityLiveRegion="polite">
            {formatDay(day)}
          </Text>
          <IconButton
            icon="chevron-forward"
            variant="tonal"
            label={t('coach.calendar.form.day.next')}
            testID="session-form-next-day"
            onPress={() => {
              haptic.select();
              setDayBookings(null);
              setDay(addDays(day, 1));
            }}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text variant="footnote" tone="secondary" style={styles.label}>
          {t('coach.calendar.form.time.label')}
        </Text>
        <TimeChips
          key={dayKeyOf(day)}
          times={times}
          value={time}
          scrollTo={scrollTo}
          booked={known ?? []}
          day={day}
          duration={Number(duration ?? 60)}
          background={inSheet ? Colors.surfaceHigh : undefined}
          onChange={setTime}
        />
        {clash ? (
          <Notice tone="warning" onCard={inSheet}>
            {t('coach.calendar.form.overlap', {
              person: sessionWho(clash),
              name: ownName(clash),
              at: new Date(clash.starts_at),
            })}
          </Notice>
        ) : dayBookings === 'failed' ? (
          <Notice
            tone="danger"
            onCard={inSheet}
            action={{
              label: t('coach.calendar.tryAgain'),
              onPress: () => {
                setDayBookings(null);
                setDayLoad((n) => n + 1);
              },
              testID: 'session-form-day-retry',
            }}>
            {t('coach.calendar.form.dayFailed')}
          </Notice>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text variant="footnote" tone="secondary" style={styles.label}>
          {t('coach.calendar.form.length.label')}
        </Text>
        <Chips
          options={durationOptions()}
          value={duration}
          onChange={(d) => setDuration(d ?? '60')}
          background={inSheet ? Colors.surfaceHigh : undefined}
        />
      </View>

      {repeatBlock}

      {who && who !== NO_CLIENT ? (
        <View style={styles.field}>
          <PriceField
            label={t('coach.calendar.form.price.label')}
            value={price}
            onChangeText={(text) => {
              setPrice(text);
              setPriceTouched(true);
            }}
            currency={currency}
            placeholder={pricePlaceholder}
            error={parsedPrice.error}
            testID="session-form-price"
          />
          {packLine && !price.trim() ? (
            <Text variant="footnote" tone="secondary" testID="session-form-pack">
              {packLine}
            </Text>
          ) : packState === 'failed' ? (
            <Notice
              tone="danger"
              onCard={inSheet}
              action={{
                label: t('coach.calendar.tryAgain'),
                onPress: () => setPacksLoad((n) => n + 1),
                loading: retryingPacks,
                testID: 'session-form-packs-retry',
              }}>
              {t('coach.calendar.form.pack.failed', { person: whose, first })}
            </Notice>
          ) : null}
          {usual == null && !inSheet && !pack && packState !== 'loading' && packState !== 'failed' ? (
            <View style={{ alignItems: 'flex-start' }}>
              <TextLink
                label={t('coach.calendar.form.price.setUsual')}
                onPress={() => router.push('/settings/prices')}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {who && who !== NO_CLIENT ? (
        <Group style={inSheet ? { backgroundColor: Colors.tint } : undefined}>
          <ListRow
            title={t('coach.calendar.form.online')}
            titleLines={0}
            leading={<IconTile icon="videocam-outline" />}
            compact
            last
            trailing={
              <Toggle accessibilityLabel={t('coach.calendar.form.online')} value={online} onValueChange={setOnline} />
            }
          />
        </Group>
      ) : null}

      <TextField
        label={t('coach.calendar.form.where.label')}
        optional
        value={location}
        onChangeText={setLocation}
        autoCapitalize="sentences"
        placeholder={
          online && who !== NO_CLIENT
            ? t('coach.calendar.form.where.placeholderOnline')
            : t('coach.calendar.form.where.placeholder')
        }
        maxLength={200}
      />
      <TextField
        label={t('coach.calendar.form.notes.label')}
        optional
        value={notes}
        onChangeText={setNotes}
        autoCapitalize="sentences"
        placeholder={t('coach.calendar.form.notes.placeholder')}
        maxLength={2000}
        multiline
        style={styles.notes}
      />
      {inRepeat ? (
        <Text variant="footnote" tone="secondary">
          {t('coach.calendar.form.inRepeat')}
        </Text>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </>
  );

  const untilSheets = repeatable ? (
    <>
      <Sheet visible={untilOpen} onClose={() => setUntilOpen(false)} title={t('coach.calendar.repeat.until.title')}>
        <UntilRows
          options={untilOptions()}
          value={untilChoice}
          onChange={(v) => {
            setUntilChoice(v);
            setUntilOpen(false);
            if (v === 'pick') setPickingUntil(true);
          }}
          testIDPrefix="until-"
        />
        <Text variant="footnote" tone="secondary">
          {t('coach.calendar.form.until.explain', { weeks: AHEAD_WEEKS })}
        </Text>
      </Sheet>
      <DayPickSheet
        visible={pickingUntil}
        title={t('coach.calendar.repeat.lastDay')}
        from={firstDay}
        to={addDaysKey(firstDay, 365)}
        value={untilPicked}
        onPick={(d) => {
          setUntilPicked(d);
          setPickingUntil(false);
        }}
        onClose={() => {
          setPickingUntil(false);
          if (!untilPicked) setUntilChoice('none');
        }}
      />
    </>
  ) : null;

  const picker = (
    <ClientPicker
      visible={picking}
      clients={clients}
      failed={clientsFailed}
      retrying={retryingClients}
      onRetry={() => setClientsLoad((n) => n + 1)}
      selected={who}
      onClose={() => setPicking(false)}
      onPick={(id) => {
        haptic.select();
        // Another client on an edit: their price applies unless one is typed.
        if (editing && !priceTouched && id !== who)
          setPrice(id === initial?.client_id ? moneyInput(initial?.price_cents ?? null) : '');
        setWho(id);
        setPicking(false);
      }}
    />
  );

  if (inSheet) {
    return (
      <View style={styles.sheetContent}>
        {fields}
        {button}
        {children}
        {picker}
        {untilSheets}
      </View>
    );
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {fields}
        {children}
      </ScrollView>
      <StickyFooter>{button}</StickyFooter>
      {picker}
      {untilSheets}
    </KeyboardAvoidingView>
  );
}

// 'YYYY-MM-DD' → that day at noon on the phone's clock, for the words.
function dayFromKeyLocal(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}

function dayKeyOf(day: Date) {
  return `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
}

// The start times. On a phone they are one sideways row, opened at the chosen time or the next sensible
// one with the time before it showing too, and soft fades at the edges that still have more. On a wider
// window (a mouse has no sideways scroll) they wrap onto lines. A time that clashes with another
// booking shows a small dot. The row runs from the start edge: right to left in a right-to-left language,
// where scroll offsets and chip places are turned into distances from the start edge (dir.tsx).
function TimeChips({
  times,
  value,
  scrollTo,
  booked,
  day,
  duration,
  background,
  onChange,
}: {
  // The colour behind the row, for its edge fades: the page by default, or the sheet's.
  background?: string;
  times: string[];
  value: string | null;
  scrollTo: string | null;
  booked: Session[];
  day: Date;
  duration: number;
  onChange: (time: string) => void;
}) {
  const wrap = useWindowDimensions().width >= 768;
  const rtl = useRTL();
  const scroll = useRef<ScrollView>(null);
  // Where each chip sits (from the row's left edge, as onLayout gives it), and whether the row has been opened
  // at the right time yet. The time to open at can arrive after the chips are laid out (once the day's bookings
  // load). Right to left, a chip's distance from the start edge also needs the widths of the row's content and of
  // the row itself.
  const spots = useRef(new Map<string, { x: number; width: number }>());
  const sizes = useRef({ content: 0, visible: 0 });
  const placed = useRef(false);
  const [edges, setEdges] = useState({ start: true, end: false });

  function place() {
    const time = scrollTo;
    const spot = time ? spots.current.get(time) : undefined;
    const { content, visible } = sizes.current;
    if (wrap || placed.current || spot === undefined || (rtl && (!content || !visible))) return;
    placed.current = true;
    // The time before it stays in view, so the row opens mid-day without hiding that it goes earlier.
    const before = times[times.indexOf(time!) - 1];
    const { x, width } = (before ? spots.current.get(before) : undefined) ?? spot;
    const from = logicalStart(x, width, content, { rtl });
    const to = scrollToStart(Math.max(0, from - Spacing.gutter), content, visible, { rtl });
    scroll.current?.scrollTo({ x: to, animated: false });
  }

  // react-native-web reads a view's onLayout when its size changes and calls it a moment later, so the layout
  // callbacks below can be ones from an earlier render: they call the latest place() through this ref.
  const placeLatest = useRef(place);
  useEffect(() => {
    placeLatest.current = place;
    place();
  });

  const behind = background ?? Colors.background;
  // A fade at the start or the end edge, darkening towards that edge.
  const fade = (side: 'start' | 'end') => {
    const to = (side === 'end') !== rtl ? 'right' : 'left';
    const gradient = `linear-gradient(to ${to}, ${withAlpha(behind, 0)}, ${behind})`;
    return (
      Platform.OS === 'web' ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient }
    ) as ViewStyle;
  };

  // Each time is stored as 'HH:MM' and shown in the person's hour cycle.
  const chips = times.map((time) => {
    const selected = time === value;
    const taken = booked.some((b) =>
      overlaps({ starts_at: combine(day, time).toISOString(), duration_minutes: duration }, b),
    );
    const shown = hoursTime(time);
    return (
      <Pressable
        key={time}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={taken ? t('coach.calendar.form.time.taken', { at: clockTime(time) }) : shown}
        onPress={() => {
          if (!selected) haptic.select();
          onChange(time);
        }}
        onLayout={(e) => {
          const { x, width } = e.nativeEvent.layout;
          spots.current.set(time, { x, width });
          placeLatest.current();
        }}
        testID={`time-${time}`}
        style={styles.timeTarget}>
        {({ pressed }) => (
          <View
            style={[
              styles.time,
              pressed && { backgroundColor: Colors.tintPressed },
              selected && { backgroundColor: Colors.text },
            ]}>
            <Text variant="callout" style={[styles.timeText, selected && { color: Colors.background }]}>
              {shown}
            </Text>
            {taken && !selected ? <View style={styles.takenDot} /> : null}
          </View>
        )}
      </Pressable>
    );
  });

  if (wrap) return <View style={styles.timeWrap}>{chips}</View>;
  return (
    <View style={styles.bleed}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onLayout={(e) => {
          sizes.current.visible = e.nativeEvent.layout.width;
          placeLatest.current();
        }}
        onContentSizeChange={(w) => {
          sizes.current.content = w;
          placeLatest.current();
        }}
        onScroll={(e) => {
          const { contentSize, layoutMeasurement } = e.nativeEvent;
          const offset = logicalScroll(e.nativeEvent, { rtl });
          const start = offset <= 2;
          const end = offset + layoutMeasurement.width >= contentSize.width - 2;
          if (start !== edges.start || end !== edges.end) setEdges({ start, end });
        }}
        contentContainerStyle={styles.timeRow}>
        {chips}
      </ScrollView>
      {edges.start ? null : <View pointerEvents="none" style={[styles.fadeStart, fade('start')]} />}
      {edges.end ? null : <View pointerEvents="none" style={[styles.fadeEnd, fade('end')]} />}
    </View>
  );
}

// Choosing who the session is with: search, then one tap.
function ClientPicker({
  visible,
  clients,
  failed,
  retrying,
  onRetry,
  selected,
  onClose,
  onPick,
}: {
  visible: boolean;
  clients: ClientChoice[] | null;
  // The list couldn't be loaded: it says so (blocking time still works). `retrying` while Try again's load runs.
  failed: boolean;
  retrying: boolean;
  onRetry: () => void;
  selected: string | null;
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim();
  const shown = (clients ?? []).filter((c) => !q || searchMatches(q, fullName(c)));
  const check = <Ionicons name="checkmark" size={20} color={Colors.text} />;
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={() => setQuery('')}
      title={t('coach.calendar.form.picker.title')}>
      {(clients?.length ?? 0) > 6 ? (
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t('coach.calendar.form.picker.search')}
          testID="client-search"
        />
      ) : null}
      {!clients && failed ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.calendar.tryAgain'),
            onPress: onRetry,
            loading: retrying,
            testID: 'client-picker-retry',
          }}>
          {t('coach.calendar.form.client.loadFailed')}
        </Notice>
      ) : null}
      {!clients && !failed ? (
        <SkeletonRows count={3} avatar compact oneLine onCard />
      ) : (
        <Group style={{ backgroundColor: Colors.tint }}>
          {shown.map((c) => (
            <ListRow
              key={c.id}
              title={fullName(c)}
              leading={<Avatar name={fullName(c)} size={40} />}
              trailing={selected === c.id ? check : null}
              chevron={false}
              compact
              onPress={() => onPick(c.id)}
              accessibilityState={{ selected: selected === c.id }}
              testID={`client-pick-${c.id}`}
            />
          ))}
          <ListRow
            title={t('coach.calendar.form.client.none')}
            titleLines={0}
            subtitle={t('coach.calendar.form.picker.noneSub')}
            subtitleLines={0}
            leading={<IconTile icon="time-outline" />}
            trailing={selected === NO_CLIENT ? check : null}
            chevron={false}
            compact
            last
            onPress={() => onPick(NO_CLIENT)}
            accessibilityState={{ selected: selected === NO_CLIENT }}
            testID="client-pick-none"
          />
        </Group>
      )}
      {clients && q && shown.length === 0 ? (
        <Text variant="callout" tone="secondary">
          {t('coach.calendar.form.picker.noMatch', { query: query.trim() })}
        </Text>
      ) : null}
    </Sheet>
  );
}

// "Until" with the day it ends: at the row's end beside the word, and from the start edge once ListRow puts it under
// the word (a longer language), so its lines start where the word does.
function UntilRow({ value, tone, onPress }: { value: string; tone: 'secondary' | 'tertiary'; onPress: () => void }) {
  const row = useRef<View>(null);
  const box = useRef<View>(null);
  const rowWidth = useRef(0);
  const rtl = useRTL();
  const [under, setUnder] = useState(false);

  // measureLayout counts from the row's left edge on every platform; the word starts at the row's side padding.
  function place() {
    if (!row.current || !box.current) return;
    box.current.measureLayout(
      row.current,
      (x, _y, width) => setUnder(logicalStart(x, width, rowWidth.current, { rtl }) < Spacing.gutter + 1),
      () => {},
    );
  }

  return (
    <View
      ref={row}
      onLayout={(e) => {
        rowWidth.current = e.nativeEvent.layout.width;
        place();
      }}>
      <ListRow
        title={t('coach.calendar.repeat.until.title')}
        titleLines={0}
        trailing={
          <View ref={box} onLayout={place}>
            <Text variant="callout" tone={tone} style={[Tabular, { textAlign: align(under ? 'start' : 'end') }]}>
              {value}
            </Text>
          </View>
        }
        onPress={onPress}
        testID="session-form-until"
        last
      />
    </View>
  );
}

const styles = themed(() => ({
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.section,
    gap: Spacing.four,
  },
  sheetContent: {
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  label: {
    ...fontOf('textMedium'),
  },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  dayText: {
    ...Tabular,
    flex: 1,
    textAlign: 'center',
  },
  bleed: {
    marginHorizontal: -Spacing.gutter,
  },
  timeRow: {
    paddingHorizontal: Spacing.gutter,
    columnGap: Spacing.two,
  },
  timeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.two,
  },
  fadeStart: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    width: Spacing.four,
  },
  fadeEnd: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    end: 0,
    width: Spacing.four,
  },
  timeTarget: {
    minHeight: 44,
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
  },
  time: {
    minHeight: 36,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.tint,
  },
  timeText: {
    ...Tabular,
    ...fontOf('textMedium'),
    color: Colors.text,
  },
  takenDot: {
    position: 'absolute',
    top: 5,
    end: 9,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.warning,
  },
  notes: {
    minHeight: 88,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
}));
