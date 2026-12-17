import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppStatusLabel } from '@/components/app-status';
import { Avatar } from '@/components/avatar';
import { Chips } from '@/components/chips';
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
  Notice,
  Section,
  SearchField,
  Skeleton,
  SkeletonRows,
  Text,
  Toggle,
  useDelayed,
} from '@/components/ui';
import { Colors, Spacing, Tabular } from '@/constants/theme';
import { t } from '@/i18n';
import { fullName, shownStatusOf, type AppStatus } from '@/lib/clients';
import { haptic } from '@/lib/haptics';
import { addDaysTo, cutDate, daysPerWeek, mondayOf, startChoices } from '@/lib/plan-dates';
import { giveProgram } from '@/lib/programs';
import { readFailed } from '@/lib/rpc';
import { addFailure } from '@/lib/save-error';
import { dayKey, fromDayKey } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { startFromTemplate, templateName, templateSubtitle, type Template } from '@/lib/templates';

export type ProgramChoice = { id: string; name: string; weeks: number; days: number };
export type ClientChoice = { id: string; first_name: string; last_name: string | null; app_status?: AppStatus | null };

// Give a program to a client: which program (when the page doesn't know), which client (when the
// page doesn't know), the Monday it starts, and whether what is running now ends.
export function GiveProgramSheet({
  visible,
  onClose,
  program,
  client,
  onGiven,
}: {
  visible: boolean;
  onClose: () => void;
  program?: ProgramChoice | null;
  client?: ClientChoice | null;
  onGiven?: () => void;
}) {
  // A fresh start each time it opens.
  const [opened, setOpened] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpened((n) => n + 1);
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={t('coach.programs.addToPlan.giveProgram')}>
      <GiveProgramFlow
        key={opened}
        program={program ?? null}
        client={client ?? null}
        onClose={onClose}
        onGiven={onGiven}
      />
    </Sheet>
  );
}

export function GiveProgramFlow({
  program: knownProgram,
  client: knownClient,
  onClose,
  onGiven,
}: {
  program: ProgramChoice | null;
  client: ClientChoice | null;
  onClose: () => void;
  onGiven?: () => void;
}) {
  const [program, setProgram] = useState<ProgramChoice | null>(knownProgram);
  const [client, setClient] = useState<ClientChoice | null>(knownClient);
  if (!program) return <ProgramPicker onPick={setProgram} />;
  if (!client) return <ClientPicker onPick={setClient} />;
  return (
    <StartForm
      program={program}
      client={client}
      onClose={onClose}
      onGiven={onGiven}
      onChangeProgram={knownProgram ? undefined : () => setProgram(null)}
      onChangeClient={knownClient ? undefined : () => setClient(null)}
    />
  );
}

type ProgramRow = {
  id: string;
  name: string;
  weeks: number;
  program_slots: { weekdays: number[]; week_from: number; week_to: number | null }[];
};

