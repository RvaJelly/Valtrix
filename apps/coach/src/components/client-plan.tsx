import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { AddToPlanSheet } from '@/components/add-to-plan-sheet';
import { DaysForm } from '@/components/days-form';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  ProgressBar,
  SkeletonRows,
  StatusPill,
  Text,
  TextField,
  useDelayed,
} from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useChatEvents } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { addDaysTo, daysBetween, mondayOf, programWeek, runsOn, timesThisWeek } from '@/lib/plan-dates';
import { PLAN_COLUMNS, WEEKDAYS, weekProgress, type PlanItem } from '@/lib/plans';
import { ASSIGNMENT_COLUMNS, NAME_MAX, saveAsProgram, type PlanAssignment } from '@/lib/programs';
import { readFailed } from '@/lib/rpc';
import { addFailure } from '@/lib/save-error';
import { useStackFresh } from '@/lib/screen-fresh';
import { dayKey, fromDayKey } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';

type PlanClient = { id: string; first_name: string; last_name: string | null };

type SheetState =
  | { kind: 'more'; a: PlanAssignment }
  | { kind: 'end'; a: PlanAssignment }
  | { kind: 'rename'; a: PlanAssignment }
  | { kind: 'save'; a: PlanAssignment }
  | { kind: 'past' }
  | { kind: 'row'; item: PlanItem }
  | { kind: 'days'; item: PlanItem };

const WEEKS_BACK = 8;
const WEEKS_AHEAD = 52;

// The first and last days of the week starting `monday`, for plan.weekTitle and plan.weekNote: "12 – 18 Oct" in one
// month, "28 Sep – 4 Oct" across two.
function weekArgs(monday: string) {
  const from = fromDayKey(monday);
  const to = fromDayKey(addDaysTo(monday, 6));
  const same: 'yes' | 'no' = from.getMonth() === to.getMonth() ? 'yes' : 'no';
  return { from, to, fromDay: from.getDate(), same };
}

