import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppStatusPill } from '@/components/app-status';
import { Avatar } from '@/components/avatar';
import { ClientForm } from '@/components/client-form';
import { ClientHabits } from '@/components/client-habits';
import { ClientNutrition } from '@/components/client-nutrition';
import { ClientOverview, type OverviewTab, type RowLoad } from '@/components/client-overview';
import { ClientPlan } from '@/components/client-plan';
import { ClientProgress } from '@/components/client-progress';
import { ClientTrainingLog } from '@/components/client-training-log';
import { HeaderTextButton } from '@/components/header-button';
import { InviteSheet, openOutside } from '@/components/invite-sheet';
import { PriceSheet } from '@/components/price-sheet';
import { ReportSheet } from '@/components/report-sheet';
import { SellPackSheet } from '@/components/sell-pack-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorText,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Segmented,
  Shortcuts,
  Skeleton,
  SkeletonRows,
  StatusPill,
  Text,
} from '@/components/ui';
import { Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import {
  appStatusOf,
  CLIENT_COLUMNS,
  clientWithEmail,
  fullName,
  shownStatusOf,
  STATUS_LABELS,
  type Client,
  type ClientStatus,
} from '@/lib/clients';
import { confirm, notice } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { listText } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useLeaveGuard } from '@/lib/leave-guard';
import { formatMoney, priceFor } from '@/lib/money';
import { useGoBack } from '@/lib/nav';
import { loadOverview, type ClientOverview as OverviewRow } from '@/lib/overview';
import { loadOwed } from '@/lib/paid';
import { saveError } from '@/lib/save-error';
import { useStackFresh } from '@/lib/screen-fresh';
import { dayKey } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { waChat, waNumber } from '@/lib/whatsapp';

// The page's tabs. Workouts and nutrition share "Plan" (what the trainer sets); "Progress" is what the
// client logs. Three short words fit one row at any text size.
const TABS: Record<OverviewTab, Key> = {
  overview: 'coach.records.tab.overview',
  plan: 'coach.records.tab.plan',
  progress: 'coach.records.tab.progress',
};

function tabOf(value: string | undefined): OverviewTab {
  return value === 'plan' || value === 'progress' ? value : 'overview';
}

