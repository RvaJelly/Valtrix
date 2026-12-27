import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnnouncementBanner } from '@/components/announcement-banner';
import { DirIcon } from '@/components/dir';
import { InviteSheet, type InviteClient } from '@/components/invite-sheet';
import { canJoin, JoinCall } from '@/components/join-call';
import { MarkPaidSheet } from '@/components/mark-paid-sheet';
import { NeedsYouRow } from '@/components/needs-you-row';
import { LanguageOffer } from '@/components/language-offer';
import { NoticeLine } from '@/components/notices-list';
import { OwnerCentreRow } from '@/components/owner-entry';
import { PersonSheet } from '@/components/person-sheet';
import { ReminderOffer } from '@/components/reminder-offer';
import { PersonRequestRow, TimeRequestRow } from '@/components/request-rows';
import { RequestSheet, type RequestOpening } from '@/components/request-sheet';
import { SellPackSheet } from '@/components/sell-pack-sheet';
import { SessionRow } from '@/components/session-row';
import { StoriesRow } from '@/components/stories-row';
import { useToast } from '@/components/toast';
import { ToMarkSheet } from '@/components/to-mark-sheet';
import { doctorUpdates, newsFirst, newsTarget, UpdateRow } from '@/components/update-row';
import {
  Button,
  Card,
  EmptyState,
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
  Text,
  textTools,
  useDelayed,
  type IconName,
} from '@/components/ui';
import { GhostNote } from '@/components/visibility';
import { charWidth, Colors, fontOf, Layout, Radius, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { coachAccess, STORE_BUILD } from '@/lib/access';
import { useAccountStatus } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import { useChat, useChatEvents } from '@/lib/chat-live';
import { earnedFrom, loadMoneyTotals, loadTotals, totalsIn, type MoneyTotals, type Totals } from '@/lib/earnings';
import { longDate, relative, timeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney, spokenMoney } from '@/lib/money';
import { NEEDS_EMPTY, needsYou, type Need } from '@/lib/needs-you';
import { loadNews, markAllSeen, markSeen, pruneOldNews, type News, type NewsKind } from '@/lib/news';
import { loadOverview, type ClientOverview } from '@/lib/overview';
import { loadSeen, loadStories, type StoryGroup } from '@/lib/posts';
import { topUpRepeats } from '@/lib/repeats';
import { loadRequests, setHomeShows, type PersonRequest, type TimeRequest } from '@/lib/requests';
import { useTabFresh } from '@/lib/screen-fresh';
import {
  addDays,
  dayKey,
  endOf,
  SESSION_COLUMNS,
  namesOf,
  ownName,
  sessionName,
  sessionWho,
  startOfDay,
  startOfWeek,
  toMark,
  type Session,
} from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { updateAt, whoOf } from '@/lib/update-words';
import { libraryOnly } from '@/lib/workouts';

const NONE_SEEN = new Set<string>();

// The updates Home shows; asking for a time and asking to train wait in Requests instead.
const UPDATE_KINDS: NewsKind[] = ['booked', 'cancelled', 'health'];
// News that also shows a toast while Home is open.
const TOAST_KINDS: string[] = ['booked', 'requested', 'cancelled', 'training_request'];
// News that changes only the requests: a time asked for, someone asking to train, a request settled elsewhere.
const REQUEST_KINDS: string[] = ['requested', 'training_request', 'withdrawn'];
// Kinds of live message whose news Home shows, so it loads again when one was missed.
const HOME_KINDS = ['news', 'progress', 'link'];
const NEWS_COLUMNS = 'id, kind, client_id, payload, created_at, seen_at';

// The time of day the greeting at the top of Home is for: morning before noon, afternoon before 18:00, evening after.
function timeOfDay(): 'morning' | 'afternoon' | 'evening' {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

type Stats = {
  activeClients: number;
  // Library workouts ("Your workouts").
  workouts: number;
  // Booked (not cancelled) sessions from Monday to Sunday.
  thisWeek: number;
  today: Session[];
  // Booked sessions from the last 30 days that have started (the ones that ended are to mark).
  started: Session[];
  // Every client from clients_overview, or null on an older database.
  overview: ClientOverview[] | null;
  // This week's sessions by status, or null on an older database.
  totals: Totals[] | null;
  // This week's money (round 3), or null on an older database.
  money: MoneyTotals[] | null;
};

type Requests = { times: TimeRequest[]; people: PersonRequest[] };

// What news makes Home load again.
type Wanted = 'requests' | 'overview' | 'all';

// One word each, so the five labels never run into each other; screen readers hear the full name of the page.
const SHORTCUTS: { icon: IconName; label: Key; name: Key; href: Href }[] = [
  {
    icon: 'person-add-outline',
    label: 'coach.home.shortcut.client',
    name: 'coach.home.shortcut.clientSpoken',
    href: '/clients/new',
  },
  {
    icon: 'calendar-clear-outline',
    label: 'coach.home.shortcut.session',
    name: 'coach.home.shortcut.sessionSpoken',
    href: '/sessions/new',
  },
  {
    icon: 'barbell-outline',
    label: 'coach.home.shortcut.workout',
    name: 'coach.home.shortcut.workoutSpoken',
    href: '/workouts/new',
  },
  {
    icon: 'list-outline',
    label: 'coach.home.shortcut.library',
    name: 'coach.home.shortcut.librarySpoken',
    href: '/exercises',
  },
  { icon: 'play-circle-outline', label: 'coach.home.shortcut.reels', name: 'coach.frame.tab.reels', href: '/reels' },
];
// The room between two labels.
const SHORTCUT_GAP = Spacing.one;
// How the shortcuts stand in a row `width` wide: five in one row while every label fits whole beside its neighbours, a
// little smaller if it must (three quarters of its size at least); three and two in a language or at a text size where
// one doesn't. Every label is drawn at one size, so the row reads as one (design-worldwide 6.4): the one that fits the
// longest label, or, in rows of three, the longest word (a label of two words takes a second line).
function shortcutLook(width: number, fontScale: number): { perRow: 5 | 3; size: number } {
  const base = Type.footnote.fontSize ?? 13;
  if (width <= 0) return { perRow: 5, size: base };
  const labels = SHORTCUTS.map((s) => t(s.label));
  // fitFont stops at three quarters of the size: a label that needs less doesn't fit.
  const least = Math.round(base * 0.75) * Math.max(1, fontScale) * charWidth();
  const whole = (room: number) => labels.every((l) => textTools().count(l) * least <= room);
  const fit = (words: string[], room: number) => Math.min(...words.map((w) => fitFont(w, room, base, fontScale)));
  const five = width / 5 - SHORTCUT_GAP;
  if (whole(five)) return { perRow: 5, size: fit(labels, five) };
  return { perRow: 3, size: fit(labels.flatMap((l) => l.split(/\s+/)), width / 3 - SHORTCUT_GAP) };
}

export default function Home() {
  const { profile } = useAuth();
  const { owner } = useAccountStatus();
  const { chats } = useChat();
  const toast = useToast();
  const { fontScale } = useWindowDimensions();
  const [shortcutsWidth, setShortcutsWidth] = useState(0);
  const shortcuts = shortcutLook(shortcutsWidth, fontScale);
  const [stats, setStats] = useState<Stats | null>(null);
  // Requests waiting for an answer; null until loaded (the section hides). A failed reload keeps what was shown.
  const [requests, setRequests] = useState<Requests | null>(null);
  // Unseen updates (booked, cancelled, health form); null until loaded.
  const [updates, setUpdates] = useState<News[] | null>(null);
  const [openTime, setOpenTime] = useState<{ request: TimeRequest; opening?: RequestOpening } | null>(null);
  const [openPerson, setOpenPerson] = useState<PersonRequest | null>(null);
  // A request settled elsewhere while its sheet was open.
  const [goneId, setGoneId] = useState<string | null>(null);
  const [paying, setPaying] = useState<Need | null>(null);
  const [selling, setSelling] = useState<Need | null>(null);
  // Toasts for news only while Home is the screen showing.
  const focused = useRef(false);
  // Counts news (and repeats topped up) so Home loads again a second after the last of a burst; what it loads
  // waits in `wanted`.
  const [news, setNews] = useState(0);
  const wanted = useRef(new Set<Wanted>());
  // The day's numbers could not be loaded; what was on screen stays.
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // This week's money alone could not be loaded: the rest of Home shows, and the money keeps what was shown (a
  // dash the first time).
  const [moneyFailed, setMoneyFailed] = useState(false);
  const [retryingMoney, setRetryingMoney] = useState(false);
  // Each part's loads are numbered: only the newest answer for a part may show (a full load counts for all).
  const loads = useRef({ day: 0, overview: 0, requests: 0, stories: 0 });
  // The day the last full load was for, and whether the database has the clients' overview.
  const loadedDay = useRef<string | null>(null);
  const hasOverview = useRef(false);
  // Tells the other tabs that something changed here (set once the freshness rule below exists).
  const othersChanged = useRef<() => void>(() => {});
  // The next load is for news (live or missed) or the trainer's own change, which don't change the stories: they
  // load again only if they couldn't load last time.
  const keepStories = useRef(false);
  const storiesFailed = useRef(false);
  const [stories, setStories] = useState<{ groups: StoryGroup[]; seen: Set<string> } | null>(null);
  // The time the screen was last drawn for, moved on every minute so a session that has
  // ended leaves "Up next".
  const [now, setNow] = useState(() => new Date());
  const showSkeleton = useDelayed(300);
  const [markOpen, setMarkOpen] = useState(false);
  const [inviting, setInviting] = useState<InviteClient | null>(null);
  const firstName = profile?.full_name?.split(' ')[0];
  const access = coachAccess(profile);

  const want = useCallback((part: Wanted) => {
    wanted.current.add(part);
    setNews((n) => n + 1);
  }, []);

  // Everything on Home. RLS limits every query to the signed-in trainer's own rows. Every answer is checked: a
  // failed load says so and keeps what was shown, and never passes for a new trainer with no clients. Answers
  // whether all of it loaded (if not, the next chance loads again).
  const loadAll = useCallback(async () => {
    const at = new Date();
    loadedDay.current = dayKey(at);
    const parts = loads.current;
    const storiesToo = !keepStories.current || storiesFailed.current;
    keepStories.current = false;
    const n = {
      day: ++parts.day,
      overview: ++parts.overview,
      requests: ++parts.requests,
      stories: storiesToo ? ++parts.stories : parts.stories,
    };
    const today = startOfDay(at);
    const week = startOfWeek(today);
    // Repeats are topped up to 12 weeks ahead now and then; new sessions load Home again, and the other tabs the
    // next time they show.
    topUpRepeats().then((made) => {
      if (made > 0) {
        othersChanged.current();
        want('all');
      }
    });
    // Stories from clients and trainers. If they can't load, "Your story" still shows.
    let storiesOk = true;
    const storiesShown = storiesToo
      ? Promise.all([
          loadStories().catch(() => {
            storiesOk = false;
            return [] as StoryGroup[];
          }),
          loadSeen(),
        ]).then(([groups, seen]) => {
          if (n.stories !== parts.stories) return true;
          storiesFailed.current = !storiesOk;
          setStories({ groups, seen });
          return storiesOk;
        })
      : true;
    let partsOk = true;
    const answers = await Promise.all([
      loadOverview(dayKey(at)),
      // Round 3's money_totals, else round 2's session totals on an older database. A failure leaves the money
      // unknown, never the older rule's figure (it leaves out charged no-shows, so it would be too low), and fails
      // only the money: the rest of Home shows.
      loadMoneyTotals(week, addDays(week, 7))
        .then(async (money) => ({
          money,
          totals: money ? null : await loadTotals(week, addDays(week, 7)),
        }))
        .catch(() => {
          partsOk = false;
          return null;
        }),
      libraryOnly(supabase.from('workouts').select('id', { count: 'exact', head: true })),
      supabase
        .from('sessions')
        .select(SESSION_COLUMNS)
        .neq('status', 'cancelled')
        .gte('starts_at', today.toISOString())
        .lt('starts_at', addDays(today, 1).toISOString())
        .order('starts_at'),
      supabase
        .from('sessions')
        .select('id', { count: 'exact', head: true })
        .neq('status', 'cancelled')
        .gte('starts_at', week.toISOString())
        .lt('starts_at', addDays(week, 7).toISOString()),
      supabase
        .from('sessions')
        .select(SESSION_COLUMNS)
        .eq('status', 'scheduled')
        .gte('starts_at', addDays(at, -30).toISOString())
        .lt('starts_at', at.toISOString())
        .order('starts_at')
        .limit(50),
      // Each of these keeps its own section as it was when it fails.
      loadRequests().catch(() => {
        partsOk = false;
        return null;
      }),
      loadNews({ kinds: UPDATE_KINDS, unseen: true, limit: 100 }).catch(() => {
        partsOk = false;
        return undefined;
      }),
    ]).catch(() => null);
    // A newer load is on its way: its answer shows.
    if (n.day !== parts.day) return false;
    if (!answers) {
      setFailed(true);
      return false;
    }
    const [overview, sums, workouts, todays, thisWeek, started, waiting, unseen] = answers;
    if (n.requests === parts.requests && waiting) setRequests(waiting);
    if (unseen) setUpdates(unseen);
    if (workouts.error || todays.error || thisWeek.error || started.error) {
      setFailed(true);
      return false;
    }
    // An older database: the active clients are counted the old way.
    let activeClients = overview?.filter((c) => c.status === 'active').length ?? 0;
    if (!overview) {
      const active = await supabase.from('clients').select('id', { count: 'exact', head: true }).eq('status', 'active');
      if (n.day !== parts.day) return false;
      if (active.error) {
        setFailed(true);
        return false;
      }
      activeClients = active.count ?? 0;
    }
    setFailed(false);
    setMoneyFailed(!sums);
    hasOverview.current = !!overview;
    // The clients' overview alone may have loaded again since this load started: the newer one stays.
    const ownOverview = n.overview === parts.overview;
    setStats((old) => ({
      activeClients: ownOverview || !old ? activeClients : old.activeClients,
      workouts: workouts.count ?? 0,
      thisWeek: thisWeek.count ?? 0,
      today: (todays.data as unknown as Session[]) ?? [],
      started: (started.data as unknown as Session[]) ?? [],
      overview: ownOverview || !old ? overview : old.overview,
      totals: sums ? sums.totals : (old?.totals ?? null),
      money: sums ? sums.money : (old?.money ?? null),
    }));
    return partsOk && (await storiesShown);
  }, [want]);

  // News missed while the live connection was down doesn't change the stories either. When it comes back, the
  // freshness rule below starts the load at once, in the same turn, and this listener hears it first (it is declared
  // first): that load leaves the stories. When no load starts, the flag goes straight after.
  useChatEvents((event) => {
    if (event.type !== 'reconnected') return;
    keepStories.current = true;
    setTimeout(() => {
      keepStories.current = false;
    }, 0);
  });

  // Home loads when it shows, when the app comes back and when the live connection comes back, but only what is
  // older than 30 seconds or was missed meanwhile (lib/screen-fresh.ts); something the trainer changed elsewhere,
  // or news while another screen showed, loads it the next time it shows.
  const {
    reload,
    update,
    stale,
    changed: changedAll,
    changedElsewhere,
  } = useTabFresh(loadAll, {
    maxAge: 30,
    kinds: HOME_KINDS,
  });
  useEffect(() => {
    othersChanged.current = changedElsewhere;
  }, [changedElsewhere]);
  // News and the trainer's own changes load the day again, not the stories.
  const reloadDay = useCallback(() => {
    keepStories.current = true;
    return reload();
  }, [reload]);
  const changed = useCallback(() => {
    keepStories.current = true;
    return changedAll();
  }, [changedAll]);

  // News of one kind loads only the part it changes.
  const loadRequestsAlone = useCallback(() => {
    const n = ++loads.current.requests;
    loadRequests().then(
      (waiting) => {
        if (n === loads.current.requests) setRequests(waiting);
      },
      // What was shown stays, and the next chance loads all of Home again.
      () => {
        if (n === loads.current.requests) stale();
      },
    );
  }, [stale]);
  const loadOverviewAlone = useCallback(() => {
    const n = ++loads.current.overview;
    loadOverview(dayKey(new Date())).then(
      (overview) => {
        if (n !== loads.current.overview || !overview) return;
        const activeClients = overview.filter((c) => c.status === 'active').length;
        setStats((s) => (s ? { ...s, overview, activeClients } : s));
      },
      // It couldn't load: all of Home loads, and says so if that fails too.
      () => {
        if (n === loads.current.overview) reloadDay();
      },
    );
  }, [reloadDay]);

  // News from clients reloads Home a second after the last of a burst: a time asked for or someone asking to
  // train only the requests, a client logging something only the clients' overview (Needs you), anything else
  // all of it. While another screen shows, all of it loads the next time Home shows.
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => {
      const parts = wanted.current;
      wanted.current = new Set();
      if (!focused.current) return stale();
      if (parts.has('all') || (parts.has('overview') && !hasOverview.current)) reloadDay();
      else {
        if (parts.has('requests')) loadRequestsAlone();
        if (parts.has('overview')) loadOverviewAlone();
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [news, reloadDay, stale, loadRequestsAlone, loadOverviewAlone]);
  // A toast for news from a client while Home is open: "Cara booked Mon 12 Oct at 07:00".
  async function toastNews(id: string) {
    const { data } = await supabase.from('news').select(NEWS_COLUMNS).eq('id', id).maybeSingle();
    if (!data) return;
    const n = { ...(data as News), payload: (data as News).payload ?? {} };
    const first = newsFirst(n, new Map((stats?.overview ?? []).map((c) => [c.client_id, c.first_name])));
    const who = { who: whoOf(first), first: first ?? '' };
    const at = updateAt(n.payload);
    const timed = { ...who, time: at ? ('known' as const) : ('unknown' as const), at: at ?? '' };
    if (n.kind === 'booked') toast(t('coach.home.toast.booked', timed));
    else if (n.kind === 'requested') toast(t('coach.home.toast.requested', timed));
    else if (n.kind === 'cancelled') toast(t('coach.home.toast.cancelled', timed));
    else if (n.kind === 'training_request') toast(t('coach.home.toast.training', who));
  }

  useChatEvents((event) => {
    if (event.type === 'progress') want('overview');
    else if (event.type === 'link') want('all');
    else if (event.type === 'news') {
      want(REQUEST_KINDS.includes(event.kind) ? 'requests' : 'all');
      if (event.kind === 'withdrawn' && event.request_id) setGoneId(event.request_id);
      if (focused.current && event.id && TOAST_KINDS.includes(event.kind)) toastNews(event.id);
    }
  });

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      // While Home shows, its own loads keep the Home tab's badge right.
      setHomeShows(true);
      pruneOldNews();
      // The clock moves on every minute and when the app comes back; on a new day, today's sessions load.
      const tick = () => {
        const at = new Date();
        setNow(at);
        if (loadedDay.current !== null && dayKey(at) !== loadedDay.current) update();
      };
      tick();
      const timer = setInterval(tick, 60_000);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') tick();
      });
      return () => {
        focused.current = false;
        setHomeShows(false);
        sub.remove();
        clearInterval(timer);
      };
    }, [update]),
  );

  function invite(need: Need) {
    const c = need.client;
    setInviting({
      id: c.client_id,
      first_name: c.first_name,
      email: c.email,
      phone: c.phone,
      app_status: c.app_status,
    });
  }

  async function retry() {
    setRetrying(true);
    await reload();
    setRetrying(false);
  }

  async function retryMoney() {
    setRetryingMoney(true);
    await reloadDay();
    setRetryingMoney(false);
  }

  // The first booked session today that hasn't ended leads; the rest of the day sits under it.
  const next = stats?.today.find((s) => s.status === 'scheduled' && endOf(s) > now);
  const rest = stats?.today.filter((s) => s !== next) ?? [];
  const profileMissing = !!profile && (!profile.avatar_url || !profile.specialties?.length);
  const newTrainer = !!stats && stats.activeClients === 0;
  const marking = (stats?.started ?? []).filter((s) => toMark(s, now.getTime()));
  const currency = profile?.currency ?? 'ZAR';
  const needs = stats?.overview
    ? needsYou(stats.overview, dayKey(now), now.getTime(), 5, (cents) => formatMoney(cents, currency))
    : null;
  const money = stats?.money ? totalsIn(stats.money, currency) : null;
  const earned = money
    ? { cents: money.earned_cents, priced: money.earned_cents > 0 || money.ahead_cents > 0 }
    : stats?.totals
      ? earnedFrom(stats.totals, currency)
      : null;
  const names = new Map((stats?.overview ?? []).map((c) => [c.client_id, c.first_name]));

  // Requests: times asked for first (soonest first, only those still ahead), then people asking to
  // train (oldest first); four at most here.
  const waitingTimes = (requests?.times ?? [])
    .filter((t) => t.status === 'pending' && Date.parse(t.starts_at) > now.getTime())
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const waitingPeople = (requests?.people ?? [])
    .filter((p) => p.status === 'pending')
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const shownTimes = waitingTimes.slice(0, 4);
  const shownPeople = waitingPeople.slice(0, 4 - shownTimes.length);
  const moreRequests = waitingTimes.length + waitingPeople.length > 4;
  const shownUpdates = (updates ?? []).slice(0, 3);
  const moreUpdates = (updates?.length ?? 0) - shownUpdates.length;
  const doctor = doctorUpdates(updates ?? [], new Map((stats?.overview ?? []).map((c) => [c.client_id, c.health])));

  function approved(id: string) {
    setRequests((r) => (r ? { ...r, times: r.times.filter((t) => t.id !== id) } : r));
    changed();
  }

  function openUpdate(n: News) {
    setUpdates((list) => (list ? list.filter((u) => u.id !== n.id) : list));
    markSeen([n.id]).catch(() => {});
    const target = newsTarget(n);
    if (target) router.push(target);
  }

  async function clearUpdates() {
    const before = updates;
    setUpdates([]);
    haptic.select();
    try {
      await markAllSeen(UPDATE_KINDS);
    } catch {
      setUpdates(before);
      toast(t('coach.home.updates.clearFailed'));
    }
  }

  // What else is on at a requested time, when it's today.
  const clashWith = (r: TimeRequest | undefined) => {
    if (!r?.clashes || !stats) return null;
    const start = Date.parse(r.starts_at);
    const end = start + r.duration_minutes * 60_000;
    const other = stats.today.find(
      (s) => s.status !== 'cancelled' && Date.parse(s.starts_at) < end && endOf(s).getTime() > start,
    );
    return other ?? null;
  };
  // Earned shows once the trainer has a usual price or a session this week has one.
  const showEarned = !!earned && (profile?.session_price_cents != null || earned.priced);
  // The money has never loaded: Earned shows a dash, never a figure or the workouts in its place.
  const moneyUnknown = moneyFailed && !earned;

  const account: {
    key: string;
    title: string;
    subtitle: string;
    icon: IconName;
    color?: string;
    href: Href;
    testID?: string;
  }[] = [];
  if (profile && profile.session_price_cents == null && !newTrainer) {
    account.push({
      key: 'price',
      title: t('coach.home.account.price.title'),
      subtitle: t('coach.home.account.price.subtitle'),
      icon: 'cash-outline',
      href: '/settings/prices',
      testID: 'account-set-price',
    });
  }
  if (profileMissing && !newTrainer) {
    account.push({
      key: 'profile',
      title: t('coach.home.account.profile.title'),
      subtitle: t('coach.home.account.profile.subtitle'),
      icon: 'person-circle-outline',
      href: '/settings/profile',
    });
  }
  if (access.kind === 'trial') {
    account.push({
      key: 'trial',
      // A store build names no trial (lib/access.ts).
      title: t('coach.home.account.trial.title', {
        build: STORE_BUILD ? 'store' : 'direct',
        days: Math.max(0, access.daysLeft),
      }),
      subtitle: t('coach.home.account.trial.subtitle', { date: access.endsAt }),
      icon: 'time-outline',
      color: access.daysLeft <= 3 ? Colors.warning : undefined,
      href: '/settings',
    });
  }

  // The To mark row is the last of its group only when no session follows it.
  const markRow = (last: boolean) =>
    marking.length ? (
      <ListRow
        title={t('coach.home.today.toMark', { count: marking.length })}
        titleLines={0}
        subtitle={namesOf(marking)}
        subtitleLines={0}
        leading={<IconTile icon="checkmark-done-outline" />}
        onPress={() => setMarkOpen(true)}
        testID="home-to-mark"
        last={last}
      />
    ) : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ gap: Spacing.gutter }}>
          <PageHeader
            brand
            eyebrow={longDate(now)}
            title={t('coach.home.greeting', {
              time: timeOfDay(),
              who: whoOf(firstName),
              name: firstName ?? '',
            })}
            actions={
              <IconButton
                icon="settings-outline"
                label={t('coach.home.settings')}
                onPress={() => router.push('/settings')}
              />
            }
          />
          {/* Shown straight away so Home doesn't jump when the stories arrive. */}
          <AnnouncementBanner app="coach" />
          <NoticeLine />
          <LanguageOffer />
          <StoriesRow
            groups={stories?.groups ?? []}
            seen={stories?.seen ?? NONE_SEEN}
            me={{ name: profile?.full_name ?? profile?.business_name ?? null, avatar: profile?.avatar_url ?? null }}
          />
          <GhostNote />
        </View>

        {shownTimes.length || shownPeople.length ? (
          <EnterUp>
            <View testID="home-requests">
              <Section
                title={t('coach.home.requests.title')}
                action={
                  moreRequests
                    ? {
                        label: t('coach.home.requests.seeAll'),
                        onPress: () => router.push('/requests'),
                        accessibilityLabel: t('coach.home.requests.seeAllSpoken', {
                          count: waitingTimes.length + waitingPeople.length,
                        }),
                      }
                    : undefined
                }>
                <Group>
                  {shownTimes.map((r, i) => (
                    <TimeRequestRow
                      key={r.id}
                      request={r}
                      last={!shownPeople.length && i === shownTimes.length - 1}
                      onOpen={(request, opening) => setOpenTime({ request, opening })}
                      onApproved={approved}
                    />
                  ))}
                  {shownPeople.map((p, i) => (
                    <PersonRequestRow
                      key={p.id}
                      request={p}
                      now={now.getTime()}
                      last={i === shownPeople.length - 1}
                      onOpen={setOpenPerson}
                    />
                  ))}
                </Group>
              </Section>
            </View>
          </EnterUp>
        ) : null}

        <Section
          title={t('coach.home.today.title')}
          action={{ label: t('coach.home.today.calendar'), onPress: () => router.navigate('/calendar') }}>
          {failed ? (
            <Notice tone="danger" action={{ label: t('coach.home.tryAgain'), onPress: retry, loading: retrying }}>
              {stats ? t('coach.home.today.refreshFailed') : t('coach.home.today.loadFailed')}
            </Notice>
          ) : null}
          {!stats ? (
            showSkeleton && !failed ? (
              <View style={{ gap: Spacing.tight }}>
                <Skeleton height={168} radius={Radius.large} />
                <SkeletonRows count={2} />
              </View>
            ) : null
          ) : stats.today.length === 0 ? (
            <View style={{ gap: Spacing.tight }}>
              <EmptyState
                compact
                icon="calendar-clear-outline"
                title={t('coach.home.today.empty.title')}
                message={t('coach.home.today.empty.message')}
                action={
                  <Button
                    title={t('coach.home.today.empty.book')}
                    variant="ghost"
                    size="small"
                    onPress={() => router.push({ pathname: '/sessions/new', params: { date: dayKey(new Date()) } })}
                  />
                }
              />
              {marking.length ? <Group>{markRow(true)}</Group> : null}
            </View>
          ) : (
            <View style={{ gap: Spacing.tight }}>
              {next ? (
                <EnterUp>
                  <UpNext
                    session={next}
                    now={now}
                    avatar={chats.find((c) => c.chat_id === next.client_id)?.other_avatar}
                  />
                </EnterUp>
              ) : null}
              {rest.length || marking.length ? (
                <EnterUp index={1}>
                  <Group>
                    {markRow(!rest.length)}
                    {rest.map((s, i) => (
                      <SessionRow
                        key={s.id}
                        session={s}
                        variant="grouped"
                        now={now.getTime()}
                        last={i === rest.length - 1}
                      />
                    ))}
                  </Group>
                </EnterUp>
              ) : null}
            </View>
          )}
        </Section>

        <ReminderOffer />

        {shownUpdates.length ? (
          <EnterUp>
            <View testID="home-updates">
              <Section
                title={t('coach.home.updates.title')}
                action={{
                  label: t('coach.home.updates.clear'),
                  onPress: clearUpdates,
                  accessibilityLabel: t('coach.home.updates.clearSpoken'),
                  testID: 'home-updates-clear',
                  chevron: false,
                }}>
                <Group>
                  {shownUpdates.map((n, i) => (
                    <UpdateRow
                      key={n.id}
                      news={n}
                      first={newsFirst(n, names)}
                      doctor={doctor.has(n.id)}
                      onPress={newsTarget(n) ? () => openUpdate(n) : undefined}
                      last={moreUpdates <= 0 && i === shownUpdates.length - 1}
                      testID={`home-update-${n.id}`}
                    />
                  ))}
                  {moreUpdates > 0 ? (
                    <ListRow
                      title={t('coach.home.updates.more', { count: moreUpdates })}
                      titleLines={0}
                      leading={<IconTile icon="notifications-outline" />}
                      onPress={() => router.push('/news')}
                      testID="home-more-updates"
                      compact
                      last
                    />
                  ) : null}
                </Group>
              </Section>
            </View>
          </EnterUp>
        ) : null}

        {!stats && showSkeleton && !failed ? (
          <View style={{ gap: Spacing.tight }} accessible accessibilityLabel={t('coach.home.loading')} testID="loading">
            <Skeleton width={96} height={12} radius={6} />
            <SkeletonRows count={3} avatar />
          </View>
        ) : null}
        {needs && stats && !newTrainer ? (
          <View testID="home-needs-you">
            <Section
              title={t('coach.home.needs.title')}
              action={
                needs.more
                  ? {
                      label: t('coach.home.needs.seeAll'),
                      onPress: () => router.push('/needs-you'),
                      accessibilityLabel: t('coach.home.needs.seeAllSpoken', { count: needs.total }),
                    }
                  : undefined
              }>
              {needs.rows.length ? (
                <Group>
                  {needs.rows.map((need, i) => (
                    <NeedsYouRow
                      key={need.client.client_id}
                      need={need}
                      last={i === needs.rows.length - 1}
                      onInvite={invite}
                      onSell={setSelling}
                      onPaid={setPaying}
                    />
                  ))}
                </Group>
              ) : (
                <EmptyState
                  compact
                  icon="checkmark-done-outline"
                  title={t('coach.home.needs.empty.title')}
                  message={t(NEEDS_EMPTY)}
                />
              )}
            </Section>
          </View>
        ) : null}

        <View
          style={[styles.shortcuts, shortcuts.perRow === 3 && styles.shortcutsOfThree]}
          onLayout={(e) => setShortcutsWidth(e.nativeEvent.layout.width)}>
          {SHORTCUTS.map((s) => (
            <Shortcut key={s.label} {...s} {...shortcuts} />
          ))}
        </View>

        {stats ? (
          newTrainer ? (
            <Section title={t('coach.home.start.title')}>
              <Group>
                <Step step="addClient" done={false} href="/clients/new" />
                <Step step="buildWorkout" done={stats.workouts > 0} href="/workouts/new" />
                <Step step="finishProfile" done={!profileMissing} href="/settings/profile" />
                <Step step="setPrice" done={profile?.session_price_cents != null} href="/settings/prices" />
                <Step step="bookSession" done={stats.today.length > 0} href="/sessions/new" last />
              </Group>
            </Section>
          ) : (
            <View style={{ gap: Spacing.tight }}>
              <StatStrip
                items={[
                  {
                    value: stats.activeClients,
                    label: t('coach.home.stats.activeClients'),
                    onPress: () => router.navigate('/clients'),
                    testID: 'stat-active',
                  },
                  {
                    value: stats.thisWeek,
                    label: t('coach.home.stats.thisWeek'),
                    spoken: t('coach.home.stats.thisWeekSpoken', { count: stats.thisWeek }),
                    onPress: () => router.navigate('/calendar'),
                    testID: 'stat-week',
                  },
                  showEarned && earned
                    ? {
                        value: formatMoney(earned.cents, currency),
                        plain: earned.cents === 0,
                        label: t('coach.home.stats.earned'),
                        spoken: t('coach.home.stats.earnedSpoken', { money: spokenMoney(earned.cents, currency) }),
                        onPress: () => router.push('/earnings'),
                        testID: 'stat-earned',
                      }
                    : moneyUnknown
                      ? {
                          // A dash in place of the amount: not words.
                          value: '–',
                          label: t('coach.home.stats.earned'),
                          spoken: t('coach.home.stats.earnedUnknown'),
                          onPress: () => router.push('/earnings'),
                          testID: 'stat-earned',
                        }
                      : {
                          value: stats.workouts,
                          label: t('coach.home.stats.workouts'),
                          onPress: () => router.navigate('/programs'),
                          testID: 'stat-workouts',
                        },
                ]}
              />
              {moneyFailed ? (
                <Notice
                  tone="danger"
                  action={{
                    label: t('coach.home.tryAgain'),
                    onPress: retryMoney,
                    loading: retryingMoney,
                    testID: 'home-money-retry',
                  }}>
                  {earned ? t('coach.home.money.refreshFailed') : t('coach.home.money.loadFailed')}
                </Notice>
              ) : null}
            </View>
          )
        ) : !failed && showSkeleton ? (
          <Skeleton height={64} radius={Radius.medium} />
        ) : null}

        {account.length || owner ? (
          <Section title={t('coach.home.account.title')}>
            <Group>
              {account.map((a, i) => (
                <ListRow
                  key={a.key}
                  title={a.title}
                  titleLines={0}
                  subtitle={a.subtitle}
                  subtitleLines={0}
                  leading={<IconTile icon={a.icon} color={a.color} />}
                  onPress={() => router.push(a.href)}
                  testID={a.testID}
                  last={i === account.length - 1 && !owner}
                />
              ))}
              {/* The Voltrix owner's way in, with open reports as a badge. */}
              {owner ? <OwnerCentreRow inGroup /> : null}
            </Group>
          </Section>
        ) : null}
      </ScrollView>

      <ToMarkSheet visible={markOpen} sessions={marking} onClose={() => setMarkOpen(false)} onChanged={changed} />
      <InviteSheet client={inviting} onClose={() => setInviting(null)} onShared={changed} onConnected={changed} />
      <RequestSheet
        request={openTime?.request ?? null}
        opening={openTime?.opening}
        gone={!!openTime && goneId === openTime.request.id}
        clash={clashWith(openTime?.request)}
        onClose={() => setOpenTime(null)}
        onAnswered={changed}
      />
      <PersonSheet
        request={openPerson}
        gone={!!openPerson && goneId === openPerson.id}
        onClose={() => setOpenPerson(null)}
        onAnswered={changed}
      />
      <MarkPaidSheet
        clientId={paying?.client.client_id ?? null}
        first={paying?.client.first_name ?? ''}
        expected={paying?.client.owed_count}
        onClose={() => setPaying(null)}
        onDone={changed}
      />
      <SellPackSheet
        clientId={selling?.client.client_id ?? null}
        first={selling?.client.first_name ?? ''}
        clientPriceCents={selling?.client.session_price_cents ?? null}
        onClose={() => setSelling(null)}
        onSold={changed}
      />
    </SafeAreaView>
  );
}

