import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnnouncementBanner } from '@/components/announcement-banner';
import { AnswerNotice } from '@/components/answer-notice';
import { Avatar } from '@/components/avatar';
import { CancelledNotice } from '@/components/cancelled-notice';
import { DirIcon, LtrOnly, useRTL } from '@/components/dir';
import { InviteCard } from '@/components/invite-card';
import { InvitePaste } from '@/components/invite-paste';
import { canJoin, JoinCall } from '@/components/join-call';
import { BrokenInviteNotice, LinkInviteSheet } from '@/components/link-invite';
import { LanguageOffer } from '@/components/language-offer';
import { NoticeLine } from '@/components/notices-list';
import { ReminderOffer } from '@/components/reminder-offer';
import { SessionRow } from '@/components/session-row';
import { SessionSheet } from '@/components/session-sheet';
import { StoriesRow } from '@/components/stories-row';
import { useToast } from '@/components/toast';
import { TodayCard } from '@/components/today-card';
import { TrainerCircle } from '@/components/trainer-circle';
import {
  Button,
  Card,
  EnterUp,
  fitFont,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  PageHeader,
  Section,
  Skeleton,
  SkeletonRows,
  StatStrip,
  StatusPill,
  Text,
  TextLink,
  textTools,
  useDelayed,
} from '@/components/ui';
import { WaitingSheet } from '@/components/waiting-sheet';
import { BRAND, charWidth, Colors, Layout, Radius, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t } from '@/i18n';
import { useFreshScreen } from '@/lib/app-active';
import { useAuth } from '@/lib/auth';
import { firstOf, packForDay } from '@/lib/book-times';
import {
  loadInfosFor,
  loadMyPacks,
  loadMyTimeRequests,
  type BookingInfo,
  type BookingInfos,
  type MyPack,
  type MyTimeRequest,
} from '@/lib/booking';
import { useChatEvents } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { dayOffset, longDate, relative, timeRange } from '@/lib/format';
import { steadyNow } from '@/lib/fresh-rule';
import { haptic } from '@/lib/haptics';
import type { HealthForm } from '@/lib/health';
import { Ionicons } from '@/lib/ionicons';
import { loadMyForm } from '@/lib/my-health';
import { pruneOldNews } from '@/lib/news';
import { loadSeen, loadStories, type StoryGroup } from '@/lib/posts';
import { refreshReminders } from '@/lib/reminders';
import { serial, serialLoad, type Current } from '@/lib/serial';
import { addDays, dayKey, endOf, formatDay, loadSessions, trainerName, type Session } from '@/lib/sessions';
import { loadToday, mergeToday, type TodayData } from '@/lib/today';
import {
  listTrainersForMe,
  loadInvites,
  loadMyAsks,
  loadTrainers,
  trainerTitle,
  withdrawAsk,
  type Invite,
  type MyPersonRequest,
  type PublicTrainer,
  type Trainer,
} from '@/lib/trainers';
import { useVisits } from '@/lib/visits';

// When the health card was put away ("Not now"): it stays away for 30 days.
const HEALTH_HIDDEN_KEY = 'voltrix.healthCardHiddenAt';
const HEALTH_HIDDEN_FOR = 30 * 86_400_000;
// What the health card says the form takes (client.home.health.text).
const HEALTH_QUESTIONS = 8;
const HEALTH_MINUTES = 2;

