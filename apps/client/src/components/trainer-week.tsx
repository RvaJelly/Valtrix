import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { DirIcon } from '@/components/dir';
import {
  Card,
  IconButton,
  IconTile,
  Notice,
  Section,
  segmentOn,
  Skeleton,
  Text,
  textTools,
  useDelayed,
} from '@/components/ui';
import { charWidth, Colors, fontOf, Radius, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { longDate, time24, weekdayShort } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { loadBookingInfo } from '@/lib/booking';
import {
  addDays,
  blockLength,
  blockLine,
  bookFrom,
  daySpokenArgs,
  daySummary,
  daysSpan,
  emptyWords,
  hasHours,
  MIN_FREE_MINUTES,
  pagesFor,
  PAGE_DAYS,
  phoneDay,
  phoneDays,
  planDay,
  rangeWords,
  spokenBlock,
  startWords,
  weeksOf,
  zoneDay,
  zoneNote,
  type Block,
  type BookRules,
  type WeekPage,
} from '@/lib/trainer-week';
import { loadTrainerWeek } from '@/lib/trainers';
import { dayFromKey, zoneWorks } from '@/lib/zones';

type State =
  | { kind: 'loading' }
  // The person may not see this trainer's week, or the database is older: no section at all.
  | { kind: 'hidden' }
  | { kind: 'failed' }
  | { kind: 'ready'; today: string; zone: string; canBook: boolean; pages: Record<number, WeekPage> };

// "Their week": the trainer's free and booked times for 7 days at a time, up to 4 weeks ahead, on the
// phone's days and clock. A day strip picks the day; the day shows as a calm timeline of Free and Booked
// times, never who with. When the trainer takes bookings in the app from this person, a free time opens
// the Book screen on that day. The database decides who may see it; for anyone else the section hides.
export function TrainerWeek({ trainerId, first }: { trainerId: string; first: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  // The week of the strip (0 to 3) and the day picked in it.
  const [week, setWeek] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  // Now, moved on every minute so what has passed leaves the timeline.
  const [now, setNow] = useState(() => Date.now());
  const [pageFailed, setPageFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const showSkeleton = useDelayed(300);
  // Pages asked for, so each is asked once.
  const asked = useRef(new Set<number>());

  const loadFirst = useCallback(
    () =>
      loadTrainerWeek(trainerId).then(
        (page) => {
          asked.current = new Set([0]);
          setNow(Date.now());
          setState(
            page
              ? { kind: 'ready', today: page.from, zone: page.zone, canBook: page.canBook, pages: { 0: page } }
              : { kind: 'hidden' },
          );
        },
        () => setState((s) => (s.kind === 'ready' ? s : { kind: 'failed' })),
      ),
    [trainerId],
  );

  useEffect(() => {
    loadFirst();
  }, [loadFirst]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const ready = state.kind === 'ready' ? state : null;
  const weeks = useMemo(() => (ready ? weeksOf(phoneDays(now, ready.today, ready.zone)) : []), [ready, now]);
  const shownWeek = Math.min(week, Math.max(0, weeks.length - 1));
  const days = useMemo(() => weeks[shownWeek] ?? [], [weeks, shownWeek]);
  // The trainer's pages this week of the phone's days needs (two when the clocks differ).
  const needed = useMemo(
    () => (ready ? pagesFor(daysSpan(days, now), ready.today, ready.zone) : []),
    [ready, days, now],
  );
  const missing = ready ? needed.filter((p) => !ready.pages[p]) : [];

  const loadPages = useCallback(
    (pages: number[], force = false) => {
      if (!ready) return Promise.resolve();
      const ask = pages.filter((p) => force || !asked.current.has(p));
      if (!ask.length) return Promise.resolve();
      ask.forEach((p) => asked.current.add(p));
      return Promise.all(
        ask.map((p) => loadTrainerWeek(trainerId, addDays(ready.today, p * PAGE_DAYS)).then((page) => ({ p, page }))),
      ).then(
        (answers) => {
          // No longer allowed (turned off meanwhile): the section goes.
          if (answers.some((a) => !a.page)) return setState({ kind: 'hidden' });
          setPageFailed(false);
          setState((s) =>
            s.kind === 'ready'
              ? {
                  ...s,
                  canBook: answers[answers.length - 1].page!.canBook,
                  pages: { ...s.pages, ...Object.fromEntries(answers.map((a) => [a.p, a.page!])) },
                }
              : s,
          );
        },
        () => {
          ask.forEach((p) => asked.current.delete(p));
          setPageFailed(true);
        },
      );
    },
    [ready, trainerId],
  );

  // What the trainer's online booking allows, so "Book" shows only on free times a session fits in (after
  // the notice the trainer needs). undefined while loading; null when it can't be told (every free time).
  const canBook = !!ready?.canBook;
  const [rules, setRules] = useState<BookRules | null | undefined>(undefined);
  useEffect(() => {
    if (!canBook) return;
    let alive = true;
    loadBookingInfo(trainerId).then(
      (info) => {
        if (!alive) return;
        const lengths = (info?.lengths ?? []).filter((n) => n > 0);
        setRules(
          info?.can_book
            ? {
                noticeMinutes: info.notice_minutes ?? 0,
                shortest: lengths.length ? Math.min(...lengths) : MIN_FREE_MINUTES,
                horizonDays: info.horizon_days ?? null,
              }
            : null,
        );
      },
      () => alive && setRules(null),
    );
    return () => {
      alive = false;
    };
  }, [canBook, trainerId]);

  const missingKey = missing.join(',');
  useEffect(() => {
    if (missingKey) loadPages(missingKey.split(',').map(Number));
  }, [missingKey, loadPages]);

  if (state.kind === 'hidden') return null;
  if (state.kind === 'loading') {
    return showSkeleton ? (
      <Section title={t('client.trainers.week.title')}>
        <LoadingWeek />
      </Section>
    ) : null;
  }
  if (state.kind === 'failed') {
    return (
      <Section title={t('client.trainers.week.title')}>
        <Notice
          tone="danger"
          action={{
            label: t('client.trainers.tryAgain'),
            loading: retrying,
            onPress: async () => {
              setRetrying(true);
              await loadFirst();
              setRetrying(false);
            },
          }}>
          {t('client.trainers.week.failed', { person: first ? 'named' : 'unknown', name: first })}
        </Notice>
      </Section>
    );
  }

  const loaded = needed.flatMap((p) => (state.pages[p] ? [state.pages[p]] : []));
  const complete = !missing.length;
  const plans = complete ? days.map((d) => planDay(d, loaded, now)) : [];
  const withHours = hasHours(Object.values(state.pages));
  const today = phoneDay(now);
  const day = picked && days.includes(picked) ? picked : days[0];
  const plan = plans.find((p) => p.key === day) ?? null;
  const note = zoneNote(state.zone, first, now);
  // This phone can't work out another zone's clock: the days and times are its own, and the week says so.
  const phoneClock = !zoneWorks();

  const zone = state.zone;
  // The Book screen opens on the day a session could start in the free time, on the trainer's clock.
  function bookAt(block: Block) {
    const start = state.kind === 'ready' && state.canBook && rules !== undefined ? bookFrom(block, now, rules) : null;
    if (start == null) return undefined;
    return () => router.push({ pathname: '/book', params: { trainer: trainerId, day: zoneDay(start, zone) } });
  }

  function changeWeek(to: number) {
    haptic.select();
    setWeek(to);
    setPicked(null);
  }

  return (
    <Section title={t('client.trainers.week.title')}>
      <View style={{ gap: Spacing.tight }} testID="week">
        <View style={styles.weekRow}>
          <Text
            variant="rowTitle"
            style={[Tabular, { flex: 1 }]}
            accessibilityRole="header"
            accessibilityLabel={
              days[0]
                ? t('client.trainers.week.rangeSpoken', { first: days[0], last: days[days.length - 1] })
                : undefined
            }>
            {days.length ? rangeWords(days[0], days[days.length - 1]) : ''}
          </Text>
          <IconButton
            icon="chevron-back"
            label={t('client.trainers.week.earlier')}
            variant="tonal"
            disabled={shownWeek === 0}
            onPress={() => changeWeek(shownWeek - 1)}
            testID="week-earlier"
          />
          <IconButton
            icon="chevron-forward"
            label={t('client.trainers.week.next')}
            variant="tonal"
            disabled={shownWeek >= weeks.length - 1}
            onPress={() => changeWeek(shownWeek + 1)}
            testID="week-next"
          />
        </View>

        <View style={styles.strip}>
          {days.map((key) => {
            const date = dayFromKey(key);
            const selected = key === day;
            const p = plans.find((x) => x.key === key);
            const quiet = !!p && !p.blocks.length;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={t('client.trainers.week.daySpoken', {
                  today: key === today ? 'yes' : 'no',
                  day: key,
                  ...daySpokenArgs(key, p, today, withHours),
                })}
                testID={`week-day-${key}`}
                onPress={() => {
                  if (selected) return;
                  haptic.select();
                  setPicked(key);
                }}
                style={[styles.pill, Platform.OS === 'web' && { cursor: 'pointer' }]}>
                {({ pressed }) => (
                  <View
                    style={[
                      styles.pillInner,
                      selected ? segmentOn() : pressed ? { backgroundColor: Colors.tintPressed } : null,
                    ]}>
                    <Text
                      variant="footnote"
                      tone={selected ? 'primary' : quiet ? 'tertiary' : 'secondary'}
                      style={{ ...fontOf('textMedium') }}
                      maxFontSizeMultiplier={1.3}>
                      {weekdayShort(date)}
                    </Text>
                    <Text
                      variant="callout"
                      tone={quiet && !selected ? 'tertiary' : 'primary'}
                      style={[Tabular, { ...fontOf(selected ? 'textSemi' : 'textMedium') }]}
                      maxFontSizeMultiplier={1.3}>
                      {fmt().number(date.getDate())}
                    </Text>
                    {/* Today's dot, the one orange mark of the strip. */}
                    <View style={[styles.dot, key === today && { backgroundColor: Colors.accent }]} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {pageFailed && !complete ? (
          <Notice
            tone="danger"
            action={{
              label: t('client.trainers.tryAgain'),
              loading: retrying,
              onPress: async () => {
                setRetrying(true);
                await loadPages(missing, true);
                setRetrying(false);
              },
            }}>
            {t('client.trainers.week.pageFailed')}
          </Notice>
        ) : !plan ? (
          <Skeleton height={168} radius={Radius.large} />
        ) : (
          <Card style={{ gap: Spacing.three }} testID={`week-plan-${plan.key}`}>
            <View style={styles.dayHead}>
              <Text variant="headline" style={{ flexShrink: 1 }}>
                {plan.key === today ? t('format.app.day.today') : longDate(dayFromKey(plan.key))}
              </Text>
              {daySummary(plan) ? (
                <Text variant="footnote" tone="secondary" style={Tabular}>
                  {daySummary(plan)}
                </Text>
              ) : null}
            </View>
            {plan.blocks.length ? (
              <View style={styles.timeline}>
                {plan.blocks.map((b) => (
                  <BlockRow key={`${b.kind}-${b.from}`} block={b} now={now} onBook={bookAt(b)} />
                ))}
              </View>
            ) : (
              <View style={styles.empty}>
                <IconTile icon={withHours ? 'moon-outline' : 'calendar-clear-outline'} />
                <Text variant="callout" tone="secondary" style={{ flex: 1 }}>
                  {emptyWords(plan.key, today, withHours)}
                </Text>
              </View>
            )}
          </Card>
        )}

        {note || !withHours || phoneClock ? (
          <View style={{ gap: Spacing.one }}>
            {!withHours ? (
              <Text variant="footnote" tone="secondary">
                {t('client.trainers.week.noHours', { person: first ? 'named' : 'unknown', name: first })}
              </Text>
            ) : null}
            {phoneClock ? (
              <Text variant="footnote" tone="secondary" testID="week-phone-clock">
                {t('format.app.zone.phoneClock')}
              </Text>
            ) : null}
            {note ? (
              <Text variant="footnote" tone="secondary" testID="week-zone-note">
                {note}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Section>
  );
}

// The least room a time's words keep beside "Book".
const BLOCK_WORDS = 120;

// One free or booked time: when it starts, a bar (outlined when free, filled when booked) a little
// longer for a longer time, and the words. A free time the person can book opens the Book screen.
function BlockRow({ block, now, onBook }: { block: Block; now: number; onBook?: () => void }) {
  const [hovered, setHovered] = useState(false);
  const { fontScale } = useWindowDimensions();
  const free = block.kind === 'free';
  const length = blockLength(block, now);
  // 56 for an hour or less, up to 96 for four hours or more.
  const height = Math.round(Math.min(96, Math.max(56, 56 + (block.minutes - 60) * (40 / 180))));
  // The time column fits a late start time as the person's clock writes it ('22:30', or '10:30 pm') and 'Now', at
  // the text size (to 1.3 times, where the time stops growing).
  const timeWidth = Math.ceil(timeColumnWidth() * Math.min(Math.max(fontScale, 1), 1.3));
  const content = (pressed: boolean) => (
    <View style={[styles.block, { minHeight: height }, pressed && { backgroundColor: Colors.tint }]}>
      <Text
        variant="footnote"
        tone="secondary"
        style={[styles.time, Tabular, { width: timeWidth }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}>
        {startWords(block, now)}
      </Text>
      <View style={[styles.bar, free ? styles.barFree : styles.barBooked]} />
      <View style={styles.blockMain}>
        <View style={styles.blockText}>
          <View style={styles.blockTitle}>
            <Text variant="rowTitle" tone={free ? 'primary' : 'secondary'}>
              {free ? t('client.trainers.week.free') : t('client.trainers.week.booked')}
            </Text>
            {length ? (
              <Text variant="footnote" tone="secondary" style={Tabular}>
                {length}
              </Text>
            ) : null}
          </View>
          <Text variant="footnote" tone="secondary" style={Tabular}>
            {blockLine(block)}
          </Text>
        </View>
        {onBook ? (
          <View style={styles.bookLink}>
            <Text variant="footnote" style={{ ...fontOf('textMedium') }}>
              {t('client.trainers.week.book')}
            </Text>
            <DirIcon name="chevron-forward" size={14} color={Colors.textTertiary} />
          </View>
        ) : null}
      </View>
    </View>
  );
  if (!onBook) {
    return (
      <View accessible accessibilityLabel={spokenBlock(block, now)} testID={`week-${block.kind}`}>
        {content(false)}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenBlock(block, now)}
      accessibilityHint={t('client.trainers.week.bookHint')}
      onPress={onBook}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID="week-free-book"
      style={Platform.OS === 'web' ? { cursor: 'pointer' } : undefined}>
      {({ pressed }) => content(pressed || hovered)}
    </Pressable>
  );
}

// The width of the time column at the text size: room for a late start time as the person's clock writes it and for
// 'Now', measured from those formatted samples (design-worldwide 6.4) in the footnote's type, and never narrower than
// the 48 it always had.
function timeColumnWidth(): number {
  const size = Number(Type.footnote.fontSize ?? 13);
  const tools = textTools();
  const widest = Math.max(tools.count(time24(new Date(2000, 0, 1, 22, 30))), tools.count(t('client.trainers.week.now')));
  return Math.max(48, Math.ceil(widest * charWidth('footnote') * size));
}

// The strip and a day card, while the week loads.
function LoadingWeek() {
  return (
    <View style={{ gap: Spacing.tight }} accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
      <Skeleton width={120} height={16} radius={8} />
      <Skeleton height={64} radius={Radius.medium} />
      <Skeleton height={168} radius={Radius.large} />
    </View>
  );
}

const styles = themed(() => ({
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  // The segmented control's track: a tint fill holding the 7 day pills.
  strip: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
  },
  pill: {
    flex: 1,
    minWidth: 0,
  },
  pillInner: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.one + 2,
    paddingBottom: Spacing.one,
    borderRadius: 10,
    gap: 1,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 2,
  },
  dayHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: Spacing.tight,
    rowGap: Spacing.one,
  },
  timeline: {
    gap: 6,
    marginHorizontal: -Spacing.two,
  },
  block: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.tight,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.medium,
  },
  time: {
    paddingTop: 2,
  },
  bar: {
    width: 6,
    borderRadius: 3,
  },
  // Booked: a quiet filled bar. Free: an open bar, drawn in the text colour, the time to look for.
  barBooked: {
    backgroundColor: Colors.textTertiary,
  },
  barFree: {
    borderWidth: 1.5,
    borderColor: Colors.text,
  },
  // "Book" stands beside the words while they keep room to read, and under them when they wouldn't (a longer word, a
  // narrow phone): the layout decides, so nothing is measured.
  blockMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    columnGap: Spacing.tight,
  },
  blockText: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: BLOCK_WORDS,
    minWidth: 0,
    paddingVertical: 1,
    gap: 2,
  },
  // "Free" and its length, on one line while they fit.
  blockTitle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: Spacing.two,
  },
  // On the line of "Free".
  bookLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingTop: 3,
    gap: 2,
  },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
}));