// The next session today as a hero card: who, when, where, and Join while the call is on. The card
// opens the session; Join is its own button under it, not inside the card's.
function UpNext({ session, now, avatar }: { session: Session; now: Date; avatar?: string | null }) {
  const start = new Date(session.starts_at);
  const end = endOf(session);
  const live = start <= now && now < end;
  // Only a start within two hours is worth saying; the time is printed right below.
  const soon = !live && start.getTime() - now.getTime() < 2 * 3_600_000;
  const name = sessionName(session);
  const place = session.online ? t('coach.home.upNext.videoCall') : session.location;
  const joinable = canJoin(session, now.getTime());
  return (
    <Card
      hero
      onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: session.id } })}
      accessibilityLabel={t('coach.home.upNext.spoken', {
        state: live ? 'now' : 'upNext',
        person: sessionWho(session),
        name: ownName(session),
        range: timeRange(start, end),
        where: session.online ? 'online' : session.location ? 'place' : 'none',
        place: session.location ?? '',
      })}
      accessibilityHint={t('coach.home.upNext.hint')}
      footer={
        joinable ? <JoinCall session={session} name={name} avatar={avatar} onApp={!!session.clients?.user_id} /> : null
      }>
      <View style={styles.heroTop}>
        {live ? <View style={styles.liveDot} /> : null}
        <Text
          variant="label"
          tone={live ? undefined : 'secondary'}
          style={[{ flex: 1 }, live && { color: Colors.accentText }]}>
          {live ? t('coach.home.upNext.now') : t('coach.home.upNext.upNext')}
        </Text>
        {soon ? (
          <Text variant="footnote" tone="secondary">
            {relative(start, now)}
          </Text>
        ) : null}
        <DirIcon name="chevron-forward" size={16} color={Colors.textTertiary} />
      </View>
      <Text variant="title" numberOfLines={2} style={{ marginTop: Spacing.two }}>
        {name}
      </Text>
      <Text variant="headline" style={[Tabular, { marginTop: Spacing.one }]}>
        {timeRange(start, end)}
      </Text>
      {place ? (
        <View style={styles.heroMeta}>
          <Ionicons
            name={session.online ? 'videocam-outline' : 'location-outline'}
            size={16}
            color={Colors.textSecondary}
          />
          <Text variant="callout" tone="secondary" numberOfLines={2} style={{ flex: 1 }}>
            {place}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

// One word under a tonal circle, at the size and in the row shortcutLook() gives. The word stays whole on one line,
// never broken in two ("Workou / t"); a label of two words may take a second line.
function Shortcut({
  icon,
  label,
  name,
  href,
  perRow,
  size,
}: {
  icon: IconName;
  label: Key;
  name: Key;
  href: Href;
  perRow: 5 | 3;
  size: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(name)}
      onPress={() => router.push(href)}
      style={[styles.shortcut, perRow === 3 && styles.shortcutOfThree, Platform.OS === 'web' && { cursor: 'pointer' }]}>
      {({ pressed }) => (
        <>
          <View style={[styles.shortcutCircle, pressed && { backgroundColor: Colors.tintPressed }]}>
            <Ionicons name={icon} size={22} color={Colors.text} />
          </View>
          <Text
            variant="footnote"
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[styles.shortcutLabel, { fontSize: size, lineHeight: Math.round(size * 1.4) }]}>
            {t(label)}
          </Text>
        </>
      )}
    </Pressable>
  );
}