// A client's plan on their page: the programs on it as cards, then the plan a week at a time
// (each day's workouts, then any-day ones), and Add to plan.
export function ClientPlan({
  client,
  linked,
  onInvite,
}: {
  client: PlanClient;
  linked: boolean;
  // Not linked: the notice offers the invite.
  onInvite?: () => void;
}) {
  const toast = useToast();
  const [items, setItems] = useState<PlanItem[] | null>(null);
  const [assignments, setAssignments] = useState<PlanAssignment[]>([]);
  // Days ticked in the shown week, by plan row.
  const [ticks, setTicks] = useState<Map<string, string[]>>(new Map());
  // The Monday of the week the ticks are for: another week's ticks say nothing about this one.
  const [ticksWeek, setTicksWeek] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  // The last load failed: what was shown stays, with Try again.
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [lastSheet, setLastSheet] = useState<SheetState | null>(null);
  if (sheet && sheet !== lastSheet) setLastSheet(sheet);
  const [adding, setAdding] = useState(false);
  // What a menu does once it has slid away: an iPhone shows one sheet or alert at a time.
  const after = useRef<(() => void) | null>(null);
  const loads = useRef(0);
  const showSkeleton = useDelayed(300);

  const today = dayKey(new Date());
  const thisMonday = mondayOf(today);
  const monday = addDaysTo(thisMonday, offset * 7);

  // Answers false when it failed, so the next chance tries again.
  const loadPlan = useCallback(async () => {
    const id = ++loads.current;
    const week = addDaysTo(mondayOf(dayKey(new Date())), offset * 7);
    const [plan, programs] = await Promise.all([
      supabase.from('plan_items').select(PLAN_COLUMNS).eq('client_id', client.id).order('position').order('created_at'),
      supabase.from('plan_assignments').select(ASSIGNMENT_COLUMNS).eq('client_id', client.id).order('starts_on'),
    ]);
    if (id !== loads.current) return true;
    // A failed read is a failure, never "no programs". An older database has no programs on plans (no such table).
    if (plan.error || readFailed(programs.error)) {
      setFailed(true);
      return false;
    }
    const list = (plan.data ?? []) as unknown as PlanItem[];
    const done = list.length
      ? await supabase
          .from('plan_completions')
          .select('plan_item_id, done_on')
          .in(
            'plan_item_id',
            list.map((i) => i.id),
          )
          .gte('done_on', week)
          .lte('done_on', addDaysTo(week, 6))
      : { data: [], error: null };
    if (id !== loads.current) return true;
    // Without the ticks every workout would read as not done.
    if (done.error) {
      setFailed(true);
      return false;
    }
    const byItem = new Map<string, string[]>();
    for (const row of (done.data ?? []) as { plan_item_id: string; done_on: string }[]) {
      byItem.set(row.plan_item_id, [...(byItem.get(row.plan_item_id) ?? []), row.done_on]);
    }
    setFailed(false);
    setItems(list);
    setAssignments((programs.data ?? []) as PlanAssignment[]);
    setTicks(byItem);
    setTicksWeek(week);
    return true;
  }, [client.id, offset]);

  // Loads when the page shows (again after a screen on top of it), and by the shared rule (lib/screen-fresh.ts).
  const { reload: load, update } = useStackFresh(loadPlan, { maxAge: 30, kinds: ['progress'], key: client.id });
  // Another week: it loads at once.
  const shownOffset = useRef(offset);
  useEffect(() => {
    if (shownOffset.current === offset) return;
    shownOffset.current = offset;
    update();
  }, [offset, update]);
  useChatEvents((event) => {
    if (event.type === 'progress' && event.client_id === client.id && event.kind === 'workout') update();
  });

  function openAfter(action: () => void) {
    setSheet(null);
    if (Platform.OS === 'android') action();
    else after.current = action;
  }

  function move(by: number) {
    haptic.select();
    setOffset((o) => Math.max(-WEEKS_BACK, Math.min(WEEKS_AHEAD, o + by)));
  }

  const ends = new Map(assignments.map((a) => [a.id, a.ends_on]));
  const endOf = (item: PlanItem) => (item.assignment_id ? ends.get(item.assignment_id) : null);
  const current = assignments.filter((a) => a.ends_on >= today);
  const past = assignments.filter((a) => a.ends_on < today);
  const singles = (items ?? []).filter((i) => !i.assignment_id);
  const thisWeek = (items ?? []).filter((i) => timesThisWeek(i, monday, endOf(i)) > 0);
  const ticksKnown = ticksWeek === monday;
  const progress = items && offset === 0 && ticksKnown ? weekProgress(thisWeek, ticks, monday, ends) : null;

  // Each day's workouts, then the any-day ones.
  const days = WEEKDAYS.map((d) => {
    const day = addDaysTo(monday, d.day - 1);
    return {
      key: String(d.day),
      label: d.long,
      day,
      rows: thisWeek.filter((i) => i.weekdays.includes(d.day) && runsOn(i, day, endOf(i))),
    };
  }).filter((d) => d.rows.length);
  const anyDay = thisWeek.filter((i) => !i.weekdays.length);

  async function rename(a: PlanAssignment, name: string) {
    const { error } = await supabase.from('plan_assignments').update({ name }).eq('id', a.id);
    if (error) return plainError(error, t('coach.records.plan.renameFailed'));
    haptic.success();
    setAssignments((list) => list.map((x) => (x.id === a.id ? { ...x, name } : x)));
    setSheet(null);
    toast(t('coach.records.plan.renamed'));
    return null;
  }

  async function saveTemplate(a: PlanAssignment, name: string) {
    try {
      const id = await saveAsProgram(a.id, name);
      haptic.success();
      setSheet(null);
      toast(t('coach.records.plan.savedTemplate'), {
        action: {
          label: t('coach.records.plan.view'),
          onPress: () => router.push({ pathname: '/programs/[id]', params: { id } }),
        },
      });
      return null;
    } catch (e) {
      return addFailure(e);
    }
  }

  async function endProgram(a: PlanAssignment, on: string) {
    const ok = await confirm(
      t('coach.records.plan.end.title', { program: a.name, first: client.first_name }),
      t('coach.records.plan.end.message', { first: client.first_name }),
      t('coach.records.plan.endProgram'),
    );
    if (!ok) return;
    const { error } = await supabase.from('plan_assignments').update({ ends_on: on }).eq('id', a.id);
    if (error) {
      haptic.warning();
      return toast(plainError(error, t('coach.records.plan.end.failed')));
    }
    toast(t('coach.records.plan.end.done', { program: a.name, day: fromDayKey(on) }));
    load();
  }

  async function takeOff(a: PlanAssignment) {
    const ok = await confirm(
      t('coach.records.plan.takeOff.title', { program: a.name, first: client.first_name }),
      t('coach.records.plan.takeOff.message', { first: client.first_name }),
      t('coach.records.plan.takeOff.confirm'),
    );
    if (!ok) return;
    const { error } = await supabase.from('plan_assignments').delete().eq('id', a.id);
    if (error) {
      haptic.warning();
      return toast(plainError(error, t('coach.records.plan.takeOff.failed')));
    }
    toast(t('coach.records.plan.takeOff.done', { program: a.name }));
    load();
  }

  async function saveDays(item: PlanItem, weekdays: number[], note: string | null) {
    const { error } = await supabase.from('plan_items').update({ weekdays, note }).eq('id', item.id);
    if (error) return plainError(error);
    haptic.success();
    setItems((list) => list?.map((i) => (i.id === item.id ? { ...i, weekdays, note } : i)) ?? null);
    setSheet(null);
    return null;
  }

  async function remove(item: PlanItem) {
    const name = item.workouts?.name ?? '';
    const named = item.workouts?.name ? 'yes' : 'no';
    const ok = await confirm(
      t('coach.records.plan.remove.title', { named, name, first: client.first_name }),
      t('coach.records.plan.remove.message'),
      t('coach.records.plan.remove.confirm'),
    );
    if (!ok) return;
    const { error } = await supabase.from('plan_items').delete().eq('id', item.id);
    if (error) {
      haptic.warning();
      return toast(plainError(error, t('coach.records.plan.remove.failed')));
    }
    // The client's own copy goes too when nothing else on the plan uses it. Its video files stay:
    // a copy shares them with the workout it came from.
    const used = (items ?? []).some((i) => i.id !== item.id && i.workout_id === item.workout_id);
    if (item.workouts?.client_id === client.id && !used) {
      await supabase.from('workouts').delete().eq('id', item.workout_id);
    }
    setItems((list) => list?.filter((i) => i.id !== item.id) ?? null);
    toast(t('coach.records.plan.remove.done', { named, name }));
  }

  // Swaps two single workouts, then numbers the singles in their new order.
  async function reorder(item: PlanItem, by: -1 | 1) {
    const index = singles.findIndex((i) => i.id === item.id);
    const other = index + by;
    if (index < 0 || other < 0 || other >= singles.length) return;
    haptic.select();
    const swapped = [...singles];
    swapped[index] = singles[other];
    swapped[other] = singles[index];
    const results = await Promise.all(
      swapped.map((i, position) =>
        i.position === position ? null : supabase.from('plan_items').update({ position }).eq('id', i.id),
      ),
    );
    const failed = results.find((r) => r?.error);
    if (failed?.error) toast(plainError(failed.error, t('coach.records.plan.moveFailed')));
    load();
  }

  const shown = sheet ?? lastSheet;
  const empty = !!items && items.length === 0 && current.length === 0;

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }
  const failedNotice = failed ? (
    <View testID="client-plan-failed">
      <Notice
        tone="danger"
        action={{ label: t('coach.records.tryAgain'), onPress: retry, loading: retrying, testID: 'client-plan-retry' }}>
        {/* With the plan still shown, a refresh failed: what is shown is the last plan that loaded. */}
        {t('coach.records.plan.failed', { first: client.first_name, shown: items ? 'yes' : 'no' })}
      </Notice>
    </View>
  ) : null;

  if (!items) {
    return (
      <View style={{ gap: Spacing.tight }}>
        {failedNotice}
        {!failed && showSkeleton ? (
          <Group>
            <SkeletonRows count={3} />
          </Group>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ gap: Spacing.section }}>
      {!linked ? (
        <Notice action={onInvite ? { label: t('coach.records.plan.invite'), onPress: onInvite } : undefined}>
          {t('coach.records.plan.notLinked', { first: client.first_name })}
        </Notice>
      ) : null}
      {failedNotice}

      {empty ? (
        <EmptyState
          icon="barbell-outline"
          title={t('coach.records.plan.empty.title')}
          message={t('coach.records.plan.empty.message', { first: client.first_name })}
          action={
            <Button title={t('coach.records.plan.addToPlan')} onPress={() => setAdding(true)} testID="plan-add" />
          }
        />
      ) : (
        <>
          {current.length ? (
            <View style={{ gap: Spacing.tight }}>
              {current.map((a) => (
                <ProgramCard
                  key={a.id}
                  a={a}
                  today={today}
                  onSave={() => setSheet({ kind: 'save', a })}
                  onMore={() => setSheet({ kind: 'more', a })}
                />
              ))}
            </View>
          ) : null}

          <View style={{ gap: Spacing.tight }}>
            <View style={styles.week}>
              <IconButton
                icon="chevron-back"
                label={t('coach.records.plan.prevWeek')}
                onPress={() => move(-1)}
                disabled={offset <= -WEEKS_BACK}
                testID="plan-week-prev"
              />
              <Text variant="headline" style={[Tabular, styles.weekLabel]} accessibilityRole="header">
                {t('coach.records.plan.weekTitle', { which: offset === 0 ? 'this' : 'week', ...weekArgs(monday) })}
              </Text>
              <IconButton
                icon="chevron-forward"
                label={t('coach.records.plan.nextWeek')}
                onPress={() => move(1)}
                disabled={offset >= WEEKS_AHEAD}
                testID="plan-week-next"
              />
            </View>
            <Text variant="footnote" tone="secondary" style={[Tabular, { textAlign: 'center' }]}>
              {t('coach.records.plan.weekNote', {
                which: offset === 0 ? 'this' : offset < 0 ? 'past' : 'ahead',
                ...weekArgs(monday),
                progress: linked && progress?.planned ? 'yes' : 'no',
                done: progress?.done ?? 0,
                planned: progress?.planned ?? 0,
              })}
            </Text>
          </View>

          {days.length || anyDay.length ? (
            <View style={{ gap: Spacing.four }}>
              {days.map((d) => (
                <View key={d.key} style={{ gap: Spacing.two }}>
                  <Text variant="label" tone="secondary" accessibilityRole="header">
                    {d.label}
                  </Text>
                  <Group>
                    {d.rows.map((item, i) => (
                      <PlanRow
                        key={item.id}
                        item={item}
                        done={linked && ticksKnown && !!ticks.get(item.id)?.includes(d.day)}
                        last={i === d.rows.length - 1}
                        onMenu={item.assignment_id ? undefined : () => setSheet({ kind: 'row', item })}
                      />
                    ))}
                  </Group>
                </View>
              ))}
              {anyDay.length ? (
                <View style={{ gap: Spacing.two }}>
                  <Text variant="label" tone="secondary" accessibilityRole="header">
                    {t('coach.records.plan.anyDay')}
                  </Text>
                  <Group>
                    {anyDay.map((item, i) => (
                      <PlanRow
                        key={item.id}
                        item={item}
                        done={linked && ticksKnown && !!ticks.get(item.id)?.length}
                        last={i === anyDay.length - 1}
                        onMenu={item.assignment_id ? undefined : () => setSheet({ kind: 'row', item })}
                      />
                    ))}
                  </Group>
                </View>
              ) : null}
            </View>
          ) : (
            <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
              {t('coach.records.plan.nothingThisWeek')}
            </Text>
          )}

          <Button title={t('coach.records.plan.addToPlan')} onPress={() => setAdding(true)} testID="plan-add" />
        </>
      )}

      {past.length ? (
        <Group>
          <ListRow
            title={t('coach.records.plan.pastPrograms', { count: past.length })}
            titleLines={0}
            leading={<IconTile icon="time-outline" />}
            onPress={() => setSheet({ kind: 'past' })}
            last
          />
        </Group>
      ) : null}

      <Sheet
        visible={!!sheet}
        onClose={() => setSheet(null)}
        onClosed={() => {
          const action = after.current;
          after.current = null;
          action?.();
        }}
        title={sheetTitle(shown, client.first_name)}>
        {shown?.kind === 'more' ? (
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={t('coach.records.plan.rename')}
              titleLines={0}
              leading={<IconTile icon="create-outline" />}
              chevron={false}
              compact
              onPress={() => setSheet({ kind: 'rename', a: shown.a })}
            />
            {shown.a.starts_on <= today ? (
              <ListRow
                title={t('coach.records.plan.endProgram')}
                titleLines={0}
                leading={<IconTile icon="stop-circle-outline" />}
                chevron={false}
                compact
                onPress={() => setSheet({ kind: 'end', a: shown.a })}
              />
            ) : null}
            <ListRow
              title={t('coach.records.plan.takeOffRow')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="trash-outline" color={Colors.danger} />}
              chevron={false}
              compact
              last
              onPress={() => openAfter(() => takeOff(shown.a))}
            />
          </Group>
        ) : null}
        {shown?.kind === 'end' ? (
          <Group style={{ backgroundColor: Colors.tint }}>
            {addDaysTo(thisMonday, 6) < shown.a.ends_on ? (
              <ListRow
                title={t('coach.records.plan.endAfterWeek', { day: fromDayKey(addDaysTo(thisMonday, 6)) })}
                titleLines={0}
                chevron={false}
                compact
                onPress={() => openAfter(() => endProgram(shown.a, addDaysTo(thisMonday, 6)))}
              />
            ) : null}
            <ListRow
              title={t('coach.records.plan.endToday')}
              titleLines={0}
              chevron={false}
              compact
              last
              onPress={() => openAfter(() => endProgram(shown.a, today))}
            />
          </Group>
        ) : null}
        {shown?.kind === 'rename' ? (
          <NameForm
            key={`rename-${shown.a.id}`}
            label={t('coach.records.plan.name')}
            start={shown.a.name}
            submitLabel={t('coach.records.plan.save')}
            onSubmit={(name) => rename(shown.a, name)}
          />
        ) : null}
        {shown?.kind === 'save' ? (
          <NameForm
            key={`save-${shown.a.id}`}
            label={t('coach.records.plan.programName')}
            start={t('coach.records.plan.templateName', { program: shown.a.name, first: client.first_name })}
            hint={t('coach.records.plan.templateHint', { first: client.first_name })}
            submitLabel={t('coach.records.plan.save')}
            onSubmit={(name) => saveTemplate(shown.a, name)}
          />
        ) : null}
        {shown?.kind === 'past' ? (
          <Group style={{ backgroundColor: Colors.tint }}>
            {past.map((a, i) => (
              <ListRow
                key={a.id}
                title={a.name}
                subtitle={t('coach.records.plan.pastDates', {
                  from: fromDayKey(a.starts_on),
                  to: fromDayKey(a.ends_on),
                })}
                subtitleLines={0}
                trailing={
                  <Button
                    title={t('coach.records.plan.saveTemplate')}
                    variant="secondary"
                    size="small"
                    onPress={() => setSheet({ kind: 'save', a })}
                  />
                }
                chevron={false}
                last={i === past.length - 1}
              />
            ))}
          </Group>
        ) : null}
        {shown?.kind === 'row' ? (
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={t('coach.records.plan.daysAndNote')}
              titleLines={0}
              leading={<IconTile icon="calendar-outline" />}
              chevron={false}
              compact
              onPress={() => setSheet({ kind: 'days', item: shown.item })}
            />
            {singles.length > 1 ? (
              <>
                <ListRow
                  title={t('coach.records.plan.moveUp')}
                  titleLines={0}
                  leading={<IconTile icon="arrow-up" />}
                  chevron={false}
                  compact
                  onPress={() => {
                    setSheet(null);
                    reorder(shown.item, -1);
                  }}
                />
                <ListRow
                  title={t('coach.records.plan.moveDown')}
                  titleLines={0}
                  leading={<IconTile icon="arrow-down" />}
                  chevron={false}
                  compact
                  onPress={() => {
                    setSheet(null);
                    reorder(shown.item, 1);
                  }}
                />
              </>
            ) : null}
            <ListRow
              title={t('coach.records.plan.removeRow')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="trash-outline" color={Colors.danger} />}
              chevron={false}
              compact
              last
              onPress={() => openAfter(() => remove(shown.item))}
            />
          </Group>
        ) : null}
        {shown?.kind === 'days' ? (
          <DaysForm
            key={shown.item.id}
            days={shown.item.weekdays}
            note={shown.item.note}
            clientName={client.first_name}
            submitLabel={t('coach.records.plan.save')}
            onSubmit={(weekdays, note) => saveDays(shown.item, weekdays, note)}
            backLabel={t('shared.blocks.cancel')}
            onBack={() => setSheet(null)}
          />
        ) : null}
      </Sheet>

      <AddToPlanSheet
        visible={adding}
        onClose={() => setAdding(false)}
        client={{ id: client.id, first_name: client.first_name, last_name: client.last_name }}
        onAdded={load}
      />
    </View>
  );
}

