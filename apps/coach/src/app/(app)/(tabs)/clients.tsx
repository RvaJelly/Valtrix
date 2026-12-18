import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppStatusLabel } from '@/components/app-status';
import { Avatar } from '@/components/avatar';
import { RowWithAction } from '@/components/row-action';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  groupedItem,
  IconButton,
  ListRow,
  Notice,
  PageHeader,
  SearchField,
  Section,
  SkeletonRows,
  StatusPill,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useChatEvents } from '@/lib/chat-live';
import { CLIENT_COLUMNS, fullName, shownStatusOf, STATUS_LABELS, type Client } from '@/lib/clients';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { useTabFresh } from '@/lib/screen-fresh';
import { supabase } from '@/lib/supabase';

const addClient = () => router.push('/clients/new');

export default function Clients() {
  const toast = useToast();
  const [all, setAll] = useState<Client[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  // The archived clients, at the end of the list, open on demand (a search shows the ones it finds).
  const [showArchived, setShowArchived] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const showSkeleton = useDelayed(300);

  // Answers whether the list loaded.
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('clients').select(CLIENT_COLUMNS).order('first_name');
    if (error) {
      setError(plainError(error));
      return false;
    }
    setError(null);
    setAll(data as Client[]);
    return true;
  }, []);

  // The list loads when the tab shows, when the app comes back and when the live connection comes back, but only
  // when it is older than 30 seconds or an invite or link changed meanwhile; something the trainer changed
  // elsewhere, or a client accepting while another tab showed, loads it the next time it shows
  // (lib/screen-fresh.ts).
  const { reload, update, changed } = useTabFresh(load, { maxAge: 30, kinds: ['link'] });

  const clients = useMemo(() => all?.filter((c) => c.status !== 'archived') ?? null, [all]);
  const archived = useMemo(() => all?.filter((c) => c.status === 'archived') ?? [], [all]);

  async function restore(client: Client) {
    setRestoring(client.id);
    const { error } = await supabase.from('clients').update({ status: 'active' }).eq('id', client.id);
    setRestoring(null);
    if (error) return toast(plainError(error));
    haptic.success();
    toast(t('coach.clients.tab.restored', { name: client.first_name }));
    changed();
  }

  // A client accepted, declined or left: their state changes here straight away while the tab shows.
  useChatEvents((event) => {
    if (event.type === 'link') update();
  });

  async function refresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  const term = search.trim().toLowerCase();
  const matches = useCallback((c: Client) => `${fullName(c)} ${c.email ?? ''}`.toLowerCase().includes(term), [term]);
  const visible = useMemo(() => (!clients || !term ? clients : clients.filter(matches)), [clients, term, matches]);
  const archivedShown = term ? archived.filter(matches) : showArchived ? archived : [];

  // The count lives in the search box's hint once the list is here.
  let searchHint = t('coach.clients.tab.searchLoading');
  if (clients) searchHint = t('coach.clients.tab.search', { count: clients.length });

  const add = <IconButton variant="tonal" icon="add" label={t('coach.clients.tab.add')} onPress={addClient} />;

  if (clients && clients.length === 0 && archived.length === 0) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView contentContainerStyle={styles.list}>
          {/* The empty state's button is the one way to add a client here. */}
          <PageHeader title={t('coach.clients.tab.title')} />
          <EmptyState
            icon="people-outline"
            title={t('coach.clients.tab.empty.title')}
            message={t('coach.clients.tab.empty.message')}
            action={<Button title={t('coach.clients.tab.add')} onPress={addClient} />}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const rows = visible ?? [];
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <PageHeader title={t('coach.clients.tab.title')} actions={add} />
            {/* The count lives in the search box, so the header doesn't move when the list arrives. */}
            <SearchField
              value={search}
              onChangeText={setSearch}
              placeholder={searchHint}
              style={styles.search}
            />
            {error ? <Notice tone="danger">{error}</Notice> : null}
            {!clients && !error && showSkeleton ? <SkeletonRows count={6} avatar /> : null}
          </View>
        }
        ListEmptyComponent={
          clients && (term ? !archivedShown.length : !clients.length) ? (
            <Text variant="footnote" tone="secondary" style={{ textAlign: 'center', marginTop: Spacing.four }}>
              {term ? t('coach.clients.tab.noMatch', { term: search.trim() }) : t('coach.clients.tab.noneActive')}
            </Text>
          ) : null
        }
        ListFooterComponent={
          archived.length ? (
            <Section
              title={t('coach.clients.tab.archived.title', { shown: term ? 'search' : 'count', count: archived.length })}
              action={
                term
                  ? undefined
                  : {
                      label: showArchived ? t('coach.clients.tab.archived.hide') : t('coach.clients.tab.archived.show'),
                      onPress: () => setShowArchived((v) => !v),
                      accessibilityLabel: showArchived
                        ? t('coach.clients.tab.archived.hideSpoken')
                        : t('coach.clients.tab.archived.showSpoken', { count: archived.length }),
                      testID: 'clients-archived',
                    }
              }
              style={styles.archived}>
              {archivedShown.length ? (
                <View testID="clients-archived-list">
                  {archivedShown.map((item, index) => (
                    <View key={item.id} style={groupedItem(index, archivedShown.length)}>
                      <RowWithAction
                        title={fullName(item)}
                        titleLines={0}
                        subtitle={item.goal || t('coach.clients.tab.archived.noGoal')}
                        subtitleLines={0}
                        leading={<Avatar name={fullName(item)} size={44} />}
                        action={
                          <Button
                            title={t('coach.clients.tab.restore')}
                            variant="secondary"
                            size="small"
                            loading={restoring === item.id}
                            onPress={() => restore(item)}
                            accessibilityLabel={t('coach.clients.tab.restoreSpoken', { name: fullName(item) })}
                            testID={`restore-${item.id}`}
                          />
                        }
                        onPress={() => router.push({ pathname: '/clients/[id]', params: { id: item.id } })}
                        accessibilityLabel={t('coach.clients.tab.archived.spoken', { name: fullName(item) })}
                        last={index === archivedShown.length - 1}
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </Section>
          ) : null
        }
        renderItem={({ item, index }) => {
          const app = shownStatusOf(item);
          const paused = item.status !== 'active';
          // Where the client is, as a code: the spoken label says it in the words of its label.
          const status = paused
            ? item.status === 'archived'
              ? 'archived'
              : 'paused'
            : app === 'joined'
              ? 'none'
              : app === 'not_on_app'
                ? 'notOnApp'
                : app === 'gone'
                  ? 'left'
                  : app;
          // The email belongs on the client's page; here a missing goal says so, as on Home.
          const goal = item.goal;
          return (
            <View style={groupedItem(index, rows.length)}>
              {/* The name and the goal wrap rather than being cut short, beside the status. */}
              <ListRow
                title={fullName(item)}
                titleLines={0}
                subtitle={
                  <Text variant="footnote" tone={goal ? 'secondary' : 'tertiary'}>
                    {goal || t('coach.clients.tab.noGoal')}
                  </Text>
                }
                leading={<Avatar name={fullName(item)} size={44} />}
                status={
                  paused ? (
                    <StatusPill tone="neutral" label={STATUS_LABELS[item.status]} />
                  ) : app !== 'joined' ? (
                    <AppStatusLabel status={app} short />
                  ) : null
                }
                onPress={() => router.push({ pathname: '/clients/[id]', params: { id: item.id } })}
                accessibilityLabel={t('coach.clients.tab.rowSpoken', {
                  name: fullName(item),
                  goal: goal ? 'set' : 'none',
                  goalText: goal ?? '',
                  status,
                })}
                last={index === rows.length - 1}
              />
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  list: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.tight,
    paddingBottom: Spacing.hero,
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  search: {
    marginTop: Spacing.two,
  },
  archived: {
    marginTop: Spacing.section,
  },
}));
