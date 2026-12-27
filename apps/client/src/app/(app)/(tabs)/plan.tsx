import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, RefreshControl, SectionList, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnswerNotice } from '@/components/answer-notice';
import { Chips } from '@/components/chips';
import { SessionRow } from '@/components/session-row';
import { SessionSheet } from '@/components/session-sheet';
import {
  Button,
  Card,
  EmptyState,
  Group,
  groupedItem,
  IconTile,
  ListRow,
  Notice,
  PageHeader,
  ProgressBar,
  Section,
  Segmented,
  SkeletonRows,
  StatusPill,
  Text,
  textTools,
  useDelayed,
} from '@/components/ui';
import { WaitingSheet } from '@/components/waiting-sheet';
import { charWidth, Colors, fontOf, Layout, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { fmt, parts, T, t, type ArgList, type Key, type RichPart } from '@/i18n';
import { useFreshScreen } from '@/lib/app-active';
import { useAuth } from '@/lib/auth';
import { firstOf } from '@/lib/book-times';
import {
  loadInfosFor,
  loadMyPacks,
  loadMyTimeRequests,
  type BookingInfo,
  type MyPack,
  type MyTimeRequest,
} from '@/lib/booking';
import { useChatEvents } from '@/lib/chat-live';
import { dayOffset, monthYear, sameYear } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import {
  daysArgs,
  dueOn,
  firstNameOf,
  isoWeekday,
  loadNextPlanned,
  loadPlan,
  personArgs,
  programsIn,
  programWeek,
  startOfWeek,
  trainerNameOf,
  weekdayItems,
  weekdayName,
  WEEKDAYS,
  weekProgress,
  withoutMarks,
  type PlanItem,
  type PlanProgram,
} from '@/lib/plan';
import { addDays, dayKey, endOf, loadSessions, sameDay, type Session } from '@/lib/sessions';
import { loadTrainers, trainerTitle, type Trainer } from '@/lib/trainers';
import { useVisits } from '@/lib/visits';

type Tab = 'workouts' | 'sessions';
type When = 'upcoming' | 'past';

const WHEN: Record<When, Key> = {
  upcoming: 'client.workouts.plan.when.upcoming',
  past: 'client.workouts.plan.when.past',
};

// How far ahead and back the session lists reach.
const DAYS = 180;

// Booking in the app: what each trainer allows (by trainer id), the times the person asked for, and
// their packs. Empty on an older database, which hides each part.
// Infos and requests are undefined until they have loaded: no trainer reads as "books for you" before then.
type Booking = {
  infos: Record<string, BookingInfo> | undefined;
  requests: MyTimeRequest[] | undefined;
  packs: MyPack[];
};
const NO_BOOKING: Booking = { infos: undefined, requests: undefined, packs: [] };

// Plan loads again when it shows, or the app comes back, only when what it shows is more than 30 seconds old,
// news of these kinds came while it was hidden (or was missed while the live connection was down), or the
// person went somewhere that may have changed it (lib/visits.ts): a trainer changed the plan or a session,
// answered a time the person asked for, or a trainer link changed.
const PLAN_KINDS = ['plan', 'session', 'news', 'link'];
// Places that can't change the plan, its ticks, the sessions, the trainers or the booking. Any other place
// (Home's sheets, a workout started or logged, booking, someone blocked, a new screen) makes Plan load again when
// it shows.
const PLAN_SAFE = new Set([
  'settings/index',
  'settings/appearance',
  'settings/units',
  'settings/help',
  'settings/legal/[doc]',
  'settings/privacy-policy',
  'settings/notifications',
  'settings/calendar',
  'settings/messages',
  'settings/profile',
  'rules',
  '(tabs)/chats',
  '(tabs)/nutrition',
  'nutrition/custom',
  'nutrition/scan',
  'nutrition/search',
  'habits',
  'progress/index',
  'progress/check-in',
  'progress/photos',
  'health',
  'posts/new',
  'trainers/index',
  'call',
]);

function openWorkout(item: PlanItem) {
  router.push({ pathname: '/workouts/[id]', params: { id: item.plan_item_id } });
}

function startWorkout(item: PlanItem) {
  router.push({ pathname: '/workouts/live', params: { plan: item.plan_item_id } });
}

// The client's training: the workouts their trainers planned for today and this
// week, and their booked sessions. Reminders for a session open the sessions here.
export default function Plan() {
  const params = useLocalSearchParams<{ view?: string }>();
  const tab: Tab = params.view === 'sessions' ? 'sessions' : 'workouts';
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [plan, setPlan] = useState<PlanItem[] | null>(null);
  // Only when nothing is planned this week: the first workout in the next 8 weeks, if any; undefined when that
  // couldn't be loaded (never "No workouts yet" then).
  const [next, setNext] = useState<Ahead | undefined>(undefined);
  const [sessions, setSessions] = useState<Session[] | null>(null);
  // Only for the empty states' "Message {trainer}": a failure just leaves the action out.
  const [trainers, setTrainers] = useState<Trainer[] | null>(null);
  const [booking, setBooking] = useState<Booking>(NO_BOOKING);
  const [when, setWhen] = useState<When>('upcoming');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // The session or time asked for open in its sheet, by id, so a reload shows what is true now.
  const [openSession, setOpenSession] = useState<string | null>(null);
  const [openRequest, setOpenRequest] = useState<string | null>(null);
  const showSkeleton = useDelayed(300);
  // The day the plan was loaded for: its ticks and "Today" belong to that day.
  const loadedFor = useRef('');
  // Loads overlap (focus, live news, pull to refresh): only the newest one's answer shows.
  const loads = useRef(0);
  const newsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The plan and the sessions load on their own, so one failing doesn't hide the other,
  // and a failed refresh keeps what was already on screen. True when every part loaded.
  const load = useCallback(async () => {
    const mine = ++loads.current;
    const now = new Date();
    loadedFor.current = dayKey(now);
    const trainersAsked = loadTrainers().catch(() => null);
    // A failed call is undefined (what was shown stays); null is an older database (the part hides).
    const [items, list, linked, infos, requests, packs] = await Promise.all([
      loadPlan(now).catch(() => null),
      loadSessions(addDays(now, -DAYS), addDays(now, DAYS)).catch(() => null),
      trainersAsked,
      loadInfosFor(trainersAsked),
      loadMyTimeRequests().catch(() => undefined),
      loadMyPacks().catch(() => undefined),
    ]);
    // A week with nothing in it asks once what comes later.
    const ahead = items && !items.length ? await loadNextPlanned(now).catch(() => undefined) : null;
    if (mine !== loads.current) return false;
    if (items) {
      setPlan(items);
      // A failed look ahead keeps what was shown (unknown on a first load).
      setNext((old) => (ahead === undefined ? old : ahead));
    }
    if (list) setSessions(list);
    if (linked) setTrainers(linked);
    setBooking((old) => ({
      infos: infos ?? old.infos,
      requests: requests === undefined ? old.requests : (requests ?? []),
      packs: packs === undefined ? old.packs : (packs ?? []),
    }));
    if (!items || !list) setError(t('client.workouts.plan.loadFailed'));
    else if (!linked || !infos || requests === undefined || ahead === undefined) {
      setError(t('client.workouts.plan.partFailed'));
    } else setError(null);
    return Boolean(
      items && list && linked && infos && requests !== undefined && packs !== undefined && ahead !== undefined,
    );
  }, []);

  // Loaded when the tab shows and when the app comes back, by the freshness rule (PLAN_KINDS).
  const { reload, update, stale } = useFreshScreen(load, {
    maxAge: 30,
    kinds: PLAN_KINDS,
    key: userId,
    whileHidden: 'later',
  });

  // Somewhere else in the app the person may have changed what Plan shows (lib/visits.ts): it loads again the
  // next time it shows.
  useVisits('(tabs)/plan', (place) => {
    if (!PLAN_SAFE.has(place)) stale();
  });

  // A trainer changed the plan or a session, answered a time the person asked for, or a trainer link
  // changed: load again once the news stops, a second after the last, or, while another tab shows, the
  // next time this one does.
  useChatEvents((event) => {
    if (!PLAN_KINDS.includes(event.type)) return;
    if (newsTimer.current) clearTimeout(newsTimer.current);
    newsTimer.current = setTimeout(() => {
      newsTimer.current = null;
      update();
    }, 1000);
  });
  useEffect(
    () => () => {
      if (newsTimer.current) clearTimeout(newsTimer.current);
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      // Tabs stay open in the background: load again when the date moves on (past midnight).
      const check = () => {
        if (dayKey(new Date()) !== loadedFor.current) update();
      };
      check();
      const timer = setInterval(check, 60_000);
      return () => clearInterval(timer);
    }, [update]),
  );

  async function refresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  async function retry() {
    setRetrying(true);
    await reload();
    setRetrying(false);
  }

  // Sessions: everything above the months sits with the page's top; the months' rows are a list drawn as they
  // come into view.
  const view = tab === 'sessions' && sessions ? sessionsView(sessions, trainers, booking, when) : null;
  const openedSession = openSession ? (sessions?.find((s) => s.id === openSession) ?? null) : null;
  const openedRequest = openRequest ? (booking.requests?.find((r) => r.id === openRequest) ?? null) : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <SectionList
        sections={view?.months ?? []}
        keyExtractor={(s) => s.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}
        ListHeaderComponent={
          <View style={styles.top}>
            <PageHeader title={t('client.workouts.plan.title')} />
            <Segmented
              options={[
                { value: 'workouts', label: t('client.workouts.plan.view.workouts') },
                { value: 'sessions', label: t('client.workouts.plan.view.sessions') },
              ]}
              value={tab}
              onChange={(v) => router.setParams({ view: v })}
            />

            {/* A web page can't be pulled down to refresh, so there's always a button. */}
            {error ? (
              <Notice
                tone="danger"
                action={{ label: t('client.workouts.plan.tryAgain'), onPress: retry, loading: retrying }}>
                {error}
              </Notice>
            ) : null}
            {tab === 'workouts' ? (
              plan ? (
                <Workouts plan={plan} next={next} trainers={trainers} />
              ) : !error && showSkeleton ? (
                <SkeletonRows count={3} />
              ) : null
            ) : view ? (
              <SessionsTop
                view={view}
                trainers={trainers}
                booking={booking}
                when={when}
                onWhen={setWhen}
                onRequest={setOpenRequest}
              />
            ) : !error && showSkeleton ? (
              <SkeletonRows count={3} />
            ) : null}
          </View>
        }
        renderSectionHeader={({ section }) => <Section title={monthYear(section.date)} style={styles.month} />}
        renderItem={({ item, index, section }) => (
          <View style={[groupedItem(index, section.data.length), styles.groupedRow]}>
            <SessionRow
              session={item}
              variant="grouped"
              showDay
              showTrainer={view?.manyTrainers ?? false}
              muted={when === 'past'}
              join={when === 'upcoming'}
              last={index === section.data.length - 1}
              onPress={() => setOpenSession(item.id)}
            />
          </View>
        )}
      />
      <SessionSheet session={openedSession} onClose={() => setOpenSession(null)} onChanged={reload} />
      <WaitingSheet request={openedRequest} onClose={() => setOpenRequest(null)} onChanged={reload} />
    </SafeAreaView>
  );
}

