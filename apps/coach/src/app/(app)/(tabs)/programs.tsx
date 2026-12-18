import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddToPlanSheet, type WorkoutChoice } from '@/components/add-to-plan-sheet';
import { Chips } from '@/components/chips';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  PageHeader,
  Segmented,
  SkeletonRows,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { daysPerWeek } from '@/lib/plan-dates';
import { duplicateWorkout } from '@/lib/programs';
import { readFailed } from '@/lib/rpc';
import { addFailure } from '@/lib/save-error';
import { useTabFresh } from '@/lib/screen-fresh';
import { dayKey } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { templateName, templateSubtitle, type Template } from '@/lib/templates';
import { removeUnusedVideos } from '@/lib/workout-videos';
import { libraryOnly, workoutSummary, type WorkoutExercise } from '@/lib/workouts';

type Tab = 'programs' | 'workouts' | 'templates';
const TABS: { value: Tab; label: string }[] = [
  {
    value: 'programs',
    get label() {
      return t('coach.programs.tab.segment.programs');
    },
  },
  {
    value: 'workouts',
    get label() {
      return t('coach.programs.tab.segment.workouts');
    },
  },
  {
    value: 'templates',
    get label() {
      return t('coach.programs.tab.segment.templates');
    },
  },
];
const TAB_KEY = 'voltrix-coach:programs-tab';

type Filter = 'program' | 'workout' | 'home';
const FILTERS: Record<Filter, string> = {
  get program() {
    return t('coach.programs.tab.filter.programs');
  },
  get workout() {
    return t('coach.programs.tab.filter.workouts');
  },
  get home() {
    return t('coach.programs.tab.filter.home');
  },
};

type ProgramRow = {
  id: string;
  name: string;
  weeks: number;
  template_id: string | null;
  program_slots: { weekdays: number[]; week_from: number; week_to: number | null }[];
};
type WorkoutRow = {
  id: string;
  name: string;
  video_path: string | null;
  workout_exercises: (Pick<WorkoutExercise, 'sets' | 'rest_seconds'> & { video_path: string | null })[] | null;
};
type Data = {
  programs: ProgramRow[];
  // Clients on each program now.
  onProgram: Map<string, number>;
  workouts: WorkoutRow[];
  templates: Template[];
};

function tabOf(value: string | undefined): Tab | null {
  return value === 'programs' || value === 'workouts' || value === 'templates' ? value : null;
}