// The part of the day the greeting names (client.home.greeting).
function dayPart() {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

// A trainer's name for a sentence: named, or '' when they have none, and the sentence then says "your trainer".
function personOf(name: string | null | undefined) {
  return { person: name ? ('named' as const) : ('unknown' as const), name: name ?? '' };
}

// The same for a sentence about one trainer or several: null when there are several.
function whoOf(name: string | null) {
  return { person: manyOf(name), name: name ?? '' };
}

function manyOf(name: string | null): 'named' | 'unknown' | 'many' {
  if (name === null) return 'many';
  return name ? 'named' : 'unknown';
}

// How long ago a request was sent, as client.home.waiting.row says it: just now, in words up to a week, else the day.
function ageOf(at: Date, now: Date) {
  if (!(now.getTime() - at.getTime() >= 60_000)) return 'now' as const;
  return dayOffset(at, now) <= -7 ? ('older' as const) : ('recent' as const);
}

type HomeData = {
  // Null when they couldn't be loaded.
  trainers: Trainer[] | null;
  // Trainers waiting for a yes or no; null when they couldn't be loaded (and none were known).
  invites: Invite[] | null;
  everyone: PublicTrainer[];
  // Booked sessions that hadn't ended when they were loaded; null when they couldn't be loaded.
  sessions: Session[] | null;
  // Sessions still to come that a trainer cancelled.
  cancelled: Session[];
  doneThisMonth: number;
  stories: StoryGroup[];
  seen: Set<string>;
  // Booking in the app. Each part is empty when it couldn't load or the database is older.
  // What each trainer allows, by trainer id; undefined until known (no "books your sessions" before then).
  infos: Record<string, BookingInfo> | undefined;
  // Times asked for: waiting, or answered lately (the waiting sheet shows what became of one).
  requests: MyTimeRequest[];
  packs: MyPack[];
  // A request to train sent to a trainer, while it waits; undefined when it couldn't be loaded.
  ask: MyPersonRequest | null | undefined;
  // The person's health form: null when not filled in, undefined when it isn't known.
  health: HealthForm | null | undefined;
};

// Trainers on Voltrix for someone without a trainer, as the Trainers list has them: none a block hides,
// and those taking new clients first.
async function loadEveryone(): Promise<PublicTrainer[]> {
  const listed = await listTrainersForMe();
  return [...listed.filter((t) => t.accepting_clients), ...listed.filter((t) => !t.accepting_clients)];
}

// The trainer directory (Trainers on Voltrix) is kept this long between Home's loads. A link that starts or
// ends, pull to refresh, Try again, and a visit to a place where someone can be blocked load it again at once.
const DIRECTORY_FOR = 5 * 60_000;

// The directory kept between loads: what it was, when it was asked for, and for whom. A drop also stops an
// answer still on its way from being kept.
const directory: { kept: { list: PublicTrainer[]; at: number; user: string | undefined } | null; drops: number } = {
  kept: null,
  drops: 0,
};

function dropDirectory() {
  directory.kept = null;
  directory.drops += 1;
}

async function directoryFor(user: string | undefined): Promise<PublicTrainer[]> {
  const kept = directory.kept;
  if (kept && kept.user === user && steadyNow() - kept.at < DIRECTORY_FOR) return kept.list;
  const drops = directory.drops;
  const at = steadyNow();
  const list = await loadEveryone();
  if (directory.drops === drops) directory.kept = { list, at, user };
  return list;
}

// Home loads again when it shows, or the app comes back, only when what it shows is more than 30 seconds old,
// news of these kinds came while it was hidden (or was missed while the live connection was down), or the
// person went somewhere that may have changed it (lib/visits.ts). Pull to refresh, Try again and Home's own
// cards and sheets load at once.
const HOME_KINDS = ['link', 'session', 'news'];
// The Today card: a trainer changed the plan or replied to a check-in.
const TODAY_KINDS = ['plan', 'progress'];

// Pages that only show things or change nothing Home shows.
const SETTINGS_READ = [
  'settings/index',
  'settings/appearance',
  'settings/units',
  'settings/help',
  'settings/legal/[doc]',
  'settings/privacy-policy',
  'settings/notifications',
  'settings/calendar',
  'settings/messages',
  'rules',
];
// Places that can't change Home's trainers, invites, sessions, stories, booking, requests and health card. Any
// other place (asking for a time, a request to train, the health form, a story seen or posted, Plan's sheets,
// someone blocked, a new screen) makes Home load again when it shows.
const HOME_SAFE = new Set([
  ...SETTINGS_READ,
  '(tabs)/chats',
  '(tabs)/nutrition',
  'nutrition/custom',
  'nutrition/scan',
  'nutrition/search',
  'habits',
  'progress/index',
  'progress/check-in',
  'progress/photos',
  'workouts/[id]',
  'workouts/history',
  'workouts/live',
  'workouts/log/[id]',
  'call',
  'trainers/index',
]);
// Places that can't change the Today card: today's workouts, food, habits, check-in and a workout on the phone.
const TODAY_SAFE = new Set([
  ...SETTINGS_READ,
  'settings/profile',
  '(tabs)/chats',
  'call',
  'book',
  'health',
  'posts/new',
  'trainers/index',
]);
// Places where nobody can be blocked or hidden, so the directory stays as it was.
const DIRECTORY_SAFE = new Set([
  ...HOME_SAFE,
  'settings/profile',
  '(tabs)/plan',
  'book',
  'health',
  'posts/new',
  'sessions',
]);

// Home's loads overlap (focus, coming back to the app, live news), so they run one at a
// time, in order: an older answer can't bring back an invite a newer one removed. A load
// asked to refresh reminders leaves that to the next load that gets the sessions (a newly
// linked trainer may have sessions booked already).
// `now` starts a fresh load straight away when the person asked for it (see serial). It answers
// whether the trainers and sessions loaded (by this load, or a newer one it waited for).
function loadsInOrder(loadOnce: (current: Current) => Promise<boolean>) {
  // The first load sets the reminders.
  let wantReminders = true;
  let ok = false;
  const inOrder = serial(async (current) => {
    ok = false;
    const loaded = await loadOnce(current);
    if (current(false)) ok = loaded;
    if (loaded && wantReminders) {
      wantReminders = false;
      refreshReminders();
    }
  });
  const load = async (reminders = true, now = false) => {
    if (reminders) wantReminders = true;
    await inOrder(now);
    return ok;
  };
  // The next load that gets the sessions also sets the reminders again.
  return Object.assign(load, {
    askReminders: () => {
      wantReminders = true;
    },
  });
}

export default function Home() {
  const { session, profile, profileStatus, refreshProfile } = useAuth();
  const [data, setData] = useState<HomeData | null>(null);
  // Something on Home couldn't be loaded (client.home.loadFailed).
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // The time the screen was last drawn for, moved on every minute so a session that
  // has ended leaves "Next session".
  const [now, setNow] = useState(() => new Date());
  const firstName = profile?.full_name?.split(' ')[0];
  const isTrainer = profile?.role === 'trainer';
  const isClient = profile?.role === 'client';
  const showSkeleton = useDelayed(300);

  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const planTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "I have an invite code": the sheet for a code from a trainer's WhatsApp message.
  const [codeOpen, setCodeOpen] = useState(false);
  // A code taken from the clipboard with Paste: the sheet opens with it and checks it. An invite that came with a
  // link opens the same sheet by itself (components/link-invite.tsx).
  const [pastedCode, setPastedCode] = useState<string | null>(null);
  // The connect card's ways in (the email, the code, Check again and Paste): Paste's note never covers them.
  const waysIn = useRef<View>(null);
  // The session or waiting request opened in its sheet, by id, so a reload shows what is true now.
  const [openSession, setOpenSession] = useState<string | null>(null);
  const [openRequest, setOpenRequest] = useState<string | null>(null);
  // When the health card was put away; 0 when never (or the phone couldn't say).
  const [healthHiddenAt, setHealthHiddenAt] = useState<number | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const toast = useToast();

  useEffect(() => {
    AsyncStorage.getItem(HEALTH_HIDDEN_KEY)
      .then((raw) => setHealthHiddenAt(Number(raw) || 0))
      .catch(() => setHealthHiddenAt(0));
  }, []);

  // The Today card loads on its own, so the rest of Home never waits for it. A part that
  // fails keeps the last answer for the same day. It answers whether every part loaded.
  const [today, setToday] = useState<TodayData | null>(null);
  const userId = session?.user.id;
  const loadTodayInOrder = useMemo(
    () =>
      serialLoad(async (current) => {
        if (!userId) return false;
        const t = await loadToday(userId).catch(() => null);
        if (!t || !current()) return false;
        setToday((old) => mergeToday(old, t));
        return Boolean(t.plan && t.nutrition && t.habits && t.targets && t.checkIns);
      }),
    [userId],
  );

  // Each part loads on its own, so stories and trainers still show when the sessions
  // can't be loaded, and a failed refresh keeps what was already on screen. Home draws as
  // soon as these are in; the Book buttons come when the booking info lands, if it is later.
  // True when the trainers and sessions loaded and were shown.
  const loadOnce = useCallback(
    async (current: Current) => {
      const start = new Date();
      const monthStart = new Date(start.getFullYear(), start.getMonth(), 1);
      // Old news is tidied once a day.
      pruneOldNews();
      const everyoneAsked = directoryFor(userId).catch(() => null);
      const trainersAsked = loadTrainers().catch(() => null);
      const booking: { done: boolean; infos: BookingInfos | undefined } = { done: false, infos: undefined };
      const bookingAsked = loadInfosFor(trainersAsked).then((infos) => {
        booking.done = true;
        booking.infos = infos;
      });
      // Booking, request and health calls answer undefined when they fail, so what was shown stays.
      const [trainers, invites, sessions, everyone, stories, seen, requests, packs, asks, health] = await Promise.all([
        trainersAsked,
        loadInvites().catch(() => null),
        loadSessions(monthStart, addDays(start, 90)).catch(() => null),
        everyoneAsked,
        loadStories().catch(() => null),
        loadSeen(),
        loadMyTimeRequests().catch(() => undefined),
        loadMyPacks().catch(() => undefined),
        loadMyAsks().catch(() => undefined),
        loadMyForm().catch(() => undefined),
      ]);
      // Nothing came back: say so, but leave the screen to an older load that may still answer.
      if (!trainers && !invites && !sessions && !everyone && !stories) {
        if (current(false)) setError(true);
        return false;
      }
      // A newer load has shown its answer already, so this one's is older.
      if (!current()) return false;
      // Booking info that is in already shows with the rest; otherwise what was shown stays until it lands.
      const infosNow = booking.done ? booking.infos : undefined;
      setNow(new Date());
      // Invites and a request to train decide the Get started card, so a failure there says so too.
      setError(!(trainers && sessions && invites && asks !== undefined));
      setData((old) => ({
        // A trainer who added the client twice shows once.
        trainers:
          trainers?.filter((t, i) => trainers.findIndex((x) => x.trainer_id === t.trainer_id) === i) ??
          old?.trainers ??
          null,
        invites: invites ?? old?.invites ?? null,
        everyone: everyone ?? old?.everyone ?? [],
        sessions: sessions
          ? sessions.filter((s) => s.status === 'scheduled' && endOf(s) > start)
          : (old?.sessions ?? null),
        cancelled: sessions
          ? sessions.filter((s) => s.status === 'cancelled' && !s.cancelled_by_me && new Date(s.starts_at) > start)
          : (old?.cancelled ?? []),
        doneThisMonth: sessions ? sessions.filter((s) => s.status === 'completed').length : (old?.doneThisMonth ?? 0),
        stories: stories ?? old?.stories ?? [],
        seen,
        infos: infosNow ?? old?.infos,
        requests: requests === undefined ? (old?.requests ?? []) : (requests ?? []),
        packs: packs === undefined ? (old?.packs ?? []) : (packs ?? []),
        ask: asks === undefined ? old?.ask : ((asks ?? []).find((a) => a.status === 'pending') ?? null),
        // An older database (undefined from loadMyForm) hides the card, as does a failed first load.
        health: health === undefined ? old?.health : health,
      }));
      if (!booking.done) {
        await bookingAsked;
        const infos = booking.infos;
        if (infos && current()) setData((old) => (old ? { ...old, infos } : old));
      }
      return Boolean(trainers && sessions && invites && asks !== undefined);
    },
    [userId],
  );

  const load = useMemo(() => loadsInOrder(loadOnce), [loadOnce]);
  // Home's data: loaded when it shows and when the app comes back, by the freshness rule (HOME_KINDS). A load
  // the person asked for starts straight away, without waiting for a stuck load.
  const nowNext = useRef(false);
  const { reload, update, stale } = useFreshScreen(
    () => {
      const now = nowNext.current;
      nowNext.current = false;
      return load(false, now);
    },
    { maxAge: 30, kinds: HOME_KINDS, key: userId ?? null, whileHidden: 'later' },
  );
  const loadNow = useCallback(
    (reminders = true) => {
      if (reminders) load.askReminders();
      nowNext.current = true;
      return reload();
    },
    [load, reload],
  );
  // An invite was answered here: load now, the directory too.
  const answered = useCallback(() => {
    dropDirectory();
    return loadNow();
  }, [loadNow]);

  // The Today card's data, by the same rule (TODAY_KINDS). It is asked for after Home's own data, so the next
  // session and the trainers come first. A change made on the Today card itself loads at once, without waiting
  // for a stuck load.
  const todayNow = useRef(false);
  const {
    reload: reloadToday,
    update: updateToday,
    stale: staleToday,
  } = useFreshScreen(
    () => {
      const now = todayNow.current;
      todayNow.current = false;
      return loadTodayInOrder(now);
    },
    { maxAge: 30, kinds: TODAY_KINDS, key: userId ?? null, whileHidden: 'later' },
  );
  const todayChanged = useCallback(() => {
    todayNow.current = true;
    return reloadToday();
  }, [reloadToday]);

  // Somewhere else in the app the person may have changed what Home shows (lib/visits.ts): it loads again the
  // next time it shows.
  useVisits('(tabs)/index', (place) => {
    if (!HOME_SAFE.has(place)) stale();
    if (!TODAY_SAFE.has(place)) staleToday();
    if (!DIRECTORY_SAFE.has(place)) dropDirectory();
  });

  // Live news. While Home is hidden it only marks what it changed, to load the next time Home shows.
  useChatEvents((event) => {
    if (event.type === 'link') {
      // A trainer invited this person, or an invite or link changed on another phone. One answer can send
      // several pieces of news at once, so load once they have stopped. A newly linked trainer may have
      // sessions booked already (reminders), and the directory is only for someone without a trainer.
      dropDirectory();
      load.askReminders();
      if (linkTimer.current) clearTimeout(linkTimer.current);
      linkTimer.current = setTimeout(() => {
        linkTimer.current = null;
        update();
      }, 250);
    } else if (event.type === 'progress') {
      // A trainer replied to a check-in.
      updateToday();
    } else if (event.type === 'session' || event.type === 'news') {
      // A trainer booked, moved, cancelled or marked a session, or answered a time the person asked
      // for or their request to train: the next session or a waiting request may have changed.
      if (sessionTimer.current) clearTimeout(sessionTimer.current);
      sessionTimer.current = setTimeout(() => {
        sessionTimer.current = null;
        update();
      }, 1000);
    } else if (event.type === 'plan') {
      // The plan changed: today's workouts on the Today card may have too.
      if (planTimer.current) clearTimeout(planTimer.current);
      planTimer.current = setTimeout(() => {
        planTimer.current = null;
        updateToday();
      }, 1000);
    }
  });
  useEffect(
    () => () => {
      for (const timer of [linkTimer, sessionTimer, planTimer]) {
        if (timer.current) clearTimeout(timer.current);
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      // The time moves on when Home shows, every minute, and when the app comes back, so a session that has
      // ended leaves "Next session" whether or not anything loads.
      const tick = () => setNow(new Date());
      tick();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') tick();
      });
      const timer = setInterval(tick, 60_000);
      return () => {
        sub.remove();
        clearInterval(timer);
      };
    }, []),
  );

  // A new day: the Today card loads that day's workouts, food and habits.
  const todayDay = today?.day;
  useEffect(() => {
    if (todayDay && dayKey(now) > todayDay) updateToday();
  }, [now, todayDay, updateToday]);

  async function refresh() {
    setRefreshing(true);
    dropDirectory();
    await Promise.all([loadNow(), todayChanged(), profile ? null : refreshProfile()]);
    setRefreshing(false);
  }

  // Also asks for the person's account again when it couldn't be loaded.
  async function retry() {
    setRetrying(true);
    dropDirectory();
    await Promise.all([loadNow(), todayChanged(), profile ? null : refreshProfile()]);
    setRetrying(false);
  }

  // Sessions that ended since they were loaded drop off here.
  const upcoming = data?.sessions?.filter((s) => endOf(s) > now) ?? null;
  const next = upcoming?.[0];
  const later = upcoming?.slice(1, 4) ?? [];
  // A session in the next 24 hours is the most important thing on the screen, so it comes first, above
  // the Today card; one further off sits below it.
  const hasTrainers = !!data?.trainers && data.trainers.length > 0;
  const nextSoon = !!next && hasTrainers && new Date(next.starts_at).getTime() - now.getTime() < 86_400_000;
  // The trainers loaded but the sessions didn't: the Next session card says so instead.
  const sessionsMissing = !!data?.trainers && !upcoming;

  // Only once the invites and any request to train are known: "Connect with your trainer" never shows over them.
  const waiting =
    !!data?.trainers && data.trainers.length === 0 && !!data.invites && !data.invites.length && data.ask !== undefined;

  // Booking in the app: the trainers who take bookings from this person.
  const infosKnown = !!data?.infos;
  const bookable = (data?.trainers ?? []).filter((trainer) => data?.infos?.[trainer.trainer_id]?.can_book);
  // Someone to book with: the empty state then asks to book.
  const canBook = bookable[0] !== undefined;
  const bookOne = bookable.length === 1 ? bookable[0] : null;
  // The first name of the trainer to book with, '' when they have none; null when there are several.
  const bookFirst = bookOne ? firstOf(data!.infos![bookOne.trainer_id], firstOf(bookOne, '')) : null;
  const openBook = () =>
    router.push(bookOne ? { pathname: '/book', params: { trainer: bookOne.trainer_id } } : '/book');
  const soleFirst = data?.trainers?.length === 1 ? firstOf(data.trainers[0], '') : null;
  const bookPack =
    bookOne && data
      ? packForDay(data.packs, bookOne.trainer_id, data.infos?.[bookOne.trainer_id]?.today ?? dayKey(now))
      : null;
  const requests =
    data?.requests
      .filter((r) => r.status === 'pending' && new Date(r.starts_at) > now)
      .sort((a, b) => (a.starts_at < b.starts_at ? -1 : a.starts_at > b.starts_at ? 1 : 0)) ?? [];
  const waitingFirsts = new Set(requests.map((r) => firstOf(r, '')));
  const healthShown =
    hasTrainers &&
    data?.health === null &&
    healthHiddenAt !== null &&
    now.getTime() - healthHiddenAt >= HEALTH_HIDDEN_FOR;
  const healthWho = data?.trainers?.length === 1 ? firstOf(data.trainers[0], '') : null;
  const openedSession = openSession ? (upcoming?.find((s) => s.id === openSession) ?? null) : null;
  const openedRequest = openRequest ? (data?.requests.find((r) => r.id === openRequest) ?? null) : null;

  function hideHealth() {
    haptic.select();
    const at = Date.now();
    setHealthHiddenAt(at);
    AsyncStorage.setItem(HEALTH_HIDDEN_KEY, String(at)).catch(() => {});
  }

  async function withdrawRequest(ask: MyPersonRequest) {
    const who = personOf(firstOf(ask, ''));
    const sure = await confirm(
      t('client.home.withdraw.title'),
      t('client.home.withdraw.body', who),
      t('client.home.withdraw.confirm'),
    );
    if (!sure) return;
    setWithdrawing(true);
    try {
      toast((await withdrawAsk(ask.id)) ? t('client.home.withdraw.done') : t('client.home.withdraw.answered', who));
      loadNow(false);
    } catch (e) {
      haptic.warning();
      toast(plainError(e, t('client.home.withdraw.failed')));
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />
        }>
        <View style={{ gap: Spacing.gutter }}>
          {/* Settings moved off the tab bar, so it lives behind the gear at the top of Home. */}
          <PageHeader
            brand
            eyebrow={longDate(now)}
            title={t('client.home.greeting', {
              part: dayPart(),
              person: firstName ? 'named' : 'unknown',
              name: firstName ?? '',
            })}
            actions={
              <IconButton
                icon="settings-outline"
                label={t('client.home.settings')}
                onPress={() => router.push('/settings')}
              />
            }
          />
          <AnnouncementBanner app="client" />
          <NoticeLine />
          <LanguageOffer />
          {data ? (
            <StoriesRow
              groups={data.stories}
              seen={data.seen}
              me={{ name: profile?.full_name ?? null, avatar: profile?.avatar_url ?? null }}
            />
          ) : null}
        </View>

        {isClient ? <AnswerNotice place="home" testID="home-answer" /> : null}
        <CancelledNotice sessions={data?.cancelled ?? null} testID="home-cancelled" />
        <BrokenInviteNotice testID="home-invite-broken" />

        {/* A web page can't be pulled down to refresh, so there's always a button. */}
        {error && !sessionsMissing ? (
          <Notice tone="danger" action={{ label: t('client.home.tryAgain'), onPress: retry, loading: retrying }}>
            {t('client.home.loadFailed')}
          </Notice>
        ) : null}
        {/* Not while the first load of the profile is still running with no copy on the phone (a slow start). */}
        {data && !profile && profileStatus !== 'loading' ? (
          <Notice
            tone="danger"
            action={{
              label: t('client.home.tryAgain'),
              onPress: retry,
              loading: retrying,
              testID: 'home-profile-retry',
            }}>
            {t('client.home.profileFailed')}
          </Notice>
        ) : null}
        {!data && !error && showSkeleton ? (
          <View style={{ gap: Spacing.tight }}>
            <Skeleton height={200} radius={Radius.large} />
            <SkeletonRows count={3} />
          </View>
        ) : null}

        {data?.invites?.map((invite) => (
          <InviteCard key={invite.client_id} invite={invite} onAnswered={answered} />
        ))}

        {waiting && isTrainer ? (
          <Card style={styles.connect}>
            <Text variant="label" tone="secondary">
              {t('client.home.trainerAccount.label')}
            </Text>
            <Text variant="headline">{t('client.home.trainerAccount.title')}</Text>
            <Text variant="callout" tone="secondary">
              {t('client.home.trainerAccount.text')}
            </Text>
            <Text variant="callout" tone="secondary">
              {t('client.home.trainerAccount.email', { email: session?.user.email ?? '' })}
            </Text>
            <View ref={waysIn} style={styles.connect}>
              <EnterCode onPress={() => setCodeOpen(true)} />
              <Button title={t('client.home.checkAgain')} icon="refresh" variant="secondary" onPress={refresh} loading={refreshing} />
              <InvitePaste onCode={setPastedCode} keepClear={waysIn} testID="home-paste" />
            </View>
          </Card>
        ) : null}

        {/* A request to train that waits comes before Get started: it is what happens next. */}
        {data && !hasTrainers && data.ask ? (
          <EnterUp>
            <Card style={{ gap: Spacing.one }} testID="home-request-sent">
              <Text variant="headline">
                {t('client.home.request.sent', personOf(data.ask.trainer_name || data.ask.business_name))}
              </Text>
              <Text variant="callout" tone="secondary">
                {t('client.home.request.text', personOf(firstOf(data.ask, '')))}
              </Text>
              <View style={{ alignSelf: 'flex-start', opacity: withdrawing ? 0.5 : 1 }}>
                <TextLink
                  label={t('client.home.request.withdraw')}
                  onPress={() => (withdrawing ? undefined : withdrawRequest(data.ask!))}
                  testID="home-request-withdraw"
                />
              </View>
            </Card>
          </EnterUp>
        ) : null}

        {waiting && isClient ? (
          <Card style={styles.connect}>
            <Text variant="label" tone="secondary">
              {t('client.home.connect.label')}
            </Text>
            <Text variant="headline">{t('client.home.connect.title')}</Text>
            <Text variant="callout" tone="secondary">
              {t('client.home.connect.text')}
            </Text>
            <View ref={waysIn} style={styles.connect}>
              <EmailRow email={session?.user.email ?? ''} />
              <EnterCode onPress={() => setCodeOpen(true)} />
              <Button title={t('client.home.checkAgain')} icon="refresh" variant="secondary" onPress={refresh} loading={refreshing} />
              <InvitePaste onCode={setPastedCode} keepClear={waysIn} testID="home-paste" />
            </View>
          </Card>
        ) : null}

        {nextSoon && next ? (
          <EnterUp>
            <NextSession session={next} now={now} />
          </EnterUp>
        ) : null}

        {today && userId ? (
          <TodayCard today={today} userId={userId} hasTrainers={hasTrainers} onChanged={todayChanged} />
        ) : null}

        {data?.trainers && hasTrainers ? (
          <>
            {!upcoming ? (
              <Notice tone="danger" action={{ label: t('client.home.tryAgain'), onPress: retry, loading: retrying }}>
                {t('client.home.sessionsFailed')}
              </Notice>
            ) : next ? (
              nextSoon ? null : (
                <EnterUp>
                  <NextSession session={next} now={now} />
                </EnterUp>
              )
            ) : (
              // EmptyState's compact row, with a title that takes the lines it needs beside Book in a longer language.
              <Group>
                <ListRow
                  title={t('client.home.none.title')}
                  titleLines={0}
                  subtitle={
                    <Text variant="footnote" tone="secondary" numberOfLines={3}>
                      {canBook
                        ? t('client.home.none.book', personOf(bookFirst))
                        : !infosKnown
                          ? t('client.home.none.later')
                          : t('client.home.none.trainerBooks', personOf(soleFirst))}
                    </Text>
                  }
                  leading={<IconTile icon="calendar-clear-outline" />}
                  trailing={
                    canBook ? (
                      <Button
                        title={t('client.home.none.button')}
                        variant="secondary"
                        size="small"
                        onPress={openBook}
                        testID="home-book"
                      />
                    ) : undefined
                  }
                  last
                />
              </Group>
            )}

            <ReminderOffer />

            {later.length ? (
              <Section
                title={t('client.home.comingUp')}
                action={{
                  label: t('client.home.seeAll'),
                  onPress: () => router.navigate({ pathname: '/plan', params: { view: 'sessions' } }),
                }}>
                <Group>
                  {later.map((s, i) => (
                    <SessionRow
                      key={s.id}
                      session={s}
                      showDay
                      showMonth
                      showTrainer={data.trainers!.length > 1}
                      variant="grouped"
                      last={i === later.length - 1}
                      onPress={() => setOpenSession(s.id)}
                    />
                  ))}
                </Group>
              </Section>
            ) : null}

            {/* Booking again, once something is booked: quiet, as Home's orange belongs to the Today card. */}
            {bookable.length && next ? (
              <EnterUp>
                <Card
                  onPress={openBook}
                  accessibilityLabel={t('client.home.bookAgain.spoken', whoOf(bookFirst))}
                  testID="home-book-card">
                  <View style={styles.bookRow}>
                    <IconTile icon="calendar-outline" />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="rowTitle">{t('client.home.bookAgain.title')}</Text>
                      <Text variant="footnote" tone="secondary" style={Tabular}>
                        {t('client.home.bookAgain.text', {
                          ...whoOf(bookFirst),
                          pack: bookPack ? 'yes' : 'no',
                          remaining: bookPack?.sessions_left ?? 0,
                        })}
                      </Text>
                    </View>
                    <DirIcon name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </View>
                </Card>
              </EnterUp>
            ) : null}

            {requests.length ? (
              <EnterUp>
                <View testID="home-waiting">
                  <Section
                    title={t('client.home.waiting.title', whoOf(waitingFirsts.size === 1 ? [...waitingFirsts][0] : null))}>
                    <Group>
                      {requests.map((r, i) => {
                        const start = new Date(r.starts_at);
                        const end = new Date(start.getTime() + r.duration_minutes * 60_000);
                        return (
                          <ListRow
                            key={r.id}
                            title={t('client.home.waiting.when', {
                              year: start.getFullYear() === now.getFullYear() ? 'this' : 'another',
                              start,
                              range: timeRange(start, end),
                            })}
                            titleStyle={Tabular}
                            titleLines={0}
                            subtitleLines={3}
                            subtitle={t('client.home.waiting.row', {
                              ...personOf(firstOf(r, '')),
                              age: ageOf(new Date(r.created_at), now),
                              when: new Date(r.created_at),
                            })}
                            onPress={() => setOpenRequest(r.id)}
                            accessibilityHint={t('client.home.waiting.hint')}
                            testID={`home-waiting-${r.id}`}
                            last={i === requests.length - 1}
                          />
                        );
                      })}
                    </Group>
                  </Section>
                </View>
              </EnterUp>
            ) : null}

            {healthShown ? (
              <EnterUp>
                <Card style={{ gap: Spacing.tight }} testID="home-health">
                  <View style={styles.healthTop}>
                    <IconTile icon="medkit-outline" />
                    <Text variant="headline" style={{ flex: 1 }}>
                      {t('client.home.health.title', whoOf(healthWho))}
                    </Text>
                    <IconButton
                      icon="close"
                      label={t('client.home.health.later')}
                      onPress={hideHealth}
                      testID="home-health-later"
                    />
                  </View>
                  <Text variant="callout" tone="secondary">
                    {t('client.home.health.text', { ...whoOf(healthWho), questions: HEALTH_QUESTIONS, minutes: HEALTH_MINUTES })}
                  </Text>
                  <Button
                    title={t('client.home.health.fill')}
                    variant="secondary"
                    size="medium"
                    onPress={() => router.push('/health')}
                    style={{ marginTop: Spacing.one }}
                  />
                </Card>
              </EnterUp>
            ) : null}

            {!upcoming || data.doneThisMonth > 0 || upcoming.length > 0 ? (
              <StatStrip
                items={[
                  { value: upcoming ? data.doneThisMonth : null, label: t('client.home.stats.done') },
                  { value: upcoming ? upcoming.length : null, label: t('client.home.stats.booked') },
                ]}
              />
            ) : null}

            <Section title={t('client.home.trainers.title', { count: data.trainers.length })}>
              <Group>
                {data.trainers.map((trainer, i) => (
                  <ListRow
                    key={trainer.client_id}
                    title={trainerTitle(trainer)}
                    titleLines={0}
                    subtitle={trainer.trainer_name && trainer.business_name ? trainer.business_name : undefined}
                    subtitleLines={2}
                    leading={<Avatar url={trainer.trainer_avatar} name={trainerTitle(trainer)} size={44} />}
                    status={
                      trainer.client_status === 'paused' ? (
                        <StatusPill tone="neutral" label={t('client.home.trainers.paused')} />
                      ) : null
                    }
                    trailing={
                      <IconButton
                        variant="tonal"
                        icon="chatbubble-outline"
                        label={t('client.home.trainers.message', personOf(trainer.trainer_name || trainer.business_name))}
                        onPress={() =>
                          router.push({
                            pathname: '/chat/[id]',
                            params: {
                              id: trainer.client_id,
                              name: trainerTitle(trainer),
                              avatar: trainer.trainer_avatar ?? '',
                            },
                          })
                        }
                      />
                    }
                    chevron={false}
                    onPress={() => router.push({ pathname: '/trainers/[id]', params: { id: trainer.trainer_id } })}
                    last={i === data.trainers!.length - 1}
                  />
                ))}
              </Group>
            </Section>
          </>
        ) : null}

        {data && !hasTrainers && data.everyone.length ? (
          <Section
            title={t('client.home.everyone.title')}
            action={{ label: t('client.home.seeAll'), onPress: () => router.push('/trainers') }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.carousel}>
              {data.everyone.slice(0, 12).map((trainer) => (
                <TrainerCircle key={trainer.id} trainer={trainer} width={88} />
              ))}
            </ScrollView>
          </Section>
        ) : null}
      </ScrollView>
      <LinkInviteSheet
        open={codeOpen}
        pasted={pastedCode}
        onClose={() => {
          setCodeOpen(false);
          setPastedCode(null);
        }}
        onJoined={answered}
      />
      <SessionSheet session={openedSession} onClose={() => setOpenSession(null)} onChanged={() => loadNow()} />
      <WaitingSheet request={openedRequest} onClose={() => setOpenRequest(null)} onChanged={() => loadNow(false)} />
    </SafeAreaView>
  );
}