// The trainer's programs, then the Voltrix program templates.
export function ProgramPicker({ onPick }: { onPick: (program: ProgramChoice) => void }) {
  // Null until loaded; a failed read keeps what was there (nothing on a first load) and says so.
  const [programs, setPrograms] = useState<ProgramRow[] | null>(null);
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [using, setUsing] = useState<string | null>(null);
  const showSkeleton = useDelayed(300);

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase.from('programs').select('id, name, weeks, program_slots(weekdays, week_from, week_to)').order('name'),
      supabase
        .from('voltrix_templates')
        .select('id, slug, kind, name, summary, level, equipment, weeks, days_per_week, minutes, position')
        .eq('kind', 'program')
        .order('position'),
    ]).then(([own, voltrix]) => {
      if (!alive) return;
      // An older database has no programs or Voltrix templates yet (no such table): none show.
      if (!readFailed(own.error)) setPrograms((own.data ?? []) as ProgramRow[]);
      if (!readFailed(voltrix.error)) setTemplates((voltrix.data ?? []) as Template[]);
      setFailed(readFailed(own.error) || readFailed(voltrix.error));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [attempt]);

  async function pickTemplate(tpl: Template) {
    setUsing(tpl.id);
    setError(null);
    try {
      const id = await startFromTemplate(tpl);
      haptic.success();
      onPick({ id, name: templateName(tpl), weeks: tpl.weeks, days: tpl.days_per_week });
    } catch (e) {
      setError(await addFailure(e));
    }
    setUsing(null);
  }

  const term = search.trim().toLowerCase();
  const mine = (programs ?? []).filter((p) => !term || p.name.toLowerCase().includes(term));
  const theirs = (templates ?? []).filter((tpl) => !term || templateName(tpl).toLowerCase().includes(term));
  return (
    <View style={{ gap: Spacing.three }}>
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('coach.programs.give.searchPrograms')}
        testID="program-search"
      />
      <ErrorText>{error}</ErrorText>
      {failed ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.programs.tryAgain'),
            onPress: () => {
              setLoading(true);
              setAttempt((n) => n + 1);
            },
            loading,
            testID: 'give-programs-retry',
          }}>
          {programs ? t('coach.programs.pick.templatesFailed') : t('coach.programs.give.programsFailed')}
        </Notice>
      ) : null}
      {!programs ? (
        showSkeleton && !failed ? (
          <SkeletonRows count={4} icon onCard />
        ) : null
      ) : (
        <>
          {mine.length ? (
            <Group style={{ backgroundColor: Colors.tint }}>
              {mine.map((p, i) => {
                const days = daysPerWeek(p.program_slots, p.weeks);
                return (
                  <ListRow
                    key={p.id}
                    title={p.name}
                    subtitleLines={0}
                    subtitle={t('coach.programs.length', { weeks: p.weeks, days })}
                    leading={<IconTile icon="layers-outline" />}
                    onPress={() => onPick({ id: p.id, name: p.name, weeks: p.weeks, days })}
                    testID={`give-program-${p.id}`}
                    last={i === mine.length - 1}
                  />
                );
              })}
            </Group>
          ) : programs.length ? null : (
            <Text variant="callout" tone="secondary">
              {t('coach.programs.give.noPrograms', { templates: templates?.length ? 'yes' : 'no' })}
            </Text>
          )}
          {theirs.length ? (
            <Section title={t('coach.programs.pick.templates')}>
              <Group style={{ backgroundColor: Colors.tint }}>
                {theirs.map((tpl, i) => (
                  <ListRow
                    key={tpl.id}
                    title={templateName(tpl)}
                    subtitle={using === tpl.id ? t('coach.programs.give.addingToPrograms') : templateSubtitle(tpl)}
                    subtitleLines={0}
                    leading={<IconTile icon="layers-outline" />}
                    onPress={() => {
                      if (!using) pickTemplate(tpl);
                    }}
                    testID={`give-program-${tpl.slug}`}
                    last={i === theirs.length - 1}
                  />
                ))}
              </Group>
            </Section>
          ) : null}
        </>
      )}
    </View>
  );
}

type ClientRow = {
  id: string;
  first_name: string;
  last_name: string | null;
  app_status: AppStatus | null;
  user_id: string | null;
  invite_shared_at: string | null;
};

// Active clients to choose from.
export function ClientPicker({ onPick, title }: { onPick: (client: ClientChoice) => void; title?: string }) {
  // Null until loaded: a failed read says so, never "No active clients".
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const showSkeleton = useDelayed(300);

  useEffect(() => {
    let alive = true;
    supabase
      .from('clients')
      .select('id, first_name, last_name, app_status, user_id, invite_shared_at')
      .eq('status', 'active')
      .order('first_name')
      .then(({ data, error }) => {
        if (!alive) return;
        if (!error) setClients((data ?? []) as ClientRow[]);
        setFailed(!!error);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const term = search.trim().toLowerCase();
  const shown = (clients ?? []).filter((c) => !term || fullName(c).toLowerCase().includes(term));
  return (
    <View style={{ gap: Spacing.three }}>
      {title ? (
        <Text variant="callout" tone="secondary">
          {title}
        </Text>
      ) : null}
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('coach.programs.give.searchClients')}
        testID="client-search"
      />
      {failed ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.programs.tryAgain'),
            onPress: () => {
              setLoading(true);
              setAttempt((n) => n + 1);
            },
            loading,
            testID: 'give-clients-retry',
          }}>
          {t('coach.programs.give.clientsFailed')}
        </Notice>
      ) : null}
      {!clients ? (
        showSkeleton && !failed ? (
          <SkeletonRows count={4} avatar onCard />
        ) : null
      ) : clients.length === 0 ? (
        <EmptyState
          compact
          icon="people-outline"
          title={t('coach.programs.give.noClients.title')}
          message={t('coach.programs.give.noClients.message')}
          action={
            <Button
              title={t('coach.programs.give.noClients.add')}
              variant="secondary"
              size="small"
              onPress={() => router.push('/clients/new')}
            />
          }
        />
      ) : (
        <Group style={{ backgroundColor: Colors.tint }}>
          {shown.map((c, i) => {
            const name = fullName(c);
            return (
              <ListRow
                key={c.id}
                title={name}
                titleLines={0}
                leading={<Avatar name={name} size={40} />}
                status={shownStatusOf(c) !== 'joined' ? <AppStatusLabel status={shownStatusOf(c)} short /> : null}
                onPress={() => onPick(c)}
                testID={`give-client-${c.id}`}
                last={i === shown.length - 1}
              />
            );
          })}
        </Group>
      )}
    </View>
  );
}