function sheetTitle(sheet: SheetState | null, first: string) {
  switch (sheet?.kind) {
    case 'more':
      return sheet.a.name;
    case 'end':
      return t('coach.records.plan.endTitle', { program: sheet.a.name });
    case 'rename':
      return t('coach.records.plan.rename');
    case 'save':
      return t('coach.records.plan.saveTemplate');
    case 'past':
      return t('coach.records.plan.pastTitle');
    case 'row':
    case 'days':
      return sheet.item.workouts?.name ?? t('coach.records.plan.workout');
    default:
      return t('coach.records.plan.sheetTitle', { first });
  }
}

// A program on the plan: where it is, a bar of the weeks gone, Save as template and More.
function ProgramCard({
  a,
  today,
  onSave,
  onMore,
}: {
  a: PlanAssignment;
  today: string;
  onSave: () => void;
  onMore: () => void;
}) {
  const where = programWeek(a, today);
  const line = t('coach.records.plan.programLine', {
    where: !where.started ? 'starts' : where.last ? 'last' : 'week',
    start: fromDayKey(a.starts_on),
    end: fromDayKey(a.ends_on),
    week: where.week,
    weeks: where.weeks,
  });
  const total = Math.max(1, daysBetween(a.starts_on, a.ends_on) + 1);
  const gone = where.started ? Math.min(1, (daysBetween(a.starts_on, today) + 1) / total) : 0;
  return (
    <View testID={`plan-program-${a.id}`}>
      <Card>
        <View style={{ gap: Spacing.two }}>
          <Text variant="title" numberOfLines={2}>
            {a.name}
          </Text>
          <Text variant="footnote" tone="secondary" style={Tabular}>
            {line}
          </Text>
          <ProgressBar progress={gone} />
          <View style={styles.cardActions}>
            <Button
              title={t('coach.records.plan.saveTemplate')}
              variant="secondary"
              size="small"
              onPress={onSave}
              testID="plan-save-template"
            />
            <View style={{ flex: 1 }} />
            <IconButton
              icon="ellipsis-horizontal"
              tone="secondary"
              label={t('coach.records.plan.programMore', { program: a.name })}
              onPress={onMore}
              testID="plan-program-more"
            />
          </View>
        </View>
      </Card>
    </View>
  );
}