// Programs (weeks of workouts), the trainer's own workouts, and the Voltrix templates to start from.
export default function Programs() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>(tabOf(params.tab) ?? 'programs');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter | null>(null);
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState<WorkoutRow | null>(null);
  const [lastMenu, setLastMenu] = useState<WorkoutRow | null>(null);
  if (menu && menu !== lastMenu) setLastMenu(menu);
  const [giving, setGiving] = useState<WorkoutChoice | null>(null);
  // What a menu does once it has slid away: an iPhone shows one sheet or alert at a time.
  const after = useRef<(() => void) | null>(null);
  const loads = useRef(0);
  const showSkeleton = useDelayed(300);

  // The segment last used on this device, unless the link names one.
  useEffect(() => {
    if (tabOf(params.tab)) return;
    let alive = true;
    (async () => {
      try {
        const saved = tabOf((await AsyncStorage.getItem(TAB_KEY)) ?? undefined);
        if (alive && saved) setTab(saved);
      } catch {
        // No saved segment.
      }
    })();
    return () => {
      alive = false;
    };
  }, [params.tab]);

  const [linked, setLinked] = useState(params.tab);
  if (params.tab !== linked) {
    setLinked(params.tab);
    const next = tabOf(params.tab);
    if (next) setTab(next);
  }

  function choose(next: Tab) {
    setTab(next);
    AsyncStorage.setItem(TAB_KEY, next).catch(() => {});
  }

  const load = useCallback(async () => {
    const id = ++loads.current;
    const [programs, assignments, workouts, templates] = await Promise.all([
      supabase
        .from('programs')
        .select('id, name, weeks, template_id, program_slots(weekdays, week_from, week_to)')
        .order('updated_at', { ascending: false }),
      supabase.from('plan_assignments').select('program_id, client_id').gte('ends_on', dayKey(new Date())),
      libraryOnly(
        supabase.from('workouts').select('id, name, video_path, workout_exercises(sets, rest_seconds, video_path)'),
      ).order('updated_at', { ascending: false }),
      supabase
        .from('voltrix_templates')
        .select('id, slug, kind, name, summary, level, equipment, weeks, days_per_week, minutes, position')
        .order('position'),
    ]);
    if (id !== loads.current) return false;
    // A failed read is a failure: what was shown stays, never "No programs yet". An older database has no programs,
    // templates or programs on plans yet (no such table): those parts are just empty.
    if (workouts.error || readFailed(programs.error) || readFailed(templates.error) || readFailed(assignments.error)) {
      setFailed(true);
      return false;
    }
    const clients = new Map<string, Set<string>>();
    for (const a of (assignments.data ?? []) as { program_id: string | null; client_id: string }[]) {
      if (!a.program_id) continue;
      clients.set(a.program_id, (clients.get(a.program_id) ?? new Set()).add(a.client_id));
    }
    setFailed(false);
    setData({
      programs: (programs.data ?? []) as ProgramRow[],
      onProgram: new Map([...clients].map(([k, v]) => [k, v.size])),
      workouts: (workouts.data ?? []) as unknown as WorkoutRow[],
      templates: (templates.data ?? []) as Template[],
    });
    return true;
  }, []);

  // Loads when the tab shows, when the app comes back and when the live connection comes back, but only when older
  // than 30 seconds; something the trainer changed elsewhere loads it the next time it shows (lib/screen-fresh.ts).
  // Clients on a program change with links.
  const { reload, changed, changedElsewhere } = useTabFresh(load, { maxAge: 30, kinds: ['link'] });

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

  function fromMenu(action: () => void) {
    setMenu(null);
    if (Platform.OS === 'android') action();
    else after.current = action;
  }

  async function duplicate(w: WorkoutRow) {
    setMenu(null);
    try {
      const id = await duplicateWorkout(w.id);
      haptic.success();
      toast(t('coach.programs.copied'), {
        action: { label: t('coach.programs.view'), onPress: () => router.push({ pathname: '/workouts/[id]', params: { id } }) },
      });
      changed();
    } catch (e) {
      haptic.warning();
      toast(await addFailure(e));
    }
  }

  async function remove(w: WorkoutRow) {
    const ok = await confirm(
      t('coach.programs.tab.deleteWorkout.title', { name: w.name }),
      t('coach.programs.tab.deleteWorkout.message'),
      t('coach.programs.delete'),
    );
    if (!ok) return;
    const { error } = await supabase.from('workouts').delete().eq('id', w.id);
    if (error) {
      haptic.warning();
      return toast(plainError(error, t('coach.programs.deleteFailed')));
    }
    await removeUnusedVideos([w.video_path, ...(w.workout_exercises ?? []).map((e) => e.video_path)]);
    toast(t('coach.programs.deleted', { name: w.name }));
    changed();
  }

  const templates = (data?.templates ?? []).filter((t) =>
    !filter ? true : filter === 'home' ? t.equipment === 'home' : t.kind === filter,
  );
  const shownMenu = menu ?? lastMenu;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />
        }>
        <View style={{ gap: Spacing.gutter }}>
          <PageHeader
            title={t('coach.programs.tab.title')}
            actions={
              <IconButton
                variant="tonal"
                icon="add"
                label={t('coach.programs.tab.add')}
                onPress={() => setAdding(true)}
                testID="programs-add"
              />
            }
          />
          <Segmented options={TABS} value={tab} onChange={choose} testID="programs-tabs" />
        </View>

        {failed ? (
          <Notice
            tone="danger"
            action={{ label: t('coach.programs.tryAgain'), onPress: retry, loading: retrying, testID: 'programs-retry' }}>
            {data ? t('coach.programs.tab.refreshFailed') : t('coach.programs.tab.loadFailed')}
          </Notice>
        ) : null}

        {!data ? (
          showSkeleton && !failed ? (
            <Group>
              <SkeletonRows count={4} />
            </Group>
          ) : null
        ) : tab === 'programs' ? (
          data.programs.length ? (
            <View style={{ gap: Spacing.tight }}>
              <Text variant="label" tone="secondary" accessibilityRole="header">
                {t('coach.programs.tab.yourPrograms')}
              </Text>
              <Group>
                {data.programs.map((p, i) => {
                  const days = daysPerWeek(p.program_slots ?? [], p.weeks);
                  const clients = data.onProgram.get(p.id) ?? 0;
                  const template = p.template_id ? 'yes' : 'no';
                  const extra = t('coach.programs.tab.programExtra', { clients, template }) || null;
                  return (
                    <ListRow
                      key={p.id}
                      title={p.name}
                      titleLines={0}
                      subtitleLines={0}
                      subtitle={
                        <View style={{ gap: 2 }}>
                          <Text variant="footnote" tone="secondary">
                            {t('coach.programs.length', { weeks: p.weeks, days })}
                          </Text>
                          {extra ? (
                            <Text variant="footnote" tone="tertiary">
                              {extra}
                            </Text>
                          ) : null}
                        </View>
                      }
                      leading={<IconTile icon="layers-outline" />}
                      onPress={() => router.push({ pathname: '/programs/[id]', params: { id: p.id } })}
                      accessibilityLabel={t('coach.programs.tab.programSpoken', {
                        name: p.name,
                        weeks: p.weeks,
                        days,
                        clients,
                        template,
                      })}
                      testID={`program-row-${p.id}`}
                      last={i === data.programs.length - 1}
                    />
                  );
                })}
              </Group>
            </View>
          ) : (
            <EmptyState
              icon="layers-outline"
              title={t('coach.programs.tab.noPrograms.title')}
              message={t('coach.programs.tab.noPrograms.message')}
              action={<Button title={t('coach.programs.tab.noPrograms.browse')} onPress={() => choose('templates')} />}
            />
          )
        ) : tab === 'workouts' ? (
          <View style={{ gap: Spacing.section }}>
            <Group>
              <ListRow
                title={t('coach.programs.tab.library.title')}
                titleLines={0}
                subtitle={t('coach.programs.tab.library.subtitle')}
                subtitleLines={0}
                leading={<IconTile icon="library-outline" />}
                onPress={() => router.push('/exercises')}
                last
              />
            </Group>
            {data.workouts.length ? (
              <View style={{ gap: Spacing.tight }}>
                <Text variant="label" tone="secondary" accessibilityRole="header">
                  {t('coach.programs.tab.yourWorkouts')}
                </Text>
                <Group>
                  {data.workouts.map((w, i) => (
                    <View key={w.id}>
                      <ListRow
                        title={w.name}
                        titleLines={0}
                        subtitleLines={0}
                        subtitle={workoutSummary(w.workout_exercises ?? [])}
                        leading={<IconTile icon="barbell-outline" />}
                        trailing={<View style={styles.room} />}
                        chevron={false}
                        onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: w.id } })}
                        last={i === data.workouts.length - 1}
                      />
                      <View style={styles.menu} pointerEvents="box-none">
                        <IconButton
                          icon="ellipsis-horizontal"
                          tone="secondary"
                          label={t('coach.programs.moreFor', { name: w.name })}
                          onPress={() => setMenu(w)}
                          testID={`workout-more-${w.id}`}
                        />
                      </View>
                    </View>
                  ))}
                </Group>
              </View>
            ) : (
              <EmptyState
                icon="barbell-outline"
                title={t('coach.programs.tab.noWorkouts.title')}
                message={t('coach.programs.tab.noWorkouts.message')}
                action={<Button title={t('coach.programs.tab.noWorkouts.build')} onPress={() => router.push('/workouts/new')} />}
              />
            )}
          </View>
        ) : (
          <View style={{ gap: Spacing.tight }}>
            <Chips
              options={FILTERS}
              value={filter}
              onChange={setFilter}
              all={t('coach.programs.tab.filter.all')}
              testIDPrefix="templates-filter-"
            />
            {templates.length ? (
              <Group>
                {templates.map((tpl, i) => (
                  <ListRow
                    key={tpl.id}
                    title={templateName(tpl)}
                    subtitle={templateSubtitle(tpl)}
                    subtitleLines={0}
                    leading={<IconTile icon={tpl.kind === 'program' ? 'layers-outline' : 'barbell-outline'} />}
                    onPress={() => router.push({ pathname: '/templates/[slug]', params: { slug: tpl.slug } })}
                    testID={`template-row-${tpl.slug}`}
                    last={i === templates.length - 1}
                  />
                ))}
              </Group>
            ) : (
              <EmptyState
                compact
                icon="albums-outline"
                title={t('coach.programs.tab.noTemplates.title')}
                message={t('coach.programs.tab.noTemplates.message')}
              />
            )}
          </View>
        )}
      </ScrollView>

      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('coach.programs.tab.addSheet.title')}>
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('coach.programs.tab.addSheet.program')}
            titleLines={0}
            subtitle={t('coach.programs.tab.addSheet.programSubtitle')}
            subtitleLines={0}
            leading={<IconTile icon="layers-outline" />}
            onPress={() => {
              setAdding(false);
              router.push('/programs/new');
            }}
          />
          <ListRow
            title={t('coach.programs.tab.addSheet.workout')}
            titleLines={0}
            subtitle={t('coach.programs.tab.addSheet.workoutSubtitle')}
            subtitleLines={0}
            leading={<IconTile icon="barbell-outline" />}
            onPress={() => {
              setAdding(false);
              router.push('/workouts/new');
            }}
          />
          <ListRow
            title={t('coach.programs.tab.addSheet.template')}
            titleLines={0}
            subtitle={t('coach.programs.tab.addSheet.templateSubtitle')}
            subtitleLines={0}
            leading={<IconTile icon="albums-outline" />}
            onPress={() => {
              setAdding(false);
              choose('templates');
            }}
            last
          />
        </Group>
      </Sheet>

      <Sheet
        visible={!!menu}
        onClose={() => setMenu(null)}
        onClosed={() => {
          const action = after.current;
          after.current = null;
          action?.();
        }}
        title={shownMenu?.name}>
        {shownMenu ? (
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={t('coach.programs.giveToClient')}
              titleLines={0}
              subtitle={t('coach.programs.giveToClientSubtitle')}
              subtitleLines={0}
              leading={<IconTile icon="person-add-outline" />}
              testID="workout-menu-give"
              onPress={() => {
                const w = shownMenu;
                fromMenu(() => setGiving({ id: w.id, name: w.name }));
              }}
            />
            <ListRow
              title={t('coach.programs.duplicate')}
              titleLines={0}
              leading={<IconTile icon="copy-outline" />}
              chevron={false}
              testID="workout-menu-duplicate"
              onPress={() => duplicate(shownMenu)}
            />
            <ListRow
              title={t('coach.programs.delete')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="trash-outline" color={Colors.danger} />}
              chevron={false}
              testID="workout-menu-delete"
              onPress={() => {
                const w = shownMenu;
                fromMenu(() => remove(w));
              }}
              last
            />
          </Group>
        ) : null}
      </Sheet>

      <AddToPlanSheet
        visible={!!giving}
        onClose={() => {
          setGiving(null);
          // A workout given to a client changes their plan, which Home's Needs you reads.
          changedElsewhere();
        }}
        workout={giving}
      />
    </SafeAreaView>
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
  room: {
    width: 44,
    height: 44,
  },
  menu: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    end: Spacing.gutter,
    justifyContent: 'center',
  },
}));