export default function ClientDetail() {
  const goBack = useGoBack();
  const toast = useToast();
  const params = useLocalSearchParams<{
    id: string;
    tab?: string;
    invite?: string;
    sheet?: string;
    checkIn?: string;
  }>();
  const id = params.id;
  const { session, profile } = useAuth();
  const [client, setClient] = useState<Client | null>(null);
  const [row, setRow] = useState<OverviewRow | null>(null);
  // Until the overview row has come: still loading, failed, or missing on an older database.
  const [rowLoad, setRowLoad] = useState<RowLoad>('loading');
  const [error, setError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const tab = tabOf(params.tab);
  // Each tab mounts the first time it shows and then stays, hidden, so drafts and loads survive.
  const [mounted, setMounted] = useState<OverviewTab[]>([tab]);
  if (!mounted.includes(tab)) setMounted([...mounted, tab]);
  const [focusCheckIn, setFocusCheckIn] = useState(params.checkIn);
  // The details form (behind Edit), the More menu, the price sheet and the invite.
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  const [pricing, setPricing] = useState(params.sheet === 'price');
  const [selling, setSelling] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [inviting, setInviting] = useState<'added' | 'invite' | null>(params.invite === '1' ? 'added' : null);
  // What the More menu does once it has slid away: an iPhone shows one sheet or alert at a time.
  const afterMore = useRef<(() => void) | null>(null);
  const loaded = useRef(false);
  // Loads can overlap (a focus reload, news, Try again): each is numbered, and an answer older than one already shown
  // is dropped, so a slow earlier answer never puts back old money ("Paid up" while the client owes).
  const pageLoads = useRef(0);
  const shownClient = useRef(0);
  const shownRow = useRef(0);
  const scroll = useRef<ScrollView>(null);
  const scrolled = useRef(0);
  const tabsY = useRef(0);
  const [nutritionUnsaved, setNutritionUnsaved] = useState(false);
  const [replyUnsaved, setReplyUnsaved] = useState(false);
  // Two columns on a wide window: the person at the start, the chosen tab at the end (left and right in English).
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const wide = windowWidth >= Layout.wide;
  // Large text: the shortcuts take the whole width, so "WhatsApp" never breaks inside the word.
  const large = fontScale > 1.15;

  // Nothing is unsaved before the client has loaded, so the name is always there when this is asked.
  const first = client?.first_name ?? '';
  useLeaveGuard(
    nutritionUnsaved || replyUnsaved,
    nutritionUnsaved && replyUnsaved
      ? t('coach.records.leave.both', { first })
      : nutritionUnsaved
        ? t('coach.records.leave.nutrition', { first })
        : t('coach.records.leave.reply', { first }),
  );

  // The client and their overview, each time the page loads. Answers whether both loaded.
  const loadPage = useCallback(async () => {
    const n = ++pageLoads.current;
    setReloads((count) => count + 1);
    const [person, overview] = await Promise.all([
      supabase
        .from('clients')
        .select(CLIENT_COLUMNS)
        .eq('id', id)
        .maybeSingle()
        .then(({ data, error }) => {
          const newest = n > shownClient.current;
          if (data) {
            if (newest) {
              shownClient.current = n;
              loaded.current = true;
              setClient(data as Client);
            }
            return true;
          }
          if (newest && !loaded.current) setError(error ? plainError(error) : t('coach.records.notFound.message'));
          // A failed reload keeps the page as it was.
          return false;
        }),
      loadOverview(dayKey(new Date()), id).then(
        (rows) => {
          const newest = n > shownRow.current;
          if (rows?.[0]) {
            if (newest) {
              shownRow.current = n;
              setRow(rows[0]);
            }
            return true;
          }
          // An older database without the overview can't say; an answer without this client is a failed load.
          if (newest) setRowLoad(rows ? 'failed' : 'missing');
          return !rows;
        },
        () => {
          if (n > shownRow.current) setRowLoad('failed');
          return false;
        },
      ),
    ]);
    return person && overview;
  }, [id]);
  // Loaded each time the page shows, and when the app or the live connection comes back by the shared rule (older
  // than 30 seconds, or news about clients missed meanwhile; lib/screen-fresh.ts), so it notices the client
  // accepting the invite (Message and Call appear) while the page stays open.
  const { reload: load, update } = useStackFresh(loadPage, {
    maxAge: 30,
    kinds: ['link', 'progress', 'news'],
    key: id,
  });
  // News about this client reloads the page a second after the last of a burst.
  const [news, setNews] = useState(0);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(update, 1000);
    return () => clearTimeout(timer);
  }, [news, update]);
  // The client booked, cancelled, asked or saved their health form in Voltrix: news about this client.
  useChatEvents((event) => {
    if ((event.type === 'link' || event.type === 'progress' || event.type === 'news') && event.client_id === id)
      setNews((n) => n + 1);
  });

  function show(next: OverviewTab, checkIn?: string) {
    if (checkIn) setFocusCheckIn(checkIn);
    if (next !== tab) router.setParams({ tab: next, checkIn: checkIn ?? undefined });
    // A new tab never opens half-way down: the control comes back to the top.
    if (scrolled.current > tabsY.current)
      scroll.current?.scrollTo({ y: tabsY.current, animated: tabsY.current < 2000 });
  }

  async function setStatus(status: ClientStatus) {
    const { error } = await supabase.from('clients').update({ status }).eq('id', id);
    if (error) return setError(plainError(error));
    haptic.success();
    if (status === 'archived') goBack('/clients');
    else {
      const restored = client?.status === 'archived';
      setClient((c) => (c ? { ...c, status } : c));
      toast(
        status === 'paused'
          ? t('coach.records.toast.paused')
          : restored
            ? t('coach.records.toast.restored', { first: client?.first_name ?? '' })
            : t('coach.records.toast.active'),
      );
    }
  }

  // Says what archiving leaves behind (money owed, sessions still booked), so nothing is a surprise later.
  async function archive() {
    // The More menu, where Archive is, shows only once the client has loaded.
    const first = client?.first_name ?? '';
    const [{ count, error: countError }, owed] = await Promise.all([
      supabase
        .from('sessions')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', id)
        .eq('status', 'scheduled')
        .gte('starts_at', new Date().toISOString()),
      // Everything owed, sessions and packs, in every currency (without a connection, the overview's figures).
      loadOwed(id).catch(() => null),
    ]);
    // A confirm without these lines reads as "nothing left behind", so it waits until both are known.
    if (countError || count == null || (!owed && !row)) {
      notice(t('coach.records.archive.checkFailed', { first }), t('coach.records.archive.checkFailedMessage'));
      return;
    }
    const currency = profile?.currency ?? 'ZAR';
    const totals = new Map<string, number>();
    if (owed) for (const i of owed) totals.set(i.currency, (totals.get(i.currency) ?? 0) + i.cents);
    else if (row && row.owed_cents > 0) totals.set(currency, row.owed_cents);
    // The trainer's own currency first.
    const amounts = [...totals]
      .filter(([, cents]) => cents > 0)
      .sort(([a], [b]) => Number(b === currency) - Number(a === currency))
      .map(([code, cents]) => formatMoney(cents, code));
    // Without a connection only the trainer's own currency is known, and whether there is more in another.
    const other = !owed && !!row?.owed_other;
    const known = amounts.length > 0;
    const message = t('coach.records.archive.message', {
      first,
      owes: other ? (known ? 'more' : 'otherOnly') : known ? 'amounts' : 'none',
      amounts: listText(amounts),
      booked: count > 0 ? 'yes' : 'no',
      count,
    });
    if (await confirm(t('coach.records.archive.title', { first }), message, t('coach.records.archive.confirm'))) {
      await setStatus('archived');
    }
  }

  function fromMore(action: () => void) {
    setMore(false);
    // Android has no "sheet has gone" signal, and shows the next one over it fine.
    if (Platform.OS === 'android') action();
    else afterMore.current = action;
  }

  function closeInvite() {
    setInviting(null);
    if (params.invite) router.setParams({ invite: undefined });
  }

  if (error && !client) {
    return (
      <EmptyState
        icon="person-outline"
        title={t('coach.records.notFound.title')}
        message={error}
        action={
          <Button title={t('coach.records.notFound.back')} variant="secondary" onPress={() => goBack('/clients')} />
        }
      />
    );
  }
  if (!client) return <ClientSkeleton />;

  const name = fullName(client);
  // The database's status decides what an invite message says; the page shows a shared invite as sent.
  const status = appStatusOf(client);
  const shown = shownStatusOf(client);
  const archived = client.status === 'archived';
  // Message and Call need the client in Voltrix, linked to this trainer.
  const linked = !!client.user_id && client.user_id !== session?.user.id;
  // What the client logs in Voltrix, only while they have accepted this trainer.
  const sharing = status === 'joined' && !!client.user_id && client.status !== 'archived';
  const country = profile?.country ?? 'ZA';
  const currency = profile?.currency ?? 'ZAR';
  const usual = profile?.session_price_cents ?? null;
  const number = waNumber(client.phone, country);
  const price = priceFor(client.session_price_cents, usual);
  const canInvite = !linked && status !== 'gone' && !archived;
  const invite = () => setInviting('invite');
  const book = () => router.push({ pathname: '/sessions/new', params: { clientId: client.id } });
  const actions: ComponentProps<typeof Shortcuts>['items'] = [
    ...(linked
      ? [
          {
            icon: 'chatbubble-outline' as const,
            label: t('coach.records.shortcut.message'),
            accessibilityLabel: t('coach.records.shortcut.messageLabel', { name }),
            onPress: () => router.push({ pathname: '/chat/[id]', params: { id: client.id, name } }),
          },
          {
            icon: 'call-outline' as const,
            label: t('coach.records.shortcut.call'),
            accessibilityLabel: t('coach.records.shortcut.callLabel', { name }),
            onPress: () => router.push({ pathname: '/call', params: { chat: client.id, video: '0', name } }),
          },
        ]
      : []),
    ...(client.status === 'active'
      ? [
          {
            icon: 'calendar-clear-outline' as const,
            label: t('coach.records.shortcut.book'),
            accessibilityLabel: t('coach.records.shortcut.bookLabel', { name }),
            onPress: book,
          },
        ]
      : []),
    ...(linked && number
      ? [
          {
            icon: 'logo-whatsapp' as const,
            label: t('coach.records.shortcut.whatsapp'),
            accessibilityLabel: t('coach.records.shortcut.whatsappLabel', { name }),
            onPress: () => openOutside(waChat(number)),
          },
        ]
      : canInvite
        ? [
            {
              icon: 'logo-whatsapp' as const,
              label: t('coach.records.shortcut.invite'),
              accessibilityLabel: t('coach.records.shortcut.inviteLabel', { name }),
              onPress: invite,
            },
          ]
        : []),
  ];
  const hiddenUnless = (v: OverviewTab) => (tab === v ? null : styles.hidden);
  const counts = row ? t('coach.records.counts', { done: row.sessions_done, noShows: row.no_shows }) : '';

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerTitle: '',
          headerRight: () => (
            <View style={styles.headerActions}>
              <HeaderTextButton
                title={t('coach.records.header.edit')}
                accessibilityLabel={t('coach.records.header.editLabel', { name })}
                onPress={() => setEditing(true)}
                testID="client-edit"
              />
              <IconButton
                icon="ellipsis-horizontal"
                label={t('coach.records.header.more', { name })}
                onPress={() => setMore(true)}
                style={styles.headerMore}
                testID="client-more"
              />
            </View>
          ),
        }}
      />
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.content, wide && styles.columns]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={64}
        onScroll={(e) => {
          scrolled.current = e.nativeEvent.contentOffset.y;
        }}>
        <View style={[styles.sections, wide && styles.side]}>
          <View style={styles.profile}>
            <Avatar name={name} size={96} />
            <View style={styles.names}>
              <Text variant="largeTitle" numberOfLines={3} style={styles.center} accessibilityRole="header">
                {name}
              </Text>
              {client.goal ? (
                <Text variant="callout" tone="secondary" numberOfLines={2} style={styles.center}>
                  {client.goal}
                </Text>
              ) : null}
            </View>
            <View style={styles.pills}>
              <AppStatusPill status={shown} />
              {client.status !== 'active' ? (
                <StatusPill
                  tone={client.status === 'paused' ? 'warning' : 'muted'}
                  label={STATUS_LABELS[client.status]}
                />
              ) : null}
            </View>
            {actions.length ? (
              <View style={{ width: large ? '100%' : actions.length * 88, maxWidth: '100%' }}>
                <Shortcuts items={actions} />
              </View>
            ) : null}
          </View>
          <ErrorText>{error}</ErrorText>
        </View>

        <View
          style={[styles.sections, wide && styles.main]}
          onLayout={(e) => {
            // The tabs are the first thing in this column.
            tabsY.current = e.nativeEvent.layout.y;
          }}>
          <Segmented
            options={(Object.keys(TABS) as OverviewTab[]).map((value) => ({ value, label: t(TABS[value]) }))}
            value={tab}
            onChange={(next) => show(next)}
            testID="client-tabs"
          />

          {mounted.includes('overview') ? (
            <View style={hiddenUnless('overview')}>
              <ClientOverview
                client={client}
                row={row}
                rowLoad={rowLoad}
                status={shown}
                linked={linked}
                usual={usual}
                currency={currency}
                country={country}
                reloads={reloads}
                onInvite={invite}
                onPrice={() => setPricing(true)}
                onRestore={() => setStatus('active')}
                onTab={show}
                onEdit={() => setEditing(true)}
                onChanged={load}
                onRetry={load}
              />
            </View>
          ) : null}

          {mounted.includes('plan') ? (
            <View style={[styles.sections, hiddenUnless('plan')]}>
              <ClientPlan client={client} linked={linked} onInvite={canInvite ? invite : undefined} />
              <ClientNutrition client={client} onUnsavedChange={setNutritionUnsaved} />
            </View>
          ) : null}

          {mounted.includes('progress') ? (
            <View style={[styles.sections, hiddenUnless('progress')]}>
              {sharing ? (
                <>
                  <ClientTrainingLog client={client} />
                  <ClientProgress
                    client={client}
                    onUnsavedChange={setReplyUnsaved}
                    onReplied={load}
                    focusCheckIn={focusCheckIn}
                  />
                  <ClientHabits client={client} />
                </>
              ) : (
                <EmptyState
                  icon="trending-up-outline"
                  title={t('coach.records.progressEmpty.title', { first: client.first_name })}
                  message={t('coach.records.progressEmpty.message')}
                  action={
                    canInvite ? (
                      <Button
                        title={t('coach.records.inviteOnWhatsApp')}
                        variant="secondary"
                        icon="logo-whatsapp"
                        onPress={invite}
                      />
                    ) : undefined
                  }
                />
              )}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Sheet
        visible={editing}
        onClose={() => setEditing(false)}
        title={t('coach.records.edit.title', { first: client.first_name })}>
        <ClientForm
          key={editing ? 'open' : 'closed'}
          inSheet
          initial={client}
          linked={linked}
          submitLabel={t('coach.records.edit.save')}
          titles={[t('coach.records.edit.details'), t('coach.records.edit.contact')]}
          onSubmit={async (input) => {
            const same =
              input.email?.toLowerCase() !== client.email?.trim().toLowerCase()
                ? await clientWithEmail(input.email, id)
                : null;
            if (
              same &&
              !(await confirm(
                t('coach.records.same.title', { name: fullName(same) }),
                t('coach.records.same.message', { name: fullName(same), email: same.email ?? '' }),
                t('coach.records.same.confirm'),
              ))
            ) {
              return null;
            }
            const { error } = await supabase.from('clients').update(input).eq('id', id);
            if (error) return saveError(error);
            setClient((c) => (c ? { ...c, ...input } : c));
            setEditing(false);
            haptic.success();
            toast(t('coach.records.saved'));
            // A new email can mean a new invite: the status catches up.
            load();
            return null;
          }}
        />
      </Sheet>

      <Sheet
        visible={more}
        onClose={() => setMore(false)}
        onClosed={() => {
          const action = afterMore.current;
          afterMore.current = null;
          action?.();
        }}
        title={name}>
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('coach.records.price.title')}
            titleLines={0}
            subtitle={
              price.cents == null
                ? t('coach.records.price.notSet')
                : t('coach.records.price.line', {
                    free: price.cents === 0 ? 'yes' : 'no',
                    price: formatMoney(price.cents, currency),
                    first: client.first_name,
                    whose: price.own ? 'own' : 'usual',
                  })
            }
            subtitleLines={0}
            leading={<IconTile icon="cash-outline" />}
            onPress={() => fromMore(() => setPricing(true))}
          />
          <ListRow
            title={t('coach.records.more.sessions')}
            titleLines={0}
            subtitle={counts || undefined}
            subtitleLines={0}
            leading={<IconTile icon="calendar-outline" />}
            onPress={() => {
              setMore(false);
              router.push({ pathname: '/clients/[id]/sessions', params: { id: client.id } });
            }}
          />
          {archived ? null : (
            <ListRow
              title={t('coach.records.sellPack')}
              titleLines={0}
              leading={<IconTile icon="albums-outline" />}
              onPress={() => fromMore(() => setSelling(true))}
              testID="more-sell-pack"
            />
          )}
          <ListRow
            title={t('coach.records.money')}
            titleLines={0}
            leading={<IconTile icon="wallet-outline" />}
            onPress={() => {
              setMore(false);
              router.push({ pathname: '/clients/[id]/money', params: { id: client.id } });
            }}
            testID="more-money"
          />
          <ListRow
            title={t('coach.records.health')}
            titleLines={0}
            leading={<IconTile icon="medkit-outline" />}
            onPress={() => {
              setMore(false);
              router.push({ pathname: '/clients/[id]/health', params: { id: client.id } });
            }}
            testID="more-health"
          />
          {client.status === 'active' ? (
            <ListRow
              title={t('coach.records.more.pause')}
              titleLines={0}
              subtitle={t('coach.records.more.pauseHint')}
              subtitleLines={0}
              leading={<IconTile icon="pause-outline" />}
              chevron={false}
              compact
              onPress={() => fromMore(() => setStatus('paused'))}
            />
          ) : archived ? (
            <ListRow
              title={t('coach.records.restore')}
              titleLines={0}
              subtitle={t('coach.records.more.restoreHint')}
              subtitleLines={0}
              leading={<IconTile icon="arrow-undo-outline" />}
              chevron={false}
              compact
              last
              onPress={() => fromMore(() => setStatus('active'))}
            />
          ) : (
            <ListRow
              title={t('coach.records.more.active')}
              titleLines={0}
              leading={<IconTile icon="play-outline" />}
              chevron={false}
              compact
              onPress={() => fromMore(() => setStatus('active'))}
            />
          )}
          {archived ? null : (
            <ListRow
              title={t('coach.records.more.archive')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="archive-outline" color={Colors.danger} />}
              chevron={false}
              compact
              last
              onPress={() => fromMore(archive)}
            />
          )}
        </Group>
        {linked && client.user_id ? (
          // Reporting the person behind the record, to Voltrix (only for someone with a Voltrix account).
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={t('coach.records.more.report', { first: client.first_name })}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="flag-outline" color={Colors.danger} />}
              chevron={false}
              compact
              last
              onPress={() => fromMore(() => setReporting(true))}
              testID="more-report"
            />
          </Group>
        ) : null}
      </Sheet>

      <ReportSheet
        target={reporting && client.user_id ? { kind: 'person', id: client.user_id, name: fullName(client) } : null}
        onClose={() => setReporting(false)}
      />

      <PriceSheet
        client={client}
        visible={pricing}
        onClose={() => {
          setPricing(false);
          if (params.sheet) router.setParams({ sheet: undefined });
        }}
        onSaved={(cents) => {
          setClient((c) => (c ? { ...c, session_price_cents: cents } : c));
          load();
        }}
      />

      <SellPackSheet
        clientId={selling ? client.id : null}
        first={client.first_name}
        clientPriceCents={client.session_price_cents}
        onClose={() => setSelling(false)}
        onSold={load}
      />

      <InviteSheet
        client={
          inviting && canInvite
            ? {
                id: client.id,
                first_name: client.first_name,
                email: client.email,
                phone: client.phone,
                app_status: status,
              }
            : null
        }
        added={inviting === 'added'}
        onClose={closeInvite}
        onShared={load}
        onConnected={load}
      />
    </>
  );
}

// The page's shape while it loads: the photo, the name, the tabs and a few rows.
function ClientSkeleton() {
  return (
    <View style={styles.skeleton} accessibilityLabel={t('coach.records.loading')} accessibilityRole="progressbar">
      <View style={styles.profile}>
        <Skeleton width={96} height={96} radius={48} />
        <Skeleton width={200} height={28} />
        <Skeleton width={120} height={22} radius={11} />
      </View>
      <Skeleton height={36} radius={Radius.medium} />
      <Group>
        <SkeletonRows count={3} />
      </Group>
    </View>
  );
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  // Wide window: the person (340) beside the chosen tab.
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  side: {
    width: 340,
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  sections: {
    gap: Spacing.section,
  },
  hidden: {
    display: 'none',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // The web header has no inset of its own at its end; the phones' headers do.
  headerMore: {
    marginEnd: Platform.OS === 'web' ? Spacing.tight : 0,
  },
  profile: {
    alignItems: 'center',
    gap: Spacing.tight,
    paddingTop: Spacing.two,
  },
  names: {
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  skeleton: {
    gap: Spacing.section,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
  },
}));