// The workouts the client logged, with their personal bests: a quiet action beside a section title.
function historyAction() {
  return { label: t('client.workouts.plan.history'), onPress: () => router.push('/workouts/history') };
}

// A trainer's first name for a sentence, or '' when they have none (the sentence then says "your trainer").
function firstName(trainer: { trainer_name: string | null; business_name: string | null }) {
  return firstNameOf(trainerNameOf(trainer));
}

// How long ago a time was asked for, as the messages take it: now (under a minute), older (a week or more: the day
// is shown) or recent (CLDR's relative time), as lib/format.ts ago() decides.
function askedAge(d: Date, now = new Date()) {
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (!(minutes >= 1)) return 'now';
  return dayOffset(d, now) <= -7 ? 'older' : 'recent';
}

// The empty states' one action: write to the trainer (or pick one of several in Chats), or find
// a trainer when there is none yet.
function TrainerAction({ trainers }: { trainers: Trainer[] | null }) {
  if (!trainers) return null;
  if (!trainers.length) {
    return (
      <Button title={t('client.workouts.plan.findTrainer')} size="medium" onPress={() => router.push('/trainers')} />
    );
  }
  if (trainers.length > 1) {
    return (
      <Button
        title={t('client.workouts.plan.messageTrainers')}
        size="medium"
        onPress={() => router.navigate('/chats')}
      />
    );
  }
  const one = trainers[0];
  const name = trainerTitle(one);
  return (
    <Button
      title={t('client.workouts.plan.messageTrainer', personArgs(firstName(one)))}
      size="medium"
      icon="chatbubble-outline"
      onPress={() =>
        router.push({ pathname: '/chat/[id]', params: { id: one.client_id, name, avatar: one.trainer_avatar ?? '' } })
      }
    />
  );
}