// One step of the new-trainer checklist.
type StepId = 'addClient' | 'buildWorkout' | 'finishProfile' | 'setPrice' | 'bookSession';
const STEP_TITLES: Record<StepId, Key> = {
  addClient: 'coach.home.start.addClient',
  buildWorkout: 'coach.home.start.buildWorkout',
  finishProfile: 'coach.home.start.finishProfile',
  setPrice: 'coach.home.start.setPrice',
  bookSession: 'coach.home.start.bookSession',
};
function Step({ step, done, href, last }: { step: StepId; done: boolean; href: Href; last?: boolean }) {
  return (
    <ListRow
      title={t(STEP_TITLES[step])}
      titleLines={0}
      titleTone={done ? 'secondary' : 'primary'}
      leading={
        <Ionicons
          name={done ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={done ? Colors.success : Colors.textTertiary}
        />
      }
      compact
      onPress={() => router.push(href)}
      accessibilityLabel={t('coach.home.start.spoken', { step, done: done ? 'yes' : 'no' })}
      last={last}
    />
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
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.tight,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accent,
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.one,
  },
  shortcuts: {
    flexDirection: 'row',
    marginHorizontal: -Spacing.two, // a little more room for the five labels
  },
  // Two rows, the second centred; the room between two labels is inside each.
  shortcutsOfThree: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: Spacing.gutter,
  },
  shortcut: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  shortcutOfThree: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: '33.33%',
    paddingHorizontal: SHORTCUT_GAP / 2,
  },
  shortcutCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  shortcutLabel: {
    ...fontOf('textMedium'),
    textAlign: 'center',
  },
}));