// For someone a trainer reached on WhatsApp. Secondary, like Check again under it: Home's one
// orange button is elsewhere. The words match the WhatsApp message, which says to tap them.
function EnterCode({ onPress }: { onPress: () => void }) {
  return (
    <Button
      title={t('client.home.inviteCode')}
      icon="key-outline"
      variant="secondary"
      onPress={onPress}
      testID="home-enter-code"
    />
  );
}

// The next session as the one high-contrast object on the page: on the light theme an Iron Black
// card with white type (on dark themes the raised surface), when first and big, then with whom and
// where. Join, the screen's one orange button, sits under it as its own button while the call is on.
function NextSession({ session, now }: { session: Session; now: Date }) {
  // The big time steps down a size at large text, so "07:00–08:00" stays whole on one line.
  const large = useWindowDimensions().fontScale > 1.15;
  const start = new Date(session.starts_at);
  const end = endOf(session);
  // One phrase: "in 25 min" when it is close, otherwise the day.
  const soon = start.getTime() - now.getTime() < 2 * 3_600_000;
  const day = formatDay(start, now);
  const name = trainerName(session);
  const place = session.online ? t('client.home.next.videoCall') : session.location;
  const spoken = t('client.home.next.spoken', {
    soon: soon ? 'yes' : 'no',
    when: start.getTime() < now.getTime() ? now : start,
    day,
    range: timeRange(start, end),
    ...personOf(session.trainer_name || session.business_name),
    where: session.online ? 'online' : session.location ? 'place' : 'none',
    place: session.location ?? '',
  });
  const iron = Colors.scheme === 'light';
  const ink = iron ? BRAND.white : Colors.text;
  const quiet = iron ? 'rgba(255,255,255,0.64)' : Colors.textSecondary;
  return (
    <Card
      hero
      style={{ backgroundColor: iron ? BRAND.iron : Colors.surfaceHigh }}
      pressedFill={iron ? 'rgba(255,255,255,0.08)' : undefined}
      onPress={() => router.navigate({ pathname: '/plan', params: { view: 'sessions' } })}
      accessibilityLabel={spoken}
      accessibilityHint={t('client.home.next.hint')}
      footer={canJoin(session, now.getTime()) ? <JoinCall session={session} /> : null}>
      <View style={styles.heroTop}>
        <Text variant="label" style={{ flex: 1, color: quiet }}>
          {t('client.home.next.label')}
        </Text>
        <DirIcon name="chevron-forward" size={16} color={quiet} />
      </View>
      <Text variant="headline" style={{ color: ink, marginTop: Spacing.tight }}>
        {soon ? relative(start, now) : day}
      </Text>
      <Text
        variant="display"
        // Chakra Petch's figures reach past a 46 line, so the line is taller than the type scale's.
        style={[Tabular, { color: ink, marginTop: Spacing.one, lineHeight: 52 }, large && styles.heroTimeLarge]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}>
        {timeRange(start, end)}
      </Text>
      <View style={[styles.heroMeta, { marginTop: Spacing.three }]}>
        <Avatar url={session.trainer_avatar} name={name} size={32} />
        <Text variant="callout" numberOfLines={1} style={{ flex: 1, color: quiet }}>
          {name}
        </Text>
      </View>
      {place ? (
        <View style={[styles.heroMeta, { marginTop: Spacing.two }]}>
          <Ionicons
            name={session.online ? 'videocam-outline' : 'location-outline'}
            size={16}
            color={quiet}
            style={{ width: 32, textAlign: 'center' }}
          />
          <Text variant="callout" numberOfLines={2} style={{ flex: 1, color: quiet }}>
            {place}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

// The client's email with a Copy button, so they can send it to their trainer. The email stays whole on one line,
// beside Copy when it fits there (a little smaller if need be); when it doesn't, Copy goes under it, and an email
// too long for a line of its own breaks only before the @. On a small phone with large text neither is cut short.
// An email reads left to right in every language, so its two parts sit in an LtrOnly (in a right-to-left language
// the row would otherwise put the part from the @ first), kept against the icon on the start side when they wrap.
function EmailRow({ email }: { email: string }) {
  const rtl = useRTL();
  const [copied, setCopied] = useState(false);
  const { fontScale } = useWindowDimensions();
  // The width the email has on a line of its own (the box less its padding, the icon and the gap after it), and the
  // width Copy takes beside it (the widest it has been, "Copied" included, so the row doesn't jump back).
  const [room, setRoom] = useState(0);
  const [copyWidth, setCopyWidth] = useState(0);
  const size = emailSize(email, room, copyWidth, fontScale);
  const font = { fontSize: size, lineHeight: Math.round(size * 1.375) };
  const at = email.lastIndexOf('@');
  const parts = at > 0 ? [email.slice(0, at), email.slice(at)] : [email];
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <View
      style={styles.email}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width - Spacing.three - Spacing.one - 18 - Spacing.tight)}>
      <View style={styles.emailText}>
        <Ionicons name="mail-outline" size={18} color={Colors.textSecondary} />
        <LtrOnly
          style={[styles.emailWords, rtl && styles.emailWordsEnd]}
          accessible
          accessibilityLabel={email}
          testID="home-email">
          {parts.map((part) => (
            <Text key={part} variant="rowTitle" style={[{ flexShrink: 1 }, font]} selectable>
              {part}
            </Text>
          ))}
        </LtrOnly>
      </View>
      <View
        style={[styles.emailCopy, { minWidth: copyWidth }]}
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          setCopyWidth((now) => Math.max(now, width));
        }}>
        <Button
          title={copied ? t('client.home.email.copied') : t('client.home.email.copy')}
          icon={copied ? 'checkmark' : 'copy-outline'}
          variant="ghost"
          size="small"
          accessibilityLabel={copied ? t('client.home.email.copiedSpoken') : t('client.home.email.copySpoken')}
          onPress={() => {
            Clipboard.setStringAsync(email)
              .then(() => setCopied(true))
              .catch(() => {});
          }}
          testID="home-email-copy"
        />
      </View>
    </View>
  );
}