// The first workout in the next 8 weeks when nothing is planned this week, and the day it is first due.
type Ahead = { item: PlanItem; day: string } | null;

// Nothing this week, but something later: a rest week in a running program, or a program or
// workout that starts later.
function WeekAhead({ next, monday }: { next: { item: PlanItem; day: string }; monday: string }) {
  const { item, day } = next;
  const running = !!item.program_starts_on && item.program_starts_on < monday;
  return (
    <EmptyState
      icon="calendar-outline"
      title={running ? t('client.workouts.plan.ahead.restWeek') : t('client.workouts.plan.ahead.nothing')}
      message={
        running
          ? t('client.workouts.plan.ahead.carriesOn', {
              named: item.program_name ? 'yes' : 'no',
              program: item.program_name ?? '',
              day,
            })
          : t('client.workouts.plan.ahead.starts', { name: item.program_name || item.workout_name, day })
      }
      testID="plan-week-ahead"
    />
  );
}

function Workouts({ plan, next, trainers }: { plan: PlanItem[]; next: Ahead | undefined; trainers: Trainer[] | null }) {
  const today = new Date();
  const todayKey = dayKey(today);
  const week = startOfWeek(today);
  const due = plan.filter((item) => dueOn(item, today));
  const anyDay = plan.filter((item) => !item.weekdays.length);
  const progress = weekProgress(plan, week);
  // Say who each workout is from when more than one trainer planned something.
  const manyTrainers = new Set(plan.map((p) => p.trainer_id)).size > 1;
  // The screen's one orange button: Start on the first workout still to do today.
  const main = due.find((item) => !item.done_on.includes(todayKey));
  const programs = programsIn(plan);

  if (!plan.length) {
    const single = trainers?.length === 1 ? firstName(trainers[0]) : '';
    return (
      <View style={{ gap: Spacing.three }}>
        {next ? (
          <WeekAhead next={next} monday={dayKey(week)} />
        ) : next === undefined ? null : (
          <EmptyState
            icon="barbell-outline"
            title={t('client.workouts.plan.empty.title')}
            message={t('client.workouts.plan.empty.message', personArgs(single))}
            action={<TrainerAction trainers={trainers} />}
          />
        )}
        <Group>
          <ListRow
            title={t('client.workouts.plan.history')}
            subtitle={t('client.workouts.plan.historyLine')}
            subtitleLines={0}
            leading={<IconTile icon="time-outline" />}
            onPress={historyAction().onPress}
            last
          />
        </Group>
      </View>
    );
  }

  // One row per day of the week, and one per extra workout on a busy day. Only a day's first row shows
  // the day; the others keep it for VoiceOver.
  const rows: {
    key: string;
    kind: 'today' | 'day' | 'any';
    date: Date | null;
    showDay: boolean;
    item: PlanItem | null;
    done: boolean;
    until?: string | null;
  }[] = [];
  for (const d of WEEKDAYS) {
    const date = addDays(week, d - 1);
    const items = weekdayItems(plan, date);
    const base = { kind: sameDay(date, today) ? 'today' : 'day', date } as const;
    if (!items.length) rows.push({ key: `${d}`, ...base, showDay: true, item: null, done: false });
    items.forEach((item, i) =>
      rows.push({
        key: `${d}-${item.plan_item_id}`,
        ...base,
        showDay: i === 0,
        item,
        done: item.done_on.includes(dayKey(date)),
      }),
    );
  }
  // An any-day workout that stops before Sunday (its program was ended early) says until when.
  const sunday = dayKey(addDays(week, 6));
  anyDay.forEach((item, i) =>
    rows.push({
      key: `any-${item.plan_item_id}`,
      kind: 'any',
      date: null,
      showDay: i === 0,
      item,
      done: item.done_on.length > 0,
      until: item.ends_on && item.ends_on < sunday ? item.ends_on : null,
    }),
  );

  return (
    <>
      {programs.length ? (
        <View style={{ gap: Spacing.tight }}>
          {programs.map((p) => (
            <ProgramCard key={p.assignment_id} program={p} today={todayKey} showTrainer={manyTrainers} />
          ))}
        </View>
      ) : null}

      <Section title={t('client.workouts.plan.today', { day: today })} action={historyAction()}>
        {due.length ? (
          <View style={{ gap: Spacing.tight }}>
            {due.map((item) => (
              <WorkoutCard
                key={item.plan_item_id}
                item={item}
                done={item.done_on.includes(todayKey)}
                main={item === main}
                showTrainer={manyTrainers}
              />
            ))}
          </View>
        ) : (
          <EmptyState
            compact
            icon="cafe-outline"
            title={t('client.workouts.plan.restDay.title')}
            message={t('client.workouts.plan.restDay.message')}
          />
        )}
      </Section>

      <View style={{ gap: Spacing.tight }}>
        <View style={styles.weekHeader}>
          <Text variant="label" tone="secondary" accessibilityRole="header" style={{ flex: 1 }}>
            {t('client.workouts.plan.week.title')}
          </Text>
          <Text variant="footnote" tone="secondary" style={Tabular}>
            {t('client.workouts.plan.week.done', { done: progress.done, planned: progress.planned })}
          </Text>
          <View style={styles.weekBar}>
            <ProgressBar progress={progress.planned ? progress.done / progress.planned : 0} color={Colors.text} />
          </View>
        </View>
        <Group>
          {rows.map(({ key, ...row }, i) => (
            <WeekRow key={key} {...row} last={i === rows.length - 1} />
          ))}
        </Group>
      </View>
    </>
  );
}

