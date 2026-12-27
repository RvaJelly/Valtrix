import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { HeaderTitle } from 'expo-router/react-navigation';
import { Platform, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { HeaderTextButton } from '@/components/header-button';
import { PersonSheet } from '@/components/person-sheet';
import { askedRange, PersonRequestRow, TimeRequestRow } from '@/components/request-rows';
import { RequestSheet, type RequestOpening } from '@/components/request-sheet';
import {
  EmptyState,
  Group,
  ListRow,
  Notice,
  Section,
  SkeletonRows,
  StatusPill,
  useDelayed,
  type StatusTone,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { useChatEvents } from '@/lib/chat-live';
import { fullName } from '@/lib/clients';
import { loadRequests, type PersonRequest, type TimeRequest } from '@/lib/requests';
import { useStackFresh } from '@/lib/screen-fresh';

type Lists = { times: TimeRequest[]; people: PersonRequest[] };

// One answered (or lapsed) request, for the Answered list.
type Answered =
  | { kind: 'time'; at: number; request: TimeRequest; status: TimeRequest['status'] }
  | { kind: 'person'; at: number; request: PersonRequest; status: PersonRequest['status'] };

const PILLS: Record<string, { label: Key; tone: StatusTone }> = {
  approved: { label: 'coach.home.requests.status.approved', tone: 'success' },
  accepted: { label: 'coach.home.requests.status.accepted', tone: 'success' },
  declined: { label: 'coach.home.requests.status.declined', tone: 'muted' },
  withdrawn: { label: 'coach.home.requests.status.withdrawn', tone: 'muted' },
  expired: { label: 'coach.home.requests.status.expired', tone: 'muted' },
};

// The web header gives its title all the room but an icon's, so a long title ran under the words "Updates". On a narrow
// window the title gets what the button leaves, on two lines where it needs them. (A phone's own header does this.)
const NARROW_HEADER = {
  headerTitle: (props: ComponentProps<typeof HeaderTitle>) => <HeaderTitle {...props} numberOfLines={2} />,
  headerTitleContainerStyle: { flexShrink: 1, minWidth: 0 },
  headerRightContainerStyle: { flexBasis: 'auto', flexShrink: 0 },
} as const;

// Everything clients and people have asked the trainer: times asked for and people asking to train
// (both waiting for an answer), then the last 20 answered.
export default function Requests() {
  const [lists, setLists] = useState<Lists | null>(null);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openTime, setOpenTime] = useState<{ request: TimeRequest; opening?: RequestOpening } | null>(null);
  const [openPerson, setOpenPerson] = useState<PersonRequest | null>(null);
  const [goneId, setGoneId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const showSkeleton = useDelayed(300);
  const { width } = useWindowDimensions();
  const loads = useRef(0);

  // Answers whether the lists loaded.
  const loadLists = useCallback(() => {
    const n = ++loads.current;
    return loadRequests().then(
      (found) => {
        if (n !== loads.current) return false;
        setFailed(false);
        setNow(Date.now());
        setLists(found ?? { times: [], people: [] });
        return true;
      },
      () => {
        if (n === loads.current) setFailed(true);
        return false;
      },
    );
  }, []);
  // Loads each time the page shows, and when the app or the live connection comes back by the shared rule (older
  // than 30 seconds, or news missed meanwhile; lib/screen-fresh.ts).
  const { reload: load, update } = useStackFresh(loadLists, { maxAge: 30, kinds: ['news'] });

  // News reloads a second after the last of a burst; a request settled elsewhere leaves at once.
  const [news, setNews] = useState(0);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(update, 1000);
    return () => clearTimeout(timer);
  }, [update, news]);
  useChatEvents((event) => {
    if (event.type !== 'news') return;
    if (event.kind === 'withdrawn' && event.request_id) {
      const id = event.request_id;
      setGoneId(id);
      setLists((l) =>
        l
          ? {
              times: l.times.map((t) =>
                t.id === id && t.status === 'pending' ? { ...t, status: 'withdrawn' as const } : t,
              ),
              people: l.people.map((p) =>
                p.id === id && p.status === 'pending' ? { ...p, status: 'withdrawn' as const } : p,
              ),
            }
          : l,
      );
    }
    setNews((n) => n + 1);
  });

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function approved(id: string) {
    setLists((l) =>
      l ? { ...l, times: l.times.map((t) => (t.id === id ? { ...t, status: 'approved' as const } : t)) } : l,
    );
    load();
  }

  const times = (lists?.times ?? [])
    .filter((t) => t.status === 'pending' && Date.parse(t.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const people = (lists?.people ?? [])
    .filter((p) => p.status === 'pending')
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const answered: Answered[] = [
    ...(lists?.times ?? [])
      .filter((t) => !times.includes(t))
      .map((t) => ({
        kind: 'time' as const,
        at: Date.parse(t.answered_at ?? t.created_at),
        request: t,
        // A time that passed while waiting reads as expired.
        status: t.status === 'pending' ? ('expired' as const) : t.status,
      })),
    ...(lists?.people ?? [])
      .filter((p) => p.status !== 'pending')
      .map((p) => ({
        kind: 'person' as const,
        at: Date.parse(p.answered_at ?? p.created_at),
        request: p,
        status: p.status,
      })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 20);
  const empty = !!lists && !times.length && !people.length && !answered.length;

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: t('coach.frame.title.requests'),
          ...(Platform.OS === 'web' && width < Layout.wide ? NARROW_HEADER : null),
          headerRight: () => (
            <HeaderTextButton
              title={t('coach.frame.title.updates')}
              onPress={() => router.push('/news')}
              testID="requests-updates"
            />
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />
        }>
        {failed ? (
          <Notice tone="danger" action={{ label: t('coach.home.tryAgain'), onPress: retry, loading: retrying }}>
            {lists ? t('coach.home.requests.refreshFailed') : t('coach.home.requests.loadFailed')}
          </Notice>
        ) : null}
        {!lists ? (
          showSkeleton && !failed ? (
            <SkeletonRows count={4} avatar />
          ) : null
        ) : empty ? (
          <EmptyState
            icon="mail-open-outline"
            title={t('coach.home.requests.empty.title')}
            message={t('coach.home.requests.empty.message')}
          />
        ) : (
          <>
            {times.length ? (
              <View testID="requests-times">
                <Section title={t('coach.home.requests.times')}>
                  <Group>
                    {times.map((t, i) => (
                      <TimeRequestRow
                        key={t.id}
                        request={t}
                        last={i === times.length - 1}
                        onOpen={(request, opening) => setOpenTime({ request, opening })}
                        onApproved={approved}
                      />
                    ))}
                  </Group>
                </Section>
              </View>
            ) : null}
            {people.length ? (
              <View testID="requests-people">
                <Section title={t('coach.home.requests.people')}>
                  <Group>
                    {people.map((p, i) => (
                      <PersonRequestRow
                        key={p.id}
                        request={p}
                        now={now}
                        last={i === people.length - 1}
                        onOpen={setOpenPerson}
                      />
                    ))}
                  </Group>
                </Section>
              </View>
            ) : null}
            {answered.length ? (
              <Section title={t('coach.home.requests.answered')}>
                <Group>
                  {answered.map((a, i) => {
                    const pill = PILLS[a.status] ?? PILLS.expired;
                    const last = i === answered.length - 1;
                    if (a.kind === 'time') {
                      const r = a.request;
                      const name = fullName(r);
                      const session = a.status === 'approved' ? r.session_id : null;
                      return (
                        <ListRow
                          key={r.id}
                          title={name}
                          titleLines={2}
                          subtitle={t('coach.home.requests.askedFor', { day: r.starts_at, range: askedRange(r) })}
                          subtitleLines={0}
                          leading={<Avatar name={name} size={40} />}
                          status={<StatusPill tone={pill.tone} label={t(pill.label)} />}
                          onPress={
                            session
                              ? () => router.push({ pathname: '/sessions/[id]', params: { id: session } })
                              : undefined
                          }
                          chevron={!!session}
                          last={last}
                        />
                      );
                    }
                    const p = a.request;
                    // No name: the words say "Someone", and the circle has no letters of them.
                    const given = p.full_name?.trim() || null;
                    const name = given ?? t('coach.home.person.someone');
                    const client = a.status === 'accepted' ? p.client_id : null;
                    return (
                      <ListRow
                        key={p.id}
                        title={name}
                        titleLines={2}
                        subtitle={t('coach.home.requests.askedToTrainYou')}
                        subtitleLines={0}
                        leading={<Avatar url={p.avatar_url} name={given} size={40} />}
                        status={<StatusPill tone={pill.tone} label={t(pill.label)} />}
                        onPress={
                          client ? () => router.push({ pathname: '/clients/[id]', params: { id: client } }) : undefined
                        }
                        chevron={!!client}
                        last={last}
                      />
                    );
                  })}
                </Group>
              </Section>
            ) : null}
          </>
        )}
      </ScrollView>

      <RequestSheet
        request={openTime?.request ?? null}
        opening={openTime?.opening}
        gone={!!openTime && goneId === openTime.request.id}
        onClose={() => setOpenTime(null)}
        onAnswered={load}
      />
      <PersonSheet
        request={openPerson}
        gone={!!openPerson && goneId === openPerson.id}
        onClose={() => setOpenPerson(null)}
        onAnswered={load}
      />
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
}));
