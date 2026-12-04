import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AnnouncementCard } from '@/components/announcement-banner';
import { Chips } from '@/components/chips';
import {
  DayRow,
  DaySheet,
  FieldLabel,
  Footnote,
  LoadProblem,
  MULTILINE,
  OwnerPage,
  ownerProblem,
  Slow,
  todaySA,
  useOwnerData,
  useShown,
  when,
} from '@/components/owner/parts';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorText,
  Group,
  ListRow,
  Section,
  Segmented,
  SkeletonRows,
  StatusPill,
  Text,
  TextField,
} from '@/components/ui';
import { Colors, Spacing, Tabular } from '@/constants/theme';
import { align } from '@/i18n/direction';
import { confirm } from '@/lib/confirm';
import { inEnglish, shortDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import {
  curly,
  ownerAnnouncements,
  ownerSaveAnnouncement,
  ownerStopAnnouncement,
  type Announcement,
  type Audience,
} from '@/lib/owner';
import { addDays } from '@/lib/owner-rules';

// Announcements (design 8.12): news at the top of Home in one app or both, for a few days. Identical
// in both apps.

const AUDIENCE: Record<Audience, string> = { everyone: 'Both apps', coach: 'Voltrix Coach', client: 'Voltrix' };
const STATE = {
  live: { label: 'Live', tone: 'success' },
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  ended: { label: 'Ended', tone: 'muted' },
} as const;

export function AnnouncementsView() {
  const toast = useToast();
  const load = useCallback(() => ownerAnnouncements(), []);
  const { data, error, reload } = useOwnerData(load);
  const [editing, setEditing] = useState<{ item: Announcement | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function stop(a: Announcement) {
    haptic.warning();
    const sure = await confirm(
      'Stop showing this message?',
      `It goes from Home in ${a.audience === 'everyone' ? 'both apps' : AUDIENCE[a.audience]} straight away.`,
      'Stop',
    );
    if (!sure) return;
    setBusy(a.id);
    try {
      await ownerStopAnnouncement(a.id);
      haptic.success();
      toast('Stopped');
      await reload();
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    }
    setBusy(null);
  }

  const groups: { title: string; state: Announcement['state'] }[] = [
    { title: 'Showing now', state: 'live' },
    { title: 'Coming up', state: 'scheduled' },
    { title: 'Ended', state: 'ended' },
  ];
  const newButton = (
    <Button title="New message" icon="add" onPress={() => setEditing({ item: null })} testID="announcement-new" />
  );

  return (
    <OwnerPage onRefresh={reload} testID="owner-announcements">
      {error && !data ? (
        <LoadProblem words="Couldn’t load the messages. Check your connection." error={error} onRetry={reload} />
      ) : null}
      {data ? (
        data.length ? (
          <>
            {newButton}
            {groups.map(({ title, state }) => {
              const items = data.filter((a) => a.state === state).slice(0, state === 'ended' ? 20 : undefined);
              if (!items.length) return null;
              return (
                <Section key={state} title={title}>
                  <Group>
                    {items.map((a, i) => (
                      <ListRow
                        key={a.id}
                        title={curly(a.title)}
                        subtitle={`${AUDIENCE[a.audience]} · ${
                          state === 'live'
                            ? `Until ${inEnglish(() => shortDate(new Date(a.ends_at)))}`
                            : state === 'scheduled'
                              ? `From ${when(a.starts_at)}`
                              : `Ended ${inEnglish(() => shortDate(new Date(a.stopped_at ?? a.ends_at)))}`
                        }`}
                        titleLines={2}
                        subtitleLines={2}
                        status={<StatusPill tone={STATE[state].tone} label={STATE[state].label} />}
                        trailing={
                          state !== 'live' ? undefined : (
                            <Button
                              title="Stop"
                              variant="secondary"
                              size="small"
                              loading={busy === a.id}
                              onPress={() => stop(a)}
                              testID={`announcement-stop-${a.id}`}
                            />
                          )
                        }
                        onPress={state === 'ended' ? undefined : () => setEditing({ item: a })}
                        chevron={false}
                        last={i === items.length - 1}
                        testID={`announcement-${a.id}`}
                      />
                    ))}
                  </Group>
                </Section>
              );
            })}
          </>
        ) : (
          <EmptyState
            icon="megaphone-outline"
            title="No messages"
            message="Use one for news everyone should see, like planned maintenance."
            action={newButton}
            testID="announcements-empty"
          />
        )
      ) : !error ? (
        <Slow>
          <SkeletonRows count={3} />
        </Slow>
      ) : null}
      <EditorSheet editing={editing} onClose={() => setEditing(null)} onDone={reload} />
    </OwnerPage>
  );
}

// ---------- The editor ----------

type Ends = '1d' | '7d' | '30d' | 'date' | 'keep';
const TIMES = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'];
const sa = (day: string, time: string) => new Date(`${day}T${time}:00+02:00`);

function EditorSheet({
  editing,
  onClose,
  onDone,
}: {
  editing: { item: Announcement | null } | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { shown, key } = useShown(editing);
  if (!shown) return null;
  return <EditorBody key={key} visible={!!editing} item={shown.item} onClose={onClose} onDone={onDone} />;
}

function EditorBody({
  visible,
  item,
  onClose,
  onDone,
}: {
  visible: boolean;
  item: Announcement | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [today] = useState(todaySA);
  const live = item?.state === 'live';
  const [stopping, setStopping] = useState(false);

  // A message that hasn't started yet has no Stop in the list (design 8.12): it stops from here.
  async function stopScheduled() {
    if (!item) return;
    haptic.warning();
    const sure = await confirm('Don’t show this message?', 'It won’t show on Home.', 'Don’t show it');
    if (!sure) return;
    setStopping(true);
    try {
      await ownerStopAnnouncement(item.id);
      haptic.success();
      onClose();
      onDone();
      toast('Stopped');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setStopping(false);
  }
  const [audience, setAudience] = useState<Audience>(item?.audience ?? 'everyone');
  const [title, setTitle] = useState(item ? curly(item.title) : '');
  const [body, setBody] = useState(item ? curly(item.body) : '');
  const [startsNow, setStartsNow] = useState(!item || live);
  // A scheduled message opens on its own day and time, in South Africa time like the chips, so saving a typo fix
  // doesn't move it. A time that isn't one of the chips joins them.
  const saStart = item && !live ? new Date(Date.parse(item.starts_at) + 7_200_000).toISOString() : null;
  const ownTime = saStart?.slice(11, 16) ?? null;
  const times = ownTime && !TIMES.includes(ownTime) ? [...TIMES, ownTime].sort() : TIMES;
  const [startDay, setStartDay] = useState(saStart?.slice(0, 10) ?? today);
  const [startTime, setStartTime] = useState(ownTime ?? '09:00');
  const [ends, setEnds] = useState<Ends>(item ? 'keep' : '7d');
  const [endDay, setEndDay] = useState<string | null>(null);
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const endOptions: Partial<Record<Ends, string>> = {
    ...(item ? { keep: `Until ${inEnglish(() => shortDate(new Date(item.ends_at)))}` } : {}),
    '1d': '1 day',
    '7d': '7 days',
    '30d': '30 days',
    date: endDay && ends === 'date' ? inEnglish(() => shortDate(new Date(`${endDay}T12:00:00+02:00`))) : 'Pick a day',
  };

  async function save() {
    if (!title.trim() || !body.trim()) {
      haptic.error();
      setError(!title.trim() ? 'Give it a title.' : 'Write the message.');
      return;
    }
    const start = live && item ? new Date(item.starts_at) : startsNow ? new Date() : sa(startDay, startTime);
    const days = ends === '1d' ? 1 : ends === '7d' ? 7 : ends === '30d' ? 30 : null;
    const end =
      ends === 'keep' && item
        ? new Date(item.ends_at)
        : ends === 'date' && endDay
          ? sa(endDay, '23:59')
          : new Date(start.getTime() + (days ?? 7) * 86_400_000);
    setBusy(true);
    setError(null);
    try {
      await ownerSaveAnnouncement({
        id: item?.id ?? null,
        audience,
        title,
        body,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
      });
      haptic.success();
      onClose();
      onDone();
      toast(start.getTime() <= Date.now() + 60_000 ? 'Showing now' : 'Scheduled');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  const counter = (n: number, max: number) => (
    <Text variant="footnote" tone={n >= max ? 'warning' : 'tertiary'} style={[Tabular, { textAlign: align('end') }]}>
      {`${n}/${max}`}
    </Text>
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={item ? 'Change this message' : 'New message'}
      footer={
        <>
          <ErrorText testID="announcement-error">{error}</ErrorText>
          <Button
            title={item ? 'Save' : startsNow ? 'Show it' : 'Schedule it'}
            size="large"
            loading={busy}
            disabled={stopping}
            onPress={save}
            testID="announcement-save"
          />
          {item?.state === 'scheduled' ? (
            <Button
              title="Don’t show it"
              variant="ghost"
              loading={stopping}
              disabled={busy}
              onPress={stopScheduled}
              testID="announcement-cancel"
            />
          ) : null}
        </>
      }>
      <View style={{ gap: Spacing.two }}>
        <FieldLabel>Who sees it</FieldLabel>
        <Segmented
          options={[
            { value: 'everyone', label: 'Both apps' },
            { value: 'coach', label: 'Voltrix Coach' },
            { value: 'client', label: 'Voltrix' },
          ]}
          value={audience}
          onChange={setAudience}
          testID="announcement-audience"
        />
      </View>
      <View style={{ gap: Spacing.one }}>
        <TextField label="Title" value={title} onChangeText={setTitle} maxLength={60} testID="announcement-title" />
        {counter(title.length, 60)}
      </View>
      <View style={{ gap: Spacing.one }}>
        <TextField
          label="Message"
          value={body}
          onChangeText={setBody}
          multiline
          style={MULTILINE}
          maxLength={280}
          testID="announcement-body"
        />
        {counter(body.length, 280)}
      </View>

      <View style={{ gap: Spacing.two }}>
        <FieldLabel>Starts</FieldLabel>
        {live && item ? (
          <Footnote>{`Showing since ${when(item.starts_at)}`}</Footnote>
        ) : (
          <>
            <Segmented
              options={[
                { value: 'now', label: 'Now' },
                { value: 'later', label: 'Later' },
              ]}
              value={startsNow ? 'now' : 'later'}
              onChange={(v) => setStartsNow(v === 'now')}
              testID="announcement-starts"
            />
            {startsNow ? null : (
              <>
                <DayRow
                  label="Day"
                  day={startDay}
                  onPress={() => setPicking('start')}
                  testID="announcement-start-day"
                />
                <Chips
                  options={Object.fromEntries(times.map((t) => [t, t]))}
                  value={startTime}
                  onChange={(t) => t && setStartTime(t)}
                  wrap
                  background={Colors.surfaceHigh}
                  testIDPrefix="announcement-time-"
                />
                <Footnote>Times are South Africa time.</Footnote>
              </>
            )}
          </>
        )}
      </View>

      <View style={{ gap: Spacing.two }}>
        <FieldLabel>Ends</FieldLabel>
        <Chips
          options={endOptions as Record<Ends, string>}
          value={ends}
          onChange={(v) => {
            if (!v) return;
            if (v === 'date') setPicking('end');
            else setEnds(v);
          }}
          wrap
          background={Colors.surfaceHigh}
          testIDPrefix="announcement-ends-"
        />
      </View>

      <View style={{ gap: Spacing.two }}>
        <FieldLabel>How it looks on Home</FieldLabel>
        <AnnouncementCard title={title.trim() || 'Title'} body={body.trim() || 'Your message'} />
      </View>

      <DaySheet
        visible={picking === 'start'}
        title="Starts on"
        from={today}
        to={addDays(today, 90)}
        value={startDay}
        onPick={setStartDay}
        onClose={() => setPicking(null)}
      />
      <DaySheet
        visible={picking === 'end'}
        title="Shows until"
        from={startsNow || live ? today : startDay}
        to={addDays(startsNow || live ? today : startDay, 90)}
        value={endDay}
        onPick={(day) => {
          setEndDay(day);
          setEnds('date');
        }}
        onClose={() => setPicking(null)}
      />
    </Sheet>
  );
}