// The email's size in its row: beside Copy when it fits there at seven eighths of the size or more (fitFont's
// estimate of the width), else on a line of its own at the size that fits that (down to three quarters), and at the
// full size when it breaks before the @ anyway. Larger text counts, as in fitFont, and so does the script's width
// (the address is Latin, but the row's font and its width per letter are the language's, DESIGN 6.4).
function emailSize(email: string, room: number, copyWidth: number, fontScale: number) {
  const base = Type.rowTitle.fontSize ?? 16;
  if (room <= 0) return base;
  const letters = textTools().count(email) * charWidth('rowTitle');
  const fits = (width: number, scale: number) => letters * Math.max(1, fontScale) * base * scale <= width;
  const beside = room - Spacing.tight - copyWidth;
  if (copyWidth > 0 && fits(beside, 0.875)) return fitFont(email, beside, base, fontScale, 'rowTitle');
  return fits(room, 0.75) ? fitFont(email, room, base, fontScale, 'rowTitle') : base;
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.tight,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  connect: {
    gap: Spacing.tight,
  },
  email: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.tight,
    rowGap: Spacing.one,
    minHeight: 52,
    paddingStart: Spacing.three,
    paddingEnd: Spacing.one,
    paddingVertical: Spacing.one,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
  },
  // The icon and the email: as wide as the email, less when the box is narrower.
  emailText: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  // The part before the @ and the part from it: the one place a long email may break.
  emailWords: {
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  // Right to left the icon is on the right, so the email's lines line up there.
  emailWordsEnd: {
    justifyContent: 'flex-end',
  },
  // At the end of its line (the right in English), the email's or its own.
  emailCopy: {
    marginStart: 'auto',
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  healthTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  heroTimeLarge: {
    fontSize: 32,
    lineHeight: 40,
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  // The carousel runs to the screen's edges while its first trainer lines up with the page.
  bleed: {
    marginHorizontal: -Spacing.gutter,
  },
  // Half of the fourth trainer shows at 390, so the row reads as one to scroll.
  carousel: {
    gap: Spacing.gutter,
    paddingHorizontal: Spacing.gutter,
  },
}));