type Running = {
  assignments: { id: string; name: string; starts_on: string; ends_on: string }[];
  singles: { id: string; starts_on: string | null; ends_on: string | null }[];
};

function StartForm({
  program,
  client,
  onClose,
  onGiven,
  onChangeProgram,
  onChangeClient,
}: {
  program: ProgramChoice;
  client: ClientChoice;
  onClose: () => void;
  onGiven?: () => void;
  onChangeProgram?: () => void;
  onChangeClient?: () => void;
}) {
  const toast = useToast();
  const today = dayKey(new Date());
  const choices = startChoices(today);
  const last = addDaysTo(mondayOf(today), 52 * 7);
  const [start, setStart] = useState(choices[0]);
  const [picking, setPicking] = useState(false);
  const [endCurrent, setEndCurrent] = useState(true);
  // What the client is on now: null until both reads have answered, so Give waits for the End switch.
  const [running, setRunning] = useState<Running | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase.from('plan_assignments').select('id, name, starts_on, ends_on').eq('client_id', client.id),
      supabase.from('plan_items').select('id, starts_on, ends_on').eq('client_id', client.id).is('assignment_id', null),
    ]).then(([a, s]) => {
      if (!alive) return;
      setLoading(false);
      // An older database has no programs on plans (no such table): nothing from a program is running.
      if (readFailed(a.error) || s.error) return setLoadFailed(true);
      setRunning({
        assignments: (a.data ?? []) as Running['assignments'],
        singles: (s.data ?? []) as Running['singles'],
      });
    });
    return () => {
      alive = false;
    };
  }, [client.id, attempt]);

  const cut = cutDate(start, today);
  // What ends on the cut, as assign_program ends it: started before the chosen Monday and running past
  // the cut. Programs starting on or after the chosen Monday (one from this Monday, given again later
  // this week) stay and run alongside.
  const ending = running
    ? {
        programs: running.assignments.filter((a) => a.starts_on < start && a.ends_on > cut),
        singles: running.singles.filter(
          (s) => (!s.ends_on || s.ends_on > cut) && (!s.starts_on || s.starts_on < start),
        ),
      }
    : null;
  const alongside = running?.assignments.filter((a) => a.starts_on >= start) ?? [];
  const anyEnding = !!ending && (ending.programs.length > 0 || ending.singles.length > 0);
  const end = addDaysTo(start, program.weeks * 7 - 1);
  const thisMonday = mondayOf(today);
  const chipOptions: Record<string, string> = {};
  for (const day of choices) {
    const monday = fromDayKey(day);
    chipOptions[day] =
      day === thisMonday ? t('coach.programs.give.thisWeek', { monday }) : t('coach.programs.give.weekChoice', { monday });
  }
  chipOptions.pick = t('coach.programs.give.pickWeek');
  const chipValue = picking || !choices.includes(start) ? 'pick' : start;

  function choose(value: string | null) {
    if (!value) return;
    if (value === 'pick') {
      setPicking(true);
      if (choices.includes(start)) setStart(addDaysTo(choices[choices.length - 1], 7));
    } else {
      setPicking(false);
      setStart(value);
    }
  }

  function step(by: number) {
    haptic.select();
    setStart((s) => {
      const next = addDaysTo(s, by * 7);
      return next < choices[0] || next > last ? s : next;
    });
  }

  function endingWords() {
    if (!ending) return '';
    return t('coach.programs.give.ending', {
      programs: ending.programs.length,
      program: ending.programs[0]?.name ?? '',
      workouts: ending.singles.length,
      cut: fromDayKey(cut),
    });
  }

  async function give() {
    if (!running) return;
    setBusy(true);
    setError(null);
    try {
      await giveProgram(program.id, client.id, start, anyEnding && endCurrent);
      haptic.success();
      onClose();
      onGiven?.();
      toast(t('coach.programs.give.started', { name: client.first_name, program: program.name, start: fromDayKey(start) }), {
        action: {
          label: t('coach.programs.view'),
          onPress: () => router.push({ pathname: '/clients/[id]', params: { id: client.id, tab: 'plan' } }),
        },
      });
    } catch (e) {
      haptic.warning();
      setError(await addFailure(e));
    }
    setBusy(false);
  }

  return (
    <View style={{ gap: Spacing.four }}>
      <Group style={{ backgroundColor: Colors.tint }}>
        <ListRow
          title={program.name}
          subtitleLines={0}
          subtitle={t('coach.programs.length', { weeks: program.weeks, days: program.days })}
          leading={<IconTile icon="layers-outline" />}
          chevron={!!onChangeProgram}
          onPress={onChangeProgram}
          accessibilityLabel={onChangeProgram ? t('coach.programs.give.otherProgram', { program: program.name }) : undefined}
          compact
        />
        <ListRow
          title={fullName(client)}
          leading={<Avatar name={fullName(client)} size={40} />}
          chevron={!!onChangeClient}
          onPress={onChangeClient}
          accessibilityLabel={onChangeClient ? t('coach.programs.give.otherClient', { name: fullName(client) }) : undefined}
          compact
          last
        />
      </Group>

      <View style={{ gap: Spacing.tight }}>
        <Text variant="label" tone="secondary" accessibilityRole="header">
          {t('coach.programs.give.starts')}
        </Text>
        <Chips options={chipOptions} value={chipValue} onChange={choose} wrap testIDPrefix="give-start-" />
        {chipValue === 'pick' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
            <IconButton icon="remove" label={t('coach.programs.give.weekEarlier')} onPress={() => step(-1)} disabled={start <= choices[0]} />
            <Text variant="callout" style={[Tabular, { flex: 1, textAlign: 'center' }]}>
              {t('coach.programs.give.weekOf', { monday: fromDayKey(start) })}
            </Text>
            <IconButton icon="add" label={t('coach.programs.give.weekLater')} onPress={() => step(1)} disabled={start >= last} />
          </View>
        ) : null}
      </View>

      {!running ? (
        loadFailed ? (
          <Notice
            tone="danger"
            onCard
            action={{
              label: t('coach.programs.tryAgain'),
              onPress: () => {
                setLoading(true);
                setAttempt((n) => n + 1);
              },
              loading,
              testID: 'give-current-retry',
            }}>
            {t('coach.programs.give.planFailed', { name: client.first_name })}
          </Notice>
        ) : (
          // What ends shows as a line of text with its switch: one line stands in for it.
          <View
            testID="loading"
            accessible
            accessibilityLabel={t('coach.programs.give.loading')}
            style={{ minHeight: 30, justifyContent: 'center' }}>
            <Skeleton width="60%" height={14} radius={7} />
          </View>
        )
      ) : anyEnding ? (
        <View style={{ gap: Spacing.two }}>
          <Pressable
            onPress={() => setEndCurrent((v) => !v)}
            accessible={false}
            style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.tight }}>
            <Text variant="rowTitle" style={{ flex: 1 }}>
              {t('coach.programs.give.endCurrent', { name: client.first_name })}
            </Text>
            <Toggle
              value={endCurrent}
              onValueChange={setEndCurrent}
              accessibilityLabel={t('coach.programs.give.endCurrent', { name: client.first_name })}
              testID="give-end-current"
            />
          </Pressable>
          <Text variant="footnote" tone="secondary">
            {endCurrent ? endingWords() : t('coach.programs.give.keepRunning')}
          </Text>
        </View>
      ) : null}

      <View style={{ gap: Spacing.two }}>
        <Text variant="callout" style={Tabular}>
          {t('coach.programs.give.summary', {
            weeks: program.weeks,
            start: fromDayKey(start),
            end: fromDayKey(end),
            days: program.days,
          })}
        </Text>
        {alongside.map((a) => (
          <Text key={a.id} variant="footnote" tone="secondary">
            {t('coach.programs.give.alongside', {
              program: a.name,
              start: fromDayKey(a.starts_on),
              name: client.first_name,
            })}
          </Text>
        ))}
      </View>

      <View style={{ gap: Spacing.tight }}>
        <ErrorText>{error}</ErrorText>
        <Button
          title={t('coach.programs.give.confirm', { name: client.first_name })}
          onPress={give}
          loading={busy}
          disabled={!running}
          testID="give-confirm"
        />
      </View>
    </View>
  );
}