// One workout in the week: its name, its note, Done once ticked, and a menu for single workouts.
function PlanRow({ item, done, last, onMenu }: { item: PlanItem; done: boolean; last: boolean; onMenu?: () => void }) {
  const named = item.workouts?.name ? 'yes' : 'no';
  const name = item.workouts?.name ?? '';
  return (
    <View>
      <ListRow
        title={item.workouts?.name ?? t('coach.records.plan.workout')}
        titleLines={2}
        subtitle={item.note ? t('coach.records.plan.note', { note: item.note }) : undefined}
        subtitleLines={2}
        status={done ? <StatusPill tone="success" label={t('coach.records.plan.done')} /> : null}
        // The menu takes the chevron's place, as on the Programs tab's rows.
        trailing={onMenu ? <View style={styles.room} /> : null}
        chevron={onMenu ? false : undefined}
        onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: item.workout_id } })}
        accessibilityLabel={t('coach.records.plan.rowSpoken', {
          named,
          name,
          noted: item.note ? 'yes' : 'no',
          note: item.note ?? '',
          done: done ? 'yes' : 'no',
        })}
        last={last}
      />
      {onMenu ? (
        <View style={styles.menu} pointerEvents="box-none">
          <IconButton
            icon="ellipsis-horizontal"
            tone="secondary"
            label={t('coach.records.plan.options', { named, name })}
            onPress={onMenu}
          />
        </View>
      ) : null}
    </View>
  );
}

// A name to save: rename a program on the plan, or save it as a new program.
function NameForm({
  label,
  start,
  hint,
  submitLabel,
  onSubmit,
}: {
  label: string;
  start: string;
  hint?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<string | null>;
}) {
  const [name, setName] = useState(start.slice(0, NAME_MAX));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed) return setError(t('coach.records.plan.giveName'));
    setBusy(true);
    setError(null);
    const problem = await onSubmit(trimmed);
    setBusy(false);
    if (problem) {
      haptic.warning();
      setError(problem);
    }
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <TextField label={label} value={name} onChangeText={setName} maxLength={NAME_MAX} autoCapitalize="words" />
      {hint ? (
        <Text variant="footnote" tone="secondary">
          {hint}
        </Text>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Button title={submitLabel} onPress={submit} loading={busy} />
    </View>
  );
}

const styles = themed(() => ({
  week: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.two,
    marginEnd: -Spacing.two,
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