// A program on the plan: where the client is in it. Not pressable: its workouts are the rows below.
function ProgramCard({ program, today, showTrainer }: { program: PlanProgram; today: string; showTrainer: boolean }) {
  const { week, weeks, last } = programWeek(program, today);
  const ends = program.ends_on;
  const name = showTrainer ? firstName(program) : '';
  const from = showTrainer ? (name ? 'named' : 'unknown') : 'none';
  const title = program.name || t('client.workouts.program.unnamed');
  const where = { last: last ? 'yes' : 'no', week, weeks, ends } as const;
  return (
    <Card style={{ gap: Spacing.two }} testID={`plan-program-${program.assignment_id}`}>
      <View
        accessible
        accessibilityLabel={t('client.workouts.plan.program.spoken', {
          from,
          name,
          named: program.name ? 'yes' : 'no',
          program: program.name,
          ...where,
        })}
        style={{ gap: Spacing.one }}>
        <Text variant="label" tone="secondary">
          {t('client.workouts.plan.program.kicker', { from, name })}
        </Text>
        <Text variant="headline" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="footnote" tone="secondary" style={Tabular}>
          {t('client.workouts.plan.program.line', where)}
        </Text>
      </View>
      <ProgressBar progress={week / weeks} color={Colors.text} />
    </Card>
  );
}

