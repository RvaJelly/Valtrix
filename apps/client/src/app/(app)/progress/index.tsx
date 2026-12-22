import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Chips } from '@/components/chips';
import { DaySwitcher } from '@/components/day-switcher';
import { LineChart } from '@/components/line-chart';
import { SeenBy, useHasTrainer } from '@/components/seen-by';
import { Sheet } from '@/components/sheet';
import {
  Body,
  Button,
  Card,
  ErrorText,
  IconButton,
  Notice,
  Section,
  Segmented,
  Skeleton,
  Text,
  TextField,
  useDelayed,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { T, t } from '@/i18n';
import { useChatEvents } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { dayMonth } from '@/lib/days';
import { saveError } from '@/lib/errors';
import { fromDayKey } from '@/lib/food';
import { signedNumber } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import {
  checkInWeekKey,
  deleteBodyWeight,
  loadBodyWeights,
  loadCheckIns,
  loadLatestPhotos,
  loadMeasurements,
  MEASUREMENTS,
  photoUrls,
  POSES,
  replyWho,
  saveBodyWeight,
  saveMeasurements,
  type BodyWeight,
  type CheckIn,
  type MeasurementKey,
  type Measurements,
  type ProgressPhoto,
  type SignedPhoto,
} from '@/lib/progress';
import { serial } from '@/lib/serial';
import { addDays, dayKey } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import {
  formatLength,
  formatNumber,
  formatWeight,
  fromCm,
  fromKg,
  parseNumber,
  toCm,
  toKg,
  trim,
  weightInput,
  type LengthUnit,
  type WeightUnit,
} from '@/lib/units';

type Range = 'month' | 'three' | 'year';
const RANGES: Range[] = ['month', 'three', 'year'];
const RANGE_DAYS: Record<Range, number> = { month: 30, three: 90, year: 365 };

// The chart's ranges, as the segmented control shows them.
function rangeOptions(): { value: Range; label: string }[] {
  return RANGES.map((value) => ({ value, label: t('client.progress.weight.chartRange', { range: value, months: 3 }) }));
}

// The measurements' names by key, for the chips over the chart.
function measurementLabels(): Record<MeasurementKey, string> {
  return Object.fromEntries(MEASUREMENTS.map((m) => [m.key, t(m.label)])) as Record<MeasurementKey, string>;
}

// A limit in the person's units, rounded inwards to one decimal so both ends are allowed (as rangeLabel rounds them).
function inwards(min: number, max: number): { min: number; max: number } {
  // The small nudge keeps floating point noise (78.69999…) from rounding the wrong way.
  return { min: Math.ceil(min * 10 - 1e-9) / 10, max: Math.floor(max * 10 + 1e-9) / 10 };
}

// A value as the chart's label reads it: at most two decimals.
function twoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

// The client's progress: body weight, measurements, photos and the weekly check-in, each with
// what has changed. Their trainers see the same.
export default function Progress() {
  const { settings } = useSettings();
  const [weights, setWeights] = useState<BodyWeight[] | null>(null);
  const [measurements, setMeasurements] = useState<Measurements[] | null>(null);
  const [photos, setPhotos] = useState<ProgressPhoto[] | null>(null);
  const [links, setLinks] = useState<Map<string, SignedPhoto>>(new Map());
  const [checkIns, setCheckIns] = useState<CheckIn[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const trainer = useHasTrainer();

  // A failed part keeps what is on screen.
  const load = useMemo(
    () =>
      serial(async (current) => {
        const now = new Date();
        const from = dayKey(addDays(now, -365));
        const to = dayKey(addDays(now, 1));
        const [w, m, p, c] = await Promise.all([
          loadBodyWeights(from, to).catch(() => null),
          loadMeasurements(from, to).catch(() => null),
          loadLatestPhotos().catch(() => null),
          loadCheckIns(12).catch(() => null),
        ]);
        const signedLinks = p ? await photoUrls(p.map((x) => x.path)).catch(() => null) : null;
        if (!current()) return;
        if (w) setWeights(w);
        if (m) setMeasurements(m);
        if (p) setPhotos(p);
        if (signedLinks) setLinks(signedLinks);
        if (c) setCheckIns(c);
        setError(w && m && p && c ? null : t('client.progress.loadFailed'));
      }),
    [],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useChatEvents((event) => {
    if (event.type === 'progress' || event.type === 'reconnected') load();
  });

  async function refresh() {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }

  const reload = useCallback(() => load(true), [load]);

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

      <Section title={t('client.progress.weight.title')}>
        {weights ? (
          <WeightSection weights={weights} unit={settings.units} trainer={trainer} onSaved={reload} />
        ) : !error ? (
          <Loading height={280} />
        ) : null}
      </Section>

      <Section title={t('client.progress.measure.title')}>
        {measurements ? (
          <MeasurementsSection
            measurements={measurements}
            lengths={settings.lengths}
            trainer={trainer}
            onSaved={reload}
          />
        ) : !error ? (
          <Loading height={220} />
        ) : null}
      </Section>

      <Section title={t('client.progress.photos.section')}>
        {photos ? (
          <PhotosSection photos={photos} links={links} trainer={trainer} />
        ) : !error ? (
          <Loading height={200} />
        ) : null}
      </Section>

      <Section title={t('client.progress.checkIn.section')}>
        {checkIns ? <CheckInSection checkIns={checkIns} /> : !error ? <Loading height={120} /> : null}
      </Section>
    </ScrollView>
  );
}

// A card-shaped placeholder, after a short wait so fast loads show nothing.
function Loading({ height }: { height: number }) {
  const shown = useDelayed();
  return shown ? <Skeleton height={height} radius={Radius.large} /> : null;
}

// ---------- Body weight ----------

function WeightSection({
  weights,
  unit,
  trainer,
  onSaved,
}: {
  weights: BodyWeight[];
  unit: WeightUnit;
  trainer: boolean | null | undefined;
  onSaved: () => void;
}) {
  const [range, setRange] = useState<Range>('month');
  const [sheet, setSheet] = useState({ open: false, key: 0 });
  const [problem, setProblem] = useState<string | null>(null);
  const today = new Date();
  const latest = weights.at(-1) ?? null;

  // The change since about a month ago, when there is a weight 25 to 35 days back.
  const target = dayKey(addDays(today, -30));
  const monthAgo = weights
    .filter((w) => w.day >= dayKey(addDays(today, -35)) && w.day <= dayKey(addDays(today, -25)))
    .sort(
      (a, b) => Math.abs(Date.parse(a.day) - Date.parse(target)) - Math.abs(Date.parse(b.day) - Date.parse(target)),
    )[0];
  const change = latest && monthAgo ? fromKg(latest.weight_kg, unit) - fromKg(monthAgo.weight_kg, unit) : null;

  const cutoff = dayKey(addDays(today, -RANGE_DAYS[range]));
  const points = weights.filter((w) => w.day >= cutoff).map((w) => ({ day: w.day, value: fromKg(w.weight_kg, unit) }));
  const first = points[0];
  const last = points.at(-1);

  async function remove(w: BodyWeight) {
    const sure = await confirm(
      t('client.progress.weight.removeTitle'),
      t('client.progress.weight.removeBody', { day: fromDayKey(w.day) }),
      t('client.progress.weight.removeAction'),
    );
    if (!sure) return;
    setProblem(null);
    try {
      await deleteBodyWeight(w.day);
      onSaved();
    } catch (e) {
      setProblem(saveError(e, t('client.progress.weight.removeFailed')));
    }
  }

  return (
    <Card style={{ gap: Spacing.gutter }}>
      {latest ? (
        <View style={{ gap: Spacing.one }}>
          <Text variant="stat" style={Tabular}>
            {formatWeight(latest.weight_kg, unit)}
          </Text>
          <Text variant="footnote" tone="secondary">
            {t('client.progress.weight.latest', {
              changed: change === null ? 'no' : 'yes',
              change: signedNumber(change ?? 0, 1, 'plusMinusZero'),
              unit,
              days: 30,
              day: fromDayKey(latest.day),
            })}
          </Text>
        </View>
      ) : (
        <Body secondary>{t('client.progress.weight.empty')}</Body>
      )}
      <Segmented options={rangeOptions()} value={range} onChange={setRange} />
      <LineChart
        points={points}
        format={(v) => formatNumber(v, 1)}
        accessibilityLabel={
          first && last
            ? t('client.progress.weight.chart', { from: twoDecimals(first.value), to: twoDecimals(last.value), unit })
            : t('client.progress.weight.chartNone')
        }
      />
      <Button
        title={t('client.progress.weight.log')}
        icon="add"
        variant="secondary"
        onPress={() => setSheet((s) => ({ open: true, key: s.key + 1 }))}
        testID="log-weight"
      />
      {weights.length ? (
        <View>
          <Text variant="label" tone="secondary" style={{ marginBottom: Spacing.one }}>
            {t('client.progress.weight.recent')}
          </Text>
          {[...weights]
            .reverse()
            .slice(0, 5)
            .map((w, i, list) => (
              <View key={w.day} style={[styles.listRow, i < list.length - 1 && styles.listLine]}>
                <Text variant="callout" tone="secondary" style={styles.listDay}>
                  {dayMonth(w.day)}
                </Text>
                <Text variant="rowTitle" style={[Tabular, { flex: 1 }]}>
                  {formatWeight(w.weight_kg, unit)}
                </Text>
                <IconButton
                  icon="trash-outline"
                  tone="secondary"
                  label={t('client.progress.weight.remove', { day: fromDayKey(w.day) })}
                  onPress={() => remove(w)}
                  testID={`weight-remove-${i}`}
                  style={{ marginEnd: -Spacing.tight }}
                />
              </View>
            ))}
        </View>
      ) : null}
      <ErrorText>{problem}</ErrorText>
      <SeenBy trainer={trainer} />
      <Sheet
        visible={sheet.open}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        title={t('client.progress.weight.log')}>
        <WeightForm
          key={sheet.key}
          weights={weights}
          unit={unit}
          onSaved={() => {
            setSheet((s) => ({ ...s, open: false }));
            onSaved();
          }}
        />
      </Sheet>
    </Card>
  );
}

function WeightForm({ weights, unit, onSaved }: { weights: BodyWeight[]; unit: WeightUnit; onSaved: () => void }) {
  const [day, setDay] = useState(() => dayKey(new Date()));
  const existing = weights.find((w) => w.day === day) ?? null;
  const latest = weights.at(-1) ?? null;
  const [text, setText] = useState(existing ? weightInput(existing.weight_kg, unit) : '');
  // Typed by the person. A prefilled weight saved as it is keeps its exact kg.
  const [typed, setTyped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function changeDay(next: string) {
    setDay(next);
    setProblem(null);
    const found = weights.find((w) => w.day === next);
    if (found) {
      setText(weightInput(found.weight_kg, unit));
      setTyped(false);
    } else if (!typed) {
      setText('');
    }
  }

  async function save() {
    setProblem(null);
    const value = parseNumber(text);
    const kg =
      !typed && existing && text === weightInput(existing.weight_kg, unit)
        ? existing.weight_kg
        : value === null
          ? null
          : toKg(value, unit);
    if (kg === null || kg < 20 || kg > 400) {
      return setProblem(t('client.progress.weight.range', { ...inwards(fromKg(20, unit), fromKg(400, unit)), unit }));
    }
    setBusy(true);
    try {
      await saveBodyWeight(day, kg);
      onSaved();
    } catch (e) {
      setProblem(saveError(e));
      setBusy(false);
    }
  }

  return (
    <>
      <DaySwitcher day={day} onChange={changeDay} daysBack={365} />
      <TextField
        label={t('client.progress.weight.field', { unit })}
        value={text}
        onChangeText={(typed) => {
          setText(typed);
          setTyped(true);
        }}
        keyboardType="decimal-pad"
        // The last weight logged, as the measurements show theirs; nothing made up.
        placeholder={latest ? weightInput(latest.weight_kg, unit) : undefined}
        onSubmitEditing={save}
      />
      {existing ? (
        <Text variant="footnote" tone="secondary">
          {t('client.progress.weight.replaces', { weight: formatWeight(existing.weight_kg, unit) })}
        </Text>
      ) : null}
      <ErrorText>{problem}</ErrorText>
      <Button title={t('client.progress.save')} onPress={save} loading={busy} />
    </>
  );
}

// ---------- Measurements ----------

function MeasurementsSection({
  measurements,
  lengths,
  trainer,
  onSaved,
}: {
  measurements: Measurements[];
  lengths: LengthUnit;
  trainer: boolean | null | undefined;
  onSaved: () => void;
}) {
  const [chart, setChart] = useState<MeasurementKey>('waist_cm');
  const [sheet, setSheet] = useState({ open: false, key: 0 });
  // Three tiles to a row; two with larger text, so a value like "75.5 cm" is never cut.
  const perRow = useWindowDimensions().fontScale > 1.15 ? 2 : 3;
  const rows: (typeof MEASUREMENTS)[number][][] = [];
  for (let i = 0; i < MEASUREMENTS.length; i += perRow) rows.push(MEASUREMENTS.slice(i, i + perRow));

  const points = measurements
    .filter((m) => m[chart] !== null)
    .map((m) => ({ day: m.day, value: fromCm(m[chart] ?? 0, lengths) }));
  const first = points[0];
  const last = points.at(-1);
  const labels = measurementLabels();

  return (
    <Card style={{ gap: Spacing.gutter }}>
      <View style={styles.tiles}>
        {rows.map((row) => (
          <View key={row[0].key} style={styles.tileRow}>
            {row.map(({ key, label }) => {
              const values = measurements.filter((m) => m[key] !== null);
              const latest = values.at(-1)?.[key] ?? null;
              const start = values[0]?.[key] ?? null;
              const change =
                latest !== null && start !== null && values.length > 1
                  ? fromCm(latest, lengths) - fromCm(start, lengths)
                  : null;
              return (
                <View key={key} style={styles.tile}>
                  <Text variant="footnote" tone="secondary" numberOfLines={2}>
                    {t(label)}
                  </Text>
                  <Text variant="rowTitle" style={[Tabular, { ...fontOf('textSemi') }]} numberOfLines={1}>
                    {formatLength(latest, lengths).replace(/ (?=\S+$)/, '\u00a0')}
                  </Text>
                  {change !== null ? (
                    <Text variant="footnote" tone="secondary" style={Tabular} numberOfLines={2}>
                      {t('client.progress.measure.change', { change: signedNumber(change, 1, 'plusMinusZero'), unit: lengths })}
                    </Text>
                  ) : null}
                </View>
              );
            })}
            {/* A short last row's tiles stay the size of those above. */}
            {Array.from({ length: perRow - row.length }, (_, i) => (
              <View key={i} style={styles.tileSpacer} />
            ))}
          </View>
        ))}
      </View>
      {measurements.length ? (
        <>
          <Chips
            options={labels}
            value={chart}
            onChange={(k) => k && setChart(k)}
            background={Colors.surface}
            testIDPrefix="measure-chip-"
          />
          <LineChart
            points={points}
            format={(v) => formatNumber(v, 1)}
            accessibilityLabel={
              first && last
                ? t('client.progress.measure.chart', {
                    measure: chart,
                    from: twoDecimals(first.value),
                    to: twoDecimals(last.value),
                    unit: lengths,
                  })
                : t('client.progress.measure.chartNone', { measure: chart })
            }
          />
        </>
      ) : (
        <Body secondary>{t('client.progress.measure.empty')}</Body>
      )}
      <Button
        title={t('client.progress.measure.add')}
        icon="add"
        variant="secondary"
        onPress={() => setSheet((s) => ({ open: true, key: s.key + 1 }))}
        testID="add-measurements"
      />
      <SeenBy trainer={trainer} />
      <Sheet
        visible={sheet.open}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        title={t('client.progress.measure.add')}>
        <MeasurementsForm
          key={sheet.key}
          measurements={measurements}
          lengths={lengths}
          onSaved={() => {
            setSheet((s) => ({ ...s, open: false }));
            onSaved();
          }}
        />
      </Sheet>
    </Card>
  );
}

type Texts = Record<MeasurementKey, string>;

function textsFor(row: Measurements | null, lengths: LengthUnit): Texts {
  const texts = {} as Texts;
  for (const { key } of MEASUREMENTS) {
    const value = row?.[key] ?? null;
    texts[key] = value === null ? '' : trim(fromCm(value, lengths));
  }
  return texts;
}

function MeasurementsForm({
  measurements,
  lengths,
  onSaved,
}: {
  measurements: Measurements[];
  lengths: LengthUnit;
  onSaved: () => void;
}) {
  const [day, setDay] = useState(() => dayKey(new Date()));
  const existing = measurements.find((m) => m.day === day) ?? null;
  const [texts, setTexts] = useState<Texts>(() => textsFor(existing, lengths));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The latest of each, as a hint in the empty fields.
  const newest: Measurements = { day, waist_cm: null, hips_cm: null, chest_cm: null, arm_cm: null, thigh_cm: null };
  for (const { key } of MEASUREMENTS) newest[key] = measurements.findLast((m) => m[key] !== null)?.[key] ?? null;
  const latest = textsFor(newest, lengths);

  function changeDay(next: string) {
    setDay(next);
    setProblem(null);
    setTexts(textsFor(measurements.find((m) => m.day === next) ?? null, lengths));
  }

  async function save() {
    setProblem(null);
    const prefilled = textsFor(existing, lengths);
    const row: Measurements = { day, waist_cm: null, hips_cm: null, chest_cm: null, arm_cm: null, thigh_cm: null };
    for (const { key, min, max } of MEASUREMENTS) {
      const text = texts[key].trim();
      if (!text) continue;
      // A value left as it was keeps its exact cm.
      const kept = existing?.[key] ?? null;
      const value =
        kept !== null && text === prefilled[key]
          ? kept
          : (() => {
              const typed = parseNumber(text);
              return typed === null ? null : toCm(typed, lengths);
            })();
      if (value === null || value < min || value > max) {
        return setProblem(
          t('client.progress.measure.range', {
            measure: key,
            ...inwards(fromCm(min, lengths), fromCm(max, lengths)),
            unit: lengths,
          }),
        );
      }
      row[key] = value;
    }
    if (MEASUREMENTS.every(({ key }) => row[key] === null)) return setProblem(t('client.progress.measure.none'));
    setBusy(true);
    try {
      await saveMeasurements(row);
      onSaved();
    } catch (e) {
      setProblem(saveError(e));
      setBusy(false);
    }
  }

  return (
    <>
      <DaySwitcher day={day} onChange={changeDay} daysBack={365} />
      {MEASUREMENTS.map(({ key }) => (
        <TextField
          key={key}
          label={t('client.progress.measure.field', { measure: key, unit: lengths })}
          value={texts[key]}
          onChangeText={(typed) => setTexts((old) => ({ ...old, [key]: typed }))}
          keyboardType="decimal-pad"
          placeholder={latest[key] || '–'}
          testID={`measure-${key}`}
        />
      ))}
      {existing ? (
        <Text variant="footnote" tone="secondary">
          {t('client.progress.measure.replaces')}
        </Text>
      ) : null}
      <ErrorText>{problem}</ErrorText>
      <Button title={t('client.progress.save')} onPress={save} loading={busy} testID="measure-save" />
    </>
  );
}

// ---------- Photos ----------

function PhotosSection({
  photos,
  links,
  trainer,
}: {
  photos: ProgressPhoto[];
  links: Map<string, SignedPhoto>;
  trainer: boolean | null | undefined;
}) {
  // The newest of each pose.
  const latest = POSES.map((pose) => ({ pose, photo: photos.find((p) => p.pose === pose.key) ?? null }));
  return (
    <Card style={{ gap: Spacing.gutter }}>
      {photos.length ? (
        <>
          <View style={styles.thumbs}>
            {latest.map(({ pose, photo }) => {
              const link = photo ? links.get(photo.path) : undefined;
              return (
                <Pressable
                  key={pose.key}
                  accessibilityRole="button"
                  accessibilityLabel={
                    photo
                      ? t('client.progress.photos.photoOf', { pose: pose.key, day: fromDayKey(photo.day) })
                      : t('client.progress.photos.add', { pose: pose.key })
                  }
                  onPress={() => router.push('/progress/photos')}
                  style={styles.thumbWrap}>
                  <View style={styles.thumb}>
                    {photo && link ? (
                      <Image
                        source={{ uri: link.url, cacheKey: photo.path }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons name="body-outline" size={28} color={Colors.textSecondary} />
                    )}
                  </View>
                  <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }} numberOfLines={3}>
                    {photo
                      ? t('client.progress.photos.title', { pose: pose.key, day: fromDayKey(photo.day) })
                      : t(pose.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Button
            title={t('client.progress.photos.seeAll')}
            variant="secondary"
            onPress={() => router.push('/progress/photos')}
          />
        </>
      ) : (
        <>
          <Body secondary>{t('client.progress.photos.empty')}</Body>
          <Button
            title={t('client.progress.photos.addFirst')}
            variant="secondary"
            onPress={() => router.push('/progress/photos')}
          />
        </>
      )}
      <SeenBy trainer={trainer} photos />
    </Card>
  );
}

// ---------- Weekly check-in ----------

function CheckInSection({ checkIns }: { checkIns: CheckIn[] }) {
  const week = checkInWeekKey();
  const current = checkIns.find((c) => c.week_start === week);
  const replies = checkIns
    .flatMap((c) => c.replies)
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, 2);
  return (
    <Card style={{ gap: Spacing.gutter }}>
      {current ? (
        <View style={styles.listRow}>
          <Ionicons name="checkmark-circle-outline" size={22} color={Colors.success} />
          <Text variant="callout" style={{ flex: 1 }}>
            {t('client.progress.checkIn.done', { week: fromDayKey(week) })}
          </Text>
          <Button
            title={t('client.progress.checkIn.edit')}
            variant="ghost"
            size="small"
            accessibilityLabel={t('client.progress.checkIn.editSpoken')}
            onPress={() => router.push('/progress/check-in')}
          />
        </View>
      ) : (
        <>
          <Body>{t('client.progress.checkIn.ask')}</Body>
          <Button title={t('client.progress.checkIn.start')} onPress={() => router.push('/progress/check-in')} />
        </>
      )}
      {replies.map((r) => (
        <Text key={`${r.trainer_id}-${r.updated_at}`} variant="callout" numberOfLines={3}>
          <T
            k="client.progress.checkIn.reply"
            args={{ who: replyWho(r.trainer_name), name: r.trainer_name, body: r.body }}
            tags={{ who: Bold }}
          />
        </Text>
      ))}
      {checkIns.length ? (
        <Button
          title={t('client.progress.checkIn.seeAll')}
          variant="ghost"
          size="small"
          onPress={() => router.push('/progress/check-in')}
          style={{ alignSelf: 'flex-start', marginStart: -14 }}
        />
      ) : null}
    </Card>
  );
}

function Bold(chunk: ReactNode) {
  return <Text style={{ ...fontOf('textSemi') }}>{chunk}</Text>;
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.gutter,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 48,
  },
  listLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  listDay: {
    width: 72,
  },
  tiles: {
    gap: Spacing.two,
  },
  tileRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  // Same padding as a tile, so all three in a row get the same width.
  tileSpacer: {
    flex: 1,
    paddingHorizontal: Spacing.tight,
  },
  tile: {
    flex: 1,
    gap: 2,
    paddingHorizontal: Spacing.tight,
    paddingVertical: Spacing.tight,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    backgroundColor: Colors.tint,
  },
  thumbs: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  thumbWrap: {
    flex: 1,
    gap: Spacing.two,
  },
  thumb: {
    aspectRatio: 3 / 4,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
}));
