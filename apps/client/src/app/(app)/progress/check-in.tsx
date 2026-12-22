import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ScaleChoice } from '@/components/scale-choice';
import { Button, Card, ErrorText, Notice, Section, Skeleton, Text, TextField, useDelayed } from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { T, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { saveError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { fromDayKey, shiftDay } from '@/lib/food';
import {
  CHECK_IN_QUESTIONS,
  checkInWeekKey,
  loadBodyWeights,
  loadCheckIns,
  markRepliesSeen,
  replyWho,
  saveBodyWeight,
  saveCheckIn,
  type BodyWeight,
  type CheckIn,
  type CheckInQuestion,
} from '@/lib/progress';
import { serial } from '@/lib/serial';
import { dayKey } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { whoIs } from '@/lib/stand-ins';
import { loadTrainers, trainerTitle } from '@/lib/trainers';
import { formatWeight, fromKg, parseNumber, toKg, weightInput, type WeightUnit } from '@/lib/units';

const MAX_TEXT = 1000;

// The first names of the person's trainers (none when they have no trainer; null for a trainer with no name, the
// server's stand-in). Throws when it can't tell (no signal), so the screen keeps its neutral wording instead of
// saying there's no trainer.
async function trainerNames(): Promise<(string | null)[]> {
  const list = await loadTrainers();
  return list.map((trainer) => {
    const title = trainerTitle(trainer);
    return whoIs(title) === 'named' ? title.split(' ')[0] || title : null;
  });
}

// Who sees the check-in, for the words under the form: no trainer, one by name, one with no name, or several.
function seenBy(trainers: (string | null)[]): 'none' | 'named' | 'trainer' | 'many' {
  if (trainers.length > 1) return 'many';
  if (trainers.length === 0) return 'none';
  return trainers[0] === null ? 'trainer' : 'named';
}

// A limit in the person's units, rounded inwards to one decimal so both ends are allowed (as rangeLabel rounds them).
function inwards(min: number, max: number): { min: number; max: number } {
  // The small nudge keeps floating point noise (78.69999…) from rounding the wrong way.
  return { min: Math.ceil(min * 10 - 1e-9) / 10, max: Math.floor(max * 10 + 1e-9) / 10 };
}

type Answers = Record<CheckInQuestion, number | null>;

// The weekly check-in: four quick answers, wins and struggles, and the trainers' replies.
export default function CheckInScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const { settings } = useSettings();
  const week = checkInWeekKey();
  const [checkIns, setCheckIns] = useState<CheckIn[] | null>(null);
  // Null until loaded: the form waits for them, so a weight already logged today is never written over.
  const [weights, setWeights] = useState<BodyWeight[] | null>(null);
  const [trainers, setTrainers] = useState<(string | null)[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sent, setSent] = useState<'sent' | 'updated' | null>(null);

  const load = useMemo(
    () =>
      serial(async (current) => {
        const today = dayKey(new Date());
        const [c, names, w] = await Promise.all([
          loadCheckIns(12).catch(() => null),
          trainerNames().catch(() => null),
          // The check-in week, and today for the weight saved with it.
          loadBodyWeights(week < today ? week : today, shiftDay(today, 1)).catch(() => null),
        ]);
        if (!current()) return;
        if (c) setCheckIns(c);
        if (names !== null) setTrainers(names);
        if (w) setWeights(w);
        setError(c && w ? null : t('client.progress.checkIn.loadFailed'));
        const newest = (c ?? [])
          .flatMap((x) => x.replies)
          .map((r) => r.updated_at)
          .filter((at) => !Number.isNaN(Date.parse(at)))
          .sort()
          .at(-1);
        if (newest && userId) markRepliesSeen(userId, newest);
      }),
    [week, userId],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useChatEvents((event) => {
    if ((event.type === 'progress' && event.kind === 'reply') || event.type === 'reconnected') load();
  });

  async function refresh() {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }

  const existing = checkIns?.find((c) => c.week_start === week) ?? null;
  // The latest weight logged in the check-in week.
  const weekEnd = shiftDay(week, 6);
  const weekWeight = (weights ?? []).filter((w) => w.day >= week && w.day <= weekEnd).at(-1) ?? null;
  const todayHasWeight = (weights ?? []).some((w) => w.day === dayKey(new Date()));

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}>
      {error ? (
        <Notice tone="danger" action={{ label: t('client.progress.tryAgain'), onPress: refresh, loading: refreshing }}>
          {error}
        </Notice>
      ) : null}
      {checkIns === null || weights === null ? (
        !error ? (
          <Loading />
        ) : null
      ) : (
        <>
          <Text variant="title" accessibilityRole="header">
            {t('client.progress.checkIn.title', { week: fromDayKey(week) })}
          </Text>
          {sent ? (
            <View testID="check-in-sent">
              <Notice tone="success">{t('client.progress.checkIn.sent', { sent })}</Notice>
            </View>
          ) : null}
          <CheckInForm
            // A check-in that turns up (sent here or on another phone) fills the form again.
            key={`${existing?.id ?? 'new'}-${settings.units}`}
            week={week}
            existing={existing}
            weekWeight={existing ? existing.weight_kg : (weekWeight?.weight_kg ?? null)}
            todayHasWeight={todayHasWeight}
            unit={settings.units}
            onSaved={(updated) => {
              haptic.success();
              setSent(updated ? 'updated' : 'sent');
              load(true);
            }}
          />
          {/* Only once the trainers are known: who sees it depends on them. */}
          {trainers ? (
            <Text variant="footnote" tone="secondary">
              {t('client.progress.checkIn.seenBy', { who: seenBy(trainers), name: trainers[0] ?? '' })}
            </Text>
          ) : null}

          {checkIns.length ? (
            <Section title={t('client.progress.checkIn.past')} style={{ marginTop: Spacing.three }}>
              {checkIns.map((c) => (
                <PastCheckIn key={c.id} checkIn={c} unit={settings.units} />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function CheckInForm({
  week,
  existing,
  weekWeight,
  todayHasWeight,
  unit,
  onSaved,
}: {
  week: string;
  existing: CheckIn | null;
  weekWeight: number | null;
  todayHasWeight: boolean;
  unit: WeightUnit;
  onSaved: (updated: boolean) => void;
}) {
  const [answers, setAnswers] = useState<Answers>({
    rating: existing?.rating ?? null,
    energy: existing?.energy ?? null,
    sleep: existing?.sleep ?? null,
    stress: existing?.stress ?? null,
  });
  const [wins, setWins] = useState(existing?.wins ?? '');
  const [struggles, setStruggles] = useState(existing?.struggles ?? '');
  // The weight the form started with, kept as it was when the form opened.
  const [start] = useState(() => ({ kg: weekWeight, text: weightInput(weekWeight, unit) }));
  const [weight, setWeight] = useState(start.text);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function send() {
    setProblem(null);
    const { rating, energy, sleep, stress } = answers;
    if (rating === null || energy === null || sleep === null || stress === null) {
      return setProblem(t('client.progress.checkIn.unanswered'));
    }
    const text = weight.trim();
    // A weight left as it was keeps its exact kg; only typed text is converted.
    const typed = text !== start.text;
    let kg: number | null = null;
    if (text) {
      const value = parseNumber(text);
      kg = !typed && start.kg !== null ? start.kg : value === null ? null : toKg(value, unit);
      if (kg === null || kg < 20 || kg > 400) {
        return setProblem(t('client.progress.weight.range', { ...inwards(fromKg(20, unit), fromKg(400, unit)), unit }));
      }
    }
    setBusy(true);
    try {
      await saveCheckIn({
        week_start: week,
        rating,
        energy,
        sleep,
        stress,
        wins: wins.trim() || null,
        struggles: struggles.trim() || null,
        weight_kg: kg,
      });
      // A weight typed here is also today's weight, unless one is logged already.
      if (kg !== null && typed && !todayHasWeight) await saveBodyWeight(dayKey(new Date()), kg).catch(() => {});
      setBusy(false);
      onSaved(!!existing);
    } catch (e) {
      setProblem(saveError(e));
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: Spacing.four }}>
      {CHECK_IN_QUESTIONS.map((question) => (
        <ScaleChoice
          key={question.key}
          question={question}
          value={answers[question.key]}
          onChange={(n) => setAnswers((old) => ({ ...old, [question.key]: n }))}
        />
      ))}
      <TextField
        label={t('client.progress.checkIn.wins')}
        value={wins}
        onChangeText={setWins}
        placeholder={t('client.progress.checkIn.winsPlaceholder')}
        multiline
        maxLength={MAX_TEXT}
        style={styles.multiline}
      />
      <TextField
        label={t('client.progress.checkIn.struggles')}
        value={struggles}
        onChangeText={setStruggles}
        placeholder={t('client.progress.checkIn.strugglesPlaceholder')}
        multiline
        maxLength={MAX_TEXT}
        style={styles.multiline}
      />
      <TextField
        label={t('client.progress.checkIn.weight', { unit })}
        optional
        value={weight}
        onChangeText={setWeight}
        keyboardType="decimal-pad"
      />
      <ErrorText>{problem}</ErrorText>
      <Button
        title={t('client.progress.checkIn.send', { update: existing ? 'yes' : 'no' })}
        onPress={send}
        loading={busy}
        testID="send-check-in"
      />
    </Card>
  );
}

function PastCheckIn({ checkIn, unit }: { checkIn: CheckIn; unit: WeightUnit }) {
  return (
    <Card style={{ gap: Spacing.two }}>
      <Text variant="headline">{t('client.progress.checkIn.week', { week: fromDayKey(checkIn.week_start) })}</Text>
      {CHECK_IN_QUESTIONS.map((q) => (
        <Answer key={q.key}>
          <T
            k="client.progress.checkIn.pastAnswer"
            args={{ question: q.key, n: checkIn[q.key] }}
            tags={{ label: Label }}
          />
        </Answer>
      ))}
      {checkIn.weight_kg !== null ? (
        <Answer>
          <T
            k="client.progress.checkIn.pastWeight"
            args={{ weight: formatWeight(checkIn.weight_kg, unit) }}
            tags={{ label: Label }}
          />
        </Answer>
      ) : null}
      {checkIn.wins ? (
        <Answer>
          <T k="client.progress.checkIn.pastWins" args={{ text: checkIn.wins }} tags={{ label: Label }} />
        </Answer>
      ) : null}
      {checkIn.struggles ? (
        <Answer>
          <T k="client.progress.checkIn.pastStruggles" args={{ text: checkIn.struggles }} tags={{ label: Label }} />
        </Answer>
      ) : null}
      {checkIn.replies.map((r) => (
        <View key={`${r.trainer_id}-${r.updated_at}`} style={styles.reply}>
          <Avatar url={r.trainer_avatar} name={r.trainer_name || t('shared.chat.person.yourTrainer')} size={32} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="footnote" style={{ ...fontOf('textSemi') }}>
              <T
                k="client.progress.checkIn.replyFrom"
                args={{
                  who: replyWho(r.trainer_name),
                  name: r.trainer_name,
                  dated: Number.isNaN(Date.parse(r.updated_at)) ? 'no' : 'yes',
                  day: Number.isNaN(Date.parse(r.updated_at)) ? new Date(0) : fromDayKey(dayKey(new Date(r.updated_at))),
                }}
                tags={{ when: When }}
              />
            </Text>
            <Text variant="callout">{r.body}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

// "Energy: Good", the label (the message's <label> part) quieter than the answer.
function Answer({ children }: { children: ReactNode }) {
  return <Text variant="callout">{children}</Text>;
}

function Label(chunk: ReactNode) {
  return <Text tone="secondary">{chunk}</Text>;
}

// The day of a trainer's reply, quieter than their name.
function When(chunk: ReactNode) {
  return (
    <Text tone="secondary" style={{ ...fontOf('text') }}>
      {chunk}
    </Text>
  );
}

// The form's shape while the check-ins load, after a short wait so fast loads show nothing.
function Loading() {
  const shown = useDelayed();
  if (!shown) return null;
  return (
    <View accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading" style={{ gap: Spacing.three }}>
      <Skeleton width="70%" height={24} />
      <Skeleton height={420} radius={Radius.large} />
    </View>
  );
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.gutter,
    paddingBottom: Spacing.hero,
    gap: Spacing.gutter,
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  reply: {
    flexDirection: 'row',
    gap: Spacing.tight,
    marginTop: Spacing.one,
    padding: Spacing.tight,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    backgroundColor: Colors.tint,
  },
}));