// "Strength Base · Week 3" for a workout that came with a program, as client.workouts.plan.card.details takes it.
function programArgs(item: PlanItem, today: string) {
  if (!item.assignment_id || !item.program_name || !item.program_starts_on || !item.program_weeks) {
    return { program: 'no', programName: '', week: 0 } as const;
  }
  const { week } = programWeek(
    { starts_on: item.program_starts_on, weeks: item.program_weeks, ends_on: item.program_ends_on },
    today,
  );
  return { program: 'yes', programName: item.program_name, week } as const;
}

function WorkoutCard({
  item,
  done,
  main,
  showTrainer,
}: {
  item: PlanItem;
  done: boolean;
  main: boolean;
  showTrainer: boolean;
}) {
  const name = trainerNameOf(item);
  const details = t('client.workouts.plan.card.details', {
    count: item.exercise_count,
    with: showTrainer ? (name ? 'named' : 'unknown') : 'days',
    name,
    ...daysArgs(item.weekdays),
    ...programArgs(item, dayKey(new Date())),
  });
  return (
    <Card
      onPress={() => openWorkout(item)}
      accessibilityLabel={t('client.workouts.plan.card.spoken', { name: item.workout_name, done: done ? 'yes' : 'no' })}
      footer={
        done ? null : (
          <Button
            title={t('client.workouts.plan.card.start')}
            icon="play"
            size="medium"
            variant={main ? 'primary' : 'secondary'}
            accessibilityLabel={t('client.workouts.startSpoken', { name: item.workout_name })}
            onPress={() => startWorkout(item)}
          />
        )
      }>
      <View style={styles.cardTop}>
        <View style={{ flex: 1, gap: Spacing.one }}>
          <Text variant="title" numberOfLines={2}>
            {item.workout_name}
          </Text>
          <Text variant="footnote" tone="secondary">
            {details}
          </Text>
        </View>
        {done ? <StatusPill tone="success" label={t('client.workouts.plan.card.done')} /> : null}
      </View>
      {item.note ? (
        <View style={styles.quote}>
          <Text variant="callout" tone="secondary" numberOfLines={3}>
            {t('client.workouts.plan.card.note', { note: item.note })}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

// The width of the day column, the same in every row, so the workouts start on one line: room for "Today" and each
// weekday in the reader's language, measured from their letters (design-worldwide 6.4), and never narrower than 44.
function dayColumnWidth(): number {
  const count = (day: string) => textTools().count(withoutMarks(day));
  const days = [t('client.workouts.plan.week.today'), ...WEEKDAYS.map(weekdayName)];
  const size = Number(Type.footnote.fontSize ?? 13);
  return Math.max(44, Math.ceil(Math.max(...days.map(count)) * charWidth('footnote') * size));
}

function WeekRow({
  kind,
  date,
  showDay,
  item,
  done,
  until,
  last,
}: {
  kind: 'today' | 'day' | 'any';
  date: Date | null;
  showDay: boolean;
  item: PlanItem | null;
  done: boolean;
  until?: string | null;
  last: boolean;
}) {
  // The day column grows with the text size, so "Today" never runs into the workout's name.
  const { fontScale } = useWindowDimensions();
  const today = kind === 'today';
  const leading = (
    <View style={[styles.weekDay, { width: Math.round(dayColumnWidth() * Math.min(Math.max(fontScale, 1), 2)) }]}>
      {showDay && date ? (
        <>
          <Text variant="footnote" tone={today ? 'primary' : 'secondary'} style={today && styles.today}>
            {today ? t('client.workouts.plan.week.today') : weekdayName(isoWeekday(date))}
          </Text>
          <Text variant="footnote" tone="tertiary" style={Tabular}>
            {fmt().number(date.getDate())}
          </Text>
        </>
      ) : showDay ? (
        // "Any" over "day", where a weekday stands over its date in the other rows.
        <Text variant="footnote" tone="secondary">
          <T
            k="client.workouts.plan.week.anyDay"
            tags={{
              day: (chunk) => chunk,
              number: (chunk) => (
                <Text variant="footnote" tone="tertiary" style={Tabular}>
                  {chunk}
                </Text>
              ),
            }}
          />
        </Text>
      ) : null}
    </View>
  );
  if (!item) {
    return (
      <ListRow
        compact
        title={t('client.workouts.plan.week.rest')}
        titleLines={0}
        titleTone="tertiary"
        leading={leading}
        last={last}
      />
    );
  }
  return (
    <ListRow
      compact
      title={item.workout_name}
      subtitle={until ? t('client.workouts.plan.week.until', { day: until }) : undefined}
      subtitleLines={0}
      leading={leading}
      trailing={done ? <Ionicons name="checkmark-circle" size={22} color={Colors.success} /> : null}
      accessibilityLabel={t('client.workouts.plan.week.spoken', {
        kind,
        day: date ?? '',
        dayNumber: date?.getDate() ?? 0,
        name: item.workout_name,
        until: until ? 'yes' : 'no',
        untilDay: until ?? '',
        done: done ? 'yes' : 'no',
      })}
      onPress={() => openWorkout(item)}
      last={last}
    />
  );
}

// What the Sessions view shows: the months of sessions (Upcoming or Past), what waits for an answer or was
// declined, and the booking parts.
function sessionsView(sessions: Session[], trainers: Trainer[] | null, booking: Booking, when: When) {
  const now = new Date();
  // Past is what has ended. A session cancelled before its time stays with the ones to come, struck
  // through and saying who cancelled it, so a trainer's cancel is seen where the person looks.
  const ahead = sessions.filter((s) => endOf(s) > now);
  const shown = when === 'upcoming' ? ahead : sessions.filter((s) => endOf(s) <= now).reverse();
  // The trainer's name only matters when there are several.
  const manyTrainers = new Set(sessions.map((s) => s.client_id)).size > 1 || (trainers?.length ?? 0) > 1;

  // Group by month, keeping the order; each row carries its day.
  const months: { key: string; date: Date; data: Session[] }[] = [];
  for (const s of shown) {
    const date = new Date(s.starts_at);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    if (months.at(-1)?.key !== key) months.push({ key, date, data: [] });
    months.at(-1)!.data.push(s);
  }
  const waiting = (booking.requests ?? [])
    .filter((r) => r.status === 'pending' || r.status === 'expired')
    .sort((a, b) => (a.starts_at < b.starts_at ? -1 : a.starts_at > b.starts_at ? 1 : 0));
  // Times a trainer declined in the last 14 days, newest first, so an answer seen once can be found again.
  const declined = (booking.requests ?? [])
    .filter(
      (r) => r.status === 'declined' && now.getTime() - Date.parse(r.answered_at ?? r.created_at) < 14 * 86_400_000,
    )
    .sort((a, b) => (a.starts_at < b.starts_at ? 1 : a.starts_at > b.starts_at ? -1 : 0));
  // Nothing coming up and nothing waiting: the empty state holds the Book button instead of the card. A
  // cancelled session still to come keeps the list (and the card), so it is seen at the top.
  const empty = ahead.length === 0 && waiting.length === 0;
  return { months, manyTrainers, waiting, declined, empty };
}

type SessionsView = ReturnType<typeof sessionsView>;

// Everything on Sessions above the months: a trainer's answer, booking, packs, Upcoming or Past, what waits
// for an answer or was declined, and the empty states.
function SessionsTop({
  view,
  trainers,
  booking,
  when,
  onWhen,
  onRequest,
}: {
  view: SessionsView;
  trainers: Trainer[] | null;
  booking: Booking;
  when: When;
  onWhen: (when: When) => void;
  onRequest: (id: string) => void;
}) {
  const { months, manyTrainers, waiting, declined, empty } = view;
  const one = trainers?.length === 1 ? trainers[0] : null;
  const single = one ? firstName(one) : '';
  // The only trainer paused this person's sessions: they can't book, so the empty state says so.
  const paused = !!one && booking.infos?.[one.trainer_id]?.reason === 'paused';
  // Who books is known once the trainers and what each allows have loaded.
  const known = !!trainers && !!booking.infos;

  // The trainers who take bookings in the app from this person, in the order of their links.
  const bookable = (trainers ?? []).filter((tr) => booking.infos?.[tr.trainer_id]?.can_book);
  // The one trainer to book with by name, '' when they have none; null for several.
  const bookFirst =
    bookable.length === 1 ? firstOf(booking.infos![bookable[0].trainer_id], firstName(bookable[0])) : null;
  const openBook = () =>
    router.push(bookable.length === 1 ? { pathname: '/book', params: { trainer: bookable[0].trainer_id } } : '/book');
  const showCard = bookable.length > 0 && !(when === 'upcoming' && empty);
  const packs = booking.packs;

  return (
    <>
      <AnswerNotice place="plan" testID="plan-answer" />
      {showCard ? (
        <Card hero testID="plan-book-card" style={{ gap: Spacing.one }}>
          <Text variant="headline">
            {t('client.workouts.plan.book.title', {
              trainers: bookFirst === null ? 'many' : bookFirst ? 'named' : 'unknown',
              name: bookFirst ?? '',
            })}
          </Text>
          <Text variant="callout" tone="secondary">
            {t('client.workouts.plan.book.subtitle', { trainers: bookFirst === null ? 'many' : 'one' })}
          </Text>
          <Button
            title={t('client.workouts.plan.book.button')}
            onPress={openBook}
            testID="plan-book"
            style={{ marginTop: Spacing.three }}
          />
        </Card>
      ) : null}
      {packs.length ? <Packs packs={packs} many={new Set(packs.map((p) => p.trainer_id)).size > 1} /> : null}

      <Chips
        options={{ upcoming: t(WHEN.upcoming), past: t(WHEN.past) }}
        value={when}
        onChange={(next) => next && onWhen(next)}
        testIDPrefix="plan-when-"
      />
      {when === 'upcoming' && waiting.length ? (
        <Section title={t('client.workouts.plan.waiting.title')}>
          <Group>
            {waiting.map((r, i) => (
              <WaitingRow
                key={r.id}
                request={r}
                showTrainer={manyTrainers}
                last={i === waiting.length - 1}
                onPress={() => onRequest(r.id)}
              />
            ))}
          </Group>
        </Section>
      ) : null}
      {when === 'past' && declined.length ? (
        <Section title={t('client.workouts.plan.declined.title')}>
          <Group>
            {declined.map((r, i) => (
              <WaitingRow
                key={r.id}
                request={r}
                showTrainer={manyTrainers}
                last={i === declined.length - 1}
                onPress={() => onRequest(r.id)}
              />
            ))}
          </Group>
        </Section>
      ) : null}
      {when === 'upcoming' ? (
        empty ? (
          <EmptyState
            icon="calendar-outline"
            title={t('client.workouts.plan.sessions.empty')}
            message={t('client.workouts.plan.sessions.emptyMessage', {
              state: paused ? 'paused' : bookable.length ? 'book' : !known ? 'unknown' : 'trainer',
              ...personArgs(single),
            })}
            action={
              bookable.length ? (
                <Button
                  title={t('client.workouts.plan.book.button')}
                  size="medium"
                  onPress={openBook}
                  testID="plan-book"
                />
              ) : known ? (
                <TrainerAction trainers={trainers} />
              ) : undefined
            }
          />
        ) : null
      ) : months.length === 0 && !declined.length ? (
        <EmptyState
          compact
          icon="time-outline"
          title={t('client.workouts.plan.past.empty')}
          message={t('client.workouts.plan.past.emptyMessage')}
        />
      ) : null}
    </>
  );
}

// A message as one line of text, with the parts inside <nowrap> kept whole when the line wraps: their spaces become
// no-break spaces and a dash takes word joiners on both sides, so the line breaks only outside them. For a title that
// must be a string (ListRow's), where <T> and its tags can't go.
function wholeParts<K extends Key>(key: K, ...args: ArgList<K>): string {
  const whole = (text: string) =>
    text.replace(/ /g, '\u00a0').replace(/\u2009/g, '\u202f').replace(/\p{Pd}/gu, '\u2060$&\u2060');
  const flat = (list: RichPart[], kept: boolean): string =>
    list.map((p) => (typeof p === 'string' ? (kept ? whole(p) : p) : flat(p.children, kept || p.tag === 'nowrap'))).join('');
  return flat(parts(key, args[0] as Parameters<typeof parts>[1]), false);
}

// A time the person asked for: the day and time, when they asked, Waiting (or, muted, Expired when the
// time passed before the trainer answered, Declined when the trainer couldn't take it).
function WaitingRow({
  request,
  showTrainer,
  last,
  onPress,
}: {
  request: MyTimeRequest;
  showTrainer: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const start = new Date(request.starts_at);
  const end = new Date(start.getTime() + request.duration_minutes * 60_000);
  const expired = request.status === 'expired';
  const declined = request.status === 'declined';
  const when = new Date(request.created_at);
  const name = showTrainer ? firstOf(request, '') : '';
  const asked = {
    trainer: showTrainer ? (name ? 'named' : 'unknown') : 'none',
    name,
    age: askedAge(when),
    when,
  } as const;
  const status = { status: expired ? 'expired' : declined ? 'declined' : 'waiting' } as const;
  // The day with its year when that is not this year, as the format helpers write it (shortDate).
  const year = sameYear(start) ? 'thisYear' : 'otherYear';
  // When it wraps beside the pill, it breaks after the day ("Mon 19 Oct ·" / "10:00–11:00"), never inside: the
  // message keeps the day and the times whole (<nowrap>). As many lines as that takes: a language's date can be long.
  const time = wholeParts('client.workouts.plan.request.title', { year, day: start, from: start, to: end });
  return (
    <ListRow
      title={time}
      titleTone={expired || declined ? 'secondary' : undefined}
      titleStyle={Tabular}
      titleLines={0}
      subtitle={t('client.workouts.plan.request.line', asked)}
      subtitleLines={0}
      status={<StatusPill tone="neutral" label={t('client.workouts.plan.request.status', status)} />}
      onPress={onPress}
      accessibilityLabel={t('client.workouts.plan.request.spoken', { day: start, year, from: start, to: end, ...asked, ...status })}
      accessibilityHint={t('client.workouts.plan.request.hint')}
      testID={`plan-waiting-${request.id}`}
      last={last}
    />
  );
}

// The person's packs of sessions: how many are left of how many, and until when. Never a price.
function Packs({ packs, many }: { packs: MyPack[]; many: boolean }) {
  return (
    <Group testID="plan-pack">
      {packs.map((p, i) => {
        const ends = p.expires_on ?? '';
        const name = many ? firstOf(p, '') : '';
        const pack = {
          pack: p.ended && ends ? 'ended' : p.sessions_left === 0 ? 'usedUp' : 'left',
          ends,
          remaining: p.sessions_left,
          total: p.sessions_total,
          shows: p.ended ? 'used' : ends ? 'ends' : 'open',
          used: p.used,
          many: many ? (name ? 'named' : 'unknown') : 'none',
          name,
        } as const;
        return (
          <ListRow
            key={p.id}
            title={t('client.workouts.plan.pack.title', pack)}
            titleTone={p.ended ? 'secondary' : undefined}
            titleLines={0}
            titleStyle={Tabular}
            leading={<IconTile icon="albums-outline" />}
            subtitle={
              <View style={{ gap: Spacing.two }}>
                <Text variant="footnote" tone="secondary" style={Tabular}>
                  {t('client.workouts.plan.pack.details', pack)}
                </Text>
                {p.ended ? null : (
                  // How much of the pack is used or booked, as the trainer's bar in Voltrix Coach shows it.
                  <ProgressBar
                    progress={p.sessions_total ? (p.sessions_total - p.sessions_left) / p.sessions_total : 0}
                    color={Colors.text}
                  />
                )}
              </View>
            }
            accessibilityLabel={t('client.workouts.plan.pack.spoken', pack)}
            testID={`plan-pack-${p.id}`}
            last={i === packs.length - 1}
          />
        );
      })}
    </Group>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // The months' rows are list cells, so the space between the page's parts is set on each part, not as a gap.
  content: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.tight,
    paddingBottom: Spacing.hero,
  },
  top: {
    gap: Spacing.section,
  },
  // A month's title, as a Section's, with the page's space above it.
  month: {
    marginTop: Spacing.section,
    marginBottom: Spacing.tight,
  },
  // A row of a month's card, cut with the card's corners.
  groupedRow: {
    borderCurve: 'continuous',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.tight,
  },
  quote: {
    marginTop: Spacing.three,
    paddingStart: Spacing.tight,
    borderStartWidth: 2,
    borderStartColor: Colors.borderStrong,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 22,
  },
  weekBar: {
    width: 56,
  },
  weekDay: {
    alignItems: 'flex-start',
  },
  today: {
    ...fontOf('textSemi'),
  },
}));
