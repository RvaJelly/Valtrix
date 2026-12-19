import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { BookingPreviewSheet } from '@/components/booking-preview-sheet';
import { Chips } from '@/components/chips';
import { HoursSheet } from '@/components/hours-sheet';
import { LengthsSheet } from '@/components/lengths-sheet';
import { ProfileWait, SettingsPage } from '@/components/settings-parts';
import { Sheet } from '@/components/sheet';
import { StickyFooter } from '@/components/sticky-footer';
import { TimeZoneSheet } from '@/components/time-zone-sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Divider,
  ErrorText,
  Group,
  IconButton,
  ListRow,
  Notice,
  Section,
  Segmented,
  SkeletonRows,
  Text,
  TextField,
  useDelayed,
} from '@/components/ui';
import { fontOf, Spacing, Tabular } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { align } from '@/i18n/direction';
import { useAuth } from '@/lib/auth';
import {
  DEFAULT_RULES,
  durationArgs,
  loadRules,
  saveRules,
  type BookingRules,
  type HoursRange,
} from '@/lib/booking-rules';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { listText, unitText } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { dayHours, durationWords, hoursProblem, normaliseHours, rangeText } from '@/lib/hours';
import { useLeaveGuard } from '@/lib/leave-guard';
import { weekdayCode, weekdayName } from '@/lib/repeat-rules';
import { supabase } from '@/lib/supabase';
import { HOME_ZONE, zoneCity } from '@/lib/zones';

type Mode = 'off' | 'approve' | 'auto';
type Picker = 'lengths' | 'notice' | 'horizon' | 'gap' | 'cancel' | 'place' | 'zone' | 'preview';
type Day = HoursRange['day'];

const DAYS: Day[] = [1, 2, 3, 4, 5, 6, 7];

const MODE_NOTES = {
  off: 'coach.booking.modeNote.off',
  approve: 'coach.booking.modeNote.approve',
  auto: 'coach.booking.modeNote.auto',
} as const satisfies Record<Mode, string>;

// The choices of each rule, in minutes (Book up to: in days). Their words are read when the sheet is drawn.
const NOTICE = [60, 120, 720, 1440, 2880];
const HORIZON = [7, 14, 28, 56, 84];
const GAP = [10, 15, 30];
const CANCEL = [120, 720, 1440, 2880];
const STEPS = ['15', '30', '60'] as const;

// Lengths of time as choices: minutes (or days) to words, after the choice for none when there is one.
function choices(values: number[], words: (value: number) => string, none?: [key: string, label: string]) {
  return { ...(none ? { [none[0]]: none[1] } : {}), ...Object.fromEntries(values.map((v) => [String(v), words(v)])) };
}

// A saved value that isn't one of the choices still shows, as itself.
function withValue(options: Record<string, string>, key: string, label: string) {
  return key in options ? options : { ...options, [key]: label };
}

// '1 week', '3 days': how far ahead, from days.
const horizonWords = (days: number) => durationWords(days * 1440);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Settings › Online booking: whether clients you train can book your open times in Voltrix, your
// weekly hours, and the rules for what they can book. Saved together with the button at the bottom.
export default function OnlineBooking() {
  const { profileStatus } = useAuth();
  if (profileStatus !== 'fresh')
    return (
      <SettingsPage>
        <ProfileWait message={t('coach.booking.loadFailed')} />
      </SettingsPage>
    );
  return <BookingForm />;
}

function BookingForm() {
  const large = useWindowDimensions().fontScale > 1.15;
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const savedZone = profile?.time_zone || HOME_ZONE;
  const [saved, setSaved] = useState<BookingRules | null>(null);
  const [draft, setDraft] = useState<BookingRules>(DEFAULT_RULES);
  const [zone, setZone] = useState(savedZone);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [hoursDay, setHoursDay] = useState<Day | null>(null);
  const [place, setPlace] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showSkeleton = useDelayed(300);
  const loads = useRef(0);

  const changed = !!saved && (!same(draft, saved) || zone !== savedZone);
  useLeaveGuard(changed && !saving);

  const load = useCallback(() => {
    const id = ++loads.current;
    return loadRules().then(
      (rules) => {
        if (id !== loads.current) return;
        const tidy = { ...rules, hours: normaliseHours(rules.hours) };
        setSaved(tidy);
        setDraft(tidy);
        setFailed(false);
      },
      () => {
        if (id === loads.current) setFailed(true);
      },
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  function set(patch: Partial<BookingRules>) {
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  }

  function chooseMode(mode: Mode) {
    if (mode === 'off') set({ enabled: false });
    else set({ enabled: true, mode });
  }

  // ---------- Hours ----------

  const dayRanges = (day: Day | null) =>
    day ? draft.hours.filter((r) => r.day === day).map(({ from, to }) => ({ from, to })) : [];

  function setDayRanges(day: Day, ranges: { from: string; to: string }[]) {
    set({ hours: [...draft.hours.filter((r) => r.day !== day), ...ranges.map((r) => ({ day, ...r }))] });
  }

  function closeHours() {
    setHoursDay(null);
    // Sorted, and touching ones joined, once the day is done.
    setDraft((d) => ({ ...d, hours: normaliseHours(d.hours) }));
  }

  function copyToWeekdays() {
    if (!hoursDay) return;
    const ranges = dayRanges(hoursDay);
    const others = draft.hours.filter((r) => r.day > 5);
    const weekdays = ([1, 2, 3, 4, 5] as Day[]).flatMap((day) => ranges.map((r) => ({ day, ...r })));
    set({ hours: [...others, ...weekdays] });
    haptic.success();
    toast(t('coach.booking.copied'));
  }

  // ---------- Save ----------

  async function save() {
    if (!profile || !saved || saving) return;
    setError(null);
    const problem = hoursProblem(draft.hours);
    if (problem) {
      haptic.warning();
      return setError(problem);
    }
    if (draft.enabled && !draft.hours.length) {
      const add = await confirm(
        t('coach.booking.addFirst.title'),
        t('coach.booking.addFirst.body'),
        t('coach.booking.addFirst.confirm'),
      );
      if (add) return setHoursDay(1);
    }
    setSaving(true);
    if (zone !== savedZone) {
      const { error: failure } = await supabase.from('profiles').update({ time_zone: zone }).eq('id', profile.id);
      if (failure) {
        setSaving(false);
        haptic.warning();
        return setError(
          failure.code === '23514' || failure.code === '22023'
            ? t('coach.booking.zoneUnknown')
            : plainError(failure, t('coach.booking.saveFailed')),
        );
      }
      await refreshProfile();
    }
    const rules = { ...draft, hours: normaliseHours(draft.hours), location: draft.location?.trim() || null };
    try {
      await saveRules(rules);
    } catch (e) {
      setSaving(false);
      haptic.warning();
      const text = String((e as { message?: unknown })?.message ?? '');
      return setError(
        text.includes('location_check')
          ? t('coach.booking.tooLong')
          : text.includes('hours_check')
            ? t('coach.booking.checkHours')
            : plainError(e, t('coach.booking.saveFailed')),
      );
    }
    haptic.success();
    setSaved(rules);
    setDraft(rules);
    setSaving(false);
    toast(t('coach.booking.saved'));
  }

  // ---------- Page ----------

  if (failed && !saved)
    return (
      <SettingsPage>
        <Notice tone="danger" action={{ label: t('coach.booking.tryAgain'), onPress: retry, loading: retrying }}>
          {t('coach.booking.loadFailed')}
        </Notice>
      </SettingsPage>
    );
  if (!saved) return <SettingsPage>{showSkeleton ? <SkeletonRows count={8} /> : null}</SettingsPage>;

  const mode: Mode = draft.enabled ? draft.mode : 'off';
  const dim = draft.enabled ? null : { opacity: 0.55 };
  const cancelKey = draft.cancel_minutes == null ? 'none' : String(draft.cancel_minutes);
  // The gap's choices, with a saved gap that isn't one of them; the row shows the chosen one's words.
  const gapOptions = withValue(
    choices(GAP, (m) => unitText(m, 'minute'), ['0', t('coach.booking.gap.none')]),
    String(draft.buffer_minutes),
    unitText(draft.buffer_minutes, 'minute'),
  );
  // One day's hours, one stretch a line: each range on its own, never the joined list taken apart (formats.md 3.7).
  const dayLines = (day: Day) => {
    const mine = normaliseHours(draft.hours).filter((r) => r.day === day);
    return mine.length ? mine.map((r) => rangeText(r.from, r.to)).join('\n') : dayHours(draft.hours, day);
  };
  const dayHoursOpen = (day: Day) => draft.hours.some((r) => r.day === day);
  const trailing = (text: string, lines = 2) => (
    <Text variant="callout" tone="secondary" numberOfLines={lines} style={[Tabular, { textAlign: align('end') }]}>
      {text}
    </Text>
  );

  return (
    <SettingsPage
      footer={
        <StickyFooter>
          <ErrorText>{error}</ErrorText>
          <Button
            title={t('coach.booking.save')}
            onPress={save}
            loading={saving}
            disabled={!changed}
            testID="booking-save"
          />
        </StickyFooter>
      }>
      <View style={{ gap: Spacing.tight }}>
        <Segmented
          options={[
            { value: 'off', label: t('coach.booking.mode.off') },
            { value: 'approve', label: t('coach.booking.mode.approve') },
            { value: 'auto', label: t('coach.booking.mode.auto') },
          ]}
          value={mode}
          onChange={chooseMode}
          testID="booking-mode"
        />
        <Text variant="footnote" tone="secondary" testID="booking-mode-note">
          {t(MODE_NOTES[mode])}
        </Text>
        {draft.enabled ? (
          <Text variant="footnote" tone="secondary">
            {t('coach.booking.onHome')}
          </Text>
        ) : (
          <Text variant="footnote" tone="secondary">
            {t('coach.booking.offExplain')}
          </Text>
        )}
      </View>

      <Section title={t('coach.booking.hours.title')} style={dim}>
        <Group>
          {DAYS.map((day, i) => (
            <ListRow
              key={day}
              title={weekdayName(day)}
              // One stretch of hours a line, so a split day reads as two clean times. With large text
              // the hours go under the day, so "Wednesday" keeps the row's width.
              subtitle={large ? dayHours(draft.hours, day) : undefined}
              subtitleLines={4}
              trailing={large ? undefined : trailing(dayLines(day), 4)}
              onPress={() => setHoursDay(day)}
              accessibilityLabel={t('coach.booking.hours.daySpoken', {
                state: dayHoursOpen(day) ? 'open' : 'closed',
                weekday: weekdayCode(day),
                hours: dayHoursOpen(day) ? dayHours(draft.hours, day) : '',
              })}
              testID={`booking-day-${day}`}
              last={i === DAYS.length - 1}
            />
          ))}
        </Group>
        <Text variant="footnote" tone="secondary">
          {t('coach.booking.hours.note', { city: zoneCity(zone) })}
        </Text>
      </Section>

      <Section title={t('coach.booking.rules.title')} style={dim}>
        <Group>
          <ListRow
            title={t('coach.booking.lengths.title')}
            titleLines={0}
            trailing={trailing(
              listText(
                draft.lengths.map((m) => unitText(m, 'minute')),
                'unit',
              ),
            )}
            onPress={() => setPicker('lengths')}
            testID="booking-lengths"
          />
          <ListRow
            title={t('coach.booking.notice.title')}
            titleLines={0}
            trailing={trailing(t('coach.booking.notice.ahead', durationArgs(draft.notice_minutes)))}
            onPress={() => setPicker('notice')}
            testID="booking-notice"
          />
          <ListRow
            title={t('coach.booking.horizon.title')}
            titleLines={0}
            trailing={trailing(t('coach.booking.horizon.ahead', durationArgs(draft.horizon_days * 1440)))}
            onPress={() => setPicker('horizon')}
            testID="booking-horizon"
          />
          <View style={{ paddingHorizontal: Spacing.gutter, paddingVertical: Spacing.tight, gap: Spacing.two }}>
            <Text variant="rowTitle">{t('coach.booking.step.title')}</Text>
            <Segmented
              options={STEPS.map((value) => ({ value, label: unitText(Number(value), 'minute') }))}
              value={String(draft.step_minutes) as '15' | '30' | '60'}
              onChange={(v) => set({ step_minutes: Number(v) as 15 | 30 | 60 })}
              testID="booking-step"
            />
          </View>
          <Divider inset={Spacing.gutter} />
          <ListRow
            title={t('coach.booking.gap.title')}
            titleLines={0}
            trailing={trailing(gapOptions[String(draft.buffer_minutes)])}
            onPress={() => setPicker('gap')}
            testID="booking-gap"
          />
          <ListRow
            title={t('coach.booking.cancel.title')}
            titleLines={0}
            trailing={trailing(
              cancelKey === 'none'
                ? t('coach.booking.cancel.none')
                : t('coach.booking.cancel.until', durationArgs(draft.cancel_minutes ?? 0)),
            )}
            onPress={() => setPicker('cancel')}
            testID="booking-cancel"
          />
          <View style={{ paddingHorizontal: Spacing.gutter, paddingVertical: Spacing.two, gap: Spacing.one }}>
            <HoldStepper
              value={draft.max_ahead}
              onLess={() => set({ max_ahead: Math.max(1, draft.max_ahead - 1) })}
              onMore={() => set({ max_ahead: Math.min(20, draft.max_ahead + 1) })}
            />
            <Text variant="footnote" tone="secondary">
              {t('coach.booking.hold.note')}
            </Text>
          </View>
          <Divider inset={Spacing.gutter} />
          <ListRow
            title={t('coach.booking.place.title')}
            titleLines={0}
            trailing={trailing(draft.location?.trim() || t('coach.booking.place.none'))}
            onPress={() => {
              setPlace(draft.location ?? '');
              setPicker('place');
            }}
            testID="booking-place"
          />
          <ListRow
            title={t('coach.booking.zone.title')}
            titleLines={0}
            trailing={trailing(zoneCity(zone))}
            onPress={() => setPicker('zone')}
            testID="booking-zone"
          />
          <ListRow
            title={t('coach.booking.preview.title')}
            titleLines={0}
            onPress={() => setPicker('preview')}
            testID="booking-preview"
            last
          />
        </Group>
      </Section>

      <HoursSheet
        day={hoursDay}
        ranges={dayRanges(hoursDay)}
        onChange={(ranges) => hoursDay && setDayRanges(hoursDay, ranges)}
        onCopy={copyToWeekdays}
        onClose={closeHours}
      />
      <LengthsSheet
        visible={picker === 'lengths'}
        lengths={draft.lengths}
        onChange={(lengths) => set({ lengths })}
        onClose={() => setPicker(null)}
      />
      <ChoiceSheet
        visible={picker === 'notice'}
        title={t('coach.booking.notice.title')}
        options={withValue(
          choices(NOTICE, durationWords, ['0', t('coach.booking.notice.none')]),
          String(draft.notice_minutes),
          durationWords(draft.notice_minutes),
        )}
        value={String(draft.notice_minutes)}
        onChoose={(v) => set({ notice_minutes: Number(v) })}
        onClose={() => setPicker(null)}
        note={t('coach.booking.notice.note')}
        testIDPrefix="notice-"
      />
      <ChoiceSheet
        visible={picker === 'horizon'}
        title={t('coach.booking.horizon.title')}
        options={withValue(choices(HORIZON, horizonWords), String(draft.horizon_days), horizonWords(draft.horizon_days))}
        value={String(draft.horizon_days)}
        onChoose={(v) => set({ horizon_days: Number(v) })}
        onClose={() => setPicker(null)}
        note={t('coach.booking.horizon.note')}
        testIDPrefix="horizon-"
      />
      <ChoiceSheet
        visible={picker === 'gap'}
        title={t('coach.booking.gap.title')}
        options={gapOptions}
        value={String(draft.buffer_minutes)}
        onChoose={(v) => set({ buffer_minutes: Number(v) })}
        onClose={() => setPicker(null)}
        note={t('coach.booking.gap.note')}
        testIDPrefix="gap-"
      />
      <ChoiceSheet
        visible={picker === 'cancel'}
        title={t('coach.booking.cancel.title')}
        options={withValue(
          choices(CANCEL, durationWords, ['none', t('coach.booking.cancel.none')]),
          cancelKey,
          durationWords(draft.cancel_minutes ?? 0),
        )}
        value={cancelKey}
        onChoose={(v) => set({ cancel_minutes: v === 'none' ? null : Number(v) })}
        onClose={() => setPicker(null)}
        note={t('coach.booking.cancel.note')}
        testIDPrefix="cancel-"
      />
      <Sheet visible={picker === 'place'} onClose={() => setPicker(null)} title={t('coach.booking.place.title')}>
        <TextField
          label={t('coach.booking.place.label')}
          optional
          value={place}
          onChangeText={setPlace}
          maxLength={200}
          autoCapitalize="words"
          placeholder={t('coach.booking.place.placeholder')}
          enterKeyHint="done"
          onSubmitEditing={() => {
            set({ location: place.trim() || null });
            setPicker(null);
          }}
          testID="booking-place-field"
        />
        <Text variant="footnote" tone="secondary">
          {t('coach.booking.place.note')}
        </Text>
        <Button
          title={t('coach.booking.done')}
          variant="secondary"
          onPress={() => {
            set({ location: place.trim() || null });
            setPicker(null);
          }}
          testID="booking-place-done"
        />
      </Sheet>
      <TimeZoneSheet
        visible={picker === 'zone'}
        value={zone}
        onChoose={(z) => {
          setError(null);
          setZone(z);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
      <BookingPreviewSheet
        visible={picker === 'preview'}
        onClose={() => setPicker(null)}
        lengths={saved.lengths}
        notice={saved.notice_minutes}
        zone={savedZone}
        unsaved={changed}
      />
    </SettingsPage>
  );
}

// The − value + control of components/stepper.tsx, with a label that wraps instead of being cut at two lines. When the
// label would get less than a third of the row beside the buttons (a narrow phone, a longer language), the buttons go
// under it, at the end of the row.
function HoldStepper({ value, onLess, onMore }: { value: number; onLess: () => void; onMore: () => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two }} testID="booking-hold">
      <Text variant="rowTitle" style={{ flex: 1, minWidth: '33%' }}>
        {t('coach.booking.hold.title')}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginStart: 'auto' }}>
        <IconButton
          icon="remove"
          variant="tonal"
          label={t('coach.booking.hold.less')}
          onPress={() => {
            haptic.select();
            onLess();
          }}
          disabled={value <= 1}
          testID="booking-hold-less"
        />
        <Text
          variant="body"
          accessibilityLabel={t('coach.booking.hold.spoken', { count: value })}
          accessibilityLiveRegion="polite"
          style={[Tabular, { minWidth: 92, textAlign: 'center', ...fontOf('textSemi') }]}>
          {fmt().number(value)}
        </Text>
        <IconButton
          icon="add"
          variant="tonal"
          label={t('coach.booking.hold.more')}
          onPress={() => {
            haptic.select();
            onMore();
          }}
          disabled={value >= 20}
          testID="booking-hold-more"
        />
      </View>
    </View>
  );
}

function ChoiceSheet({
  visible,
  title,
  options,
  value,
  onChoose,
  onClose,
  note,
  testIDPrefix,
}: {
  visible: boolean;
  title: string;
  options: Record<string, string>;
  value: string;
  onChoose: (value: string) => void;
  onClose: () => void;
  note: string;
  testIDPrefix: string;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Chips
        options={options}
        value={value}
        onChange={(v) => {
          if (v) onChoose(v);
          onClose();
        }}
        wrap
        testIDPrefix={testIDPrefix}
      />
      <Text variant="footnote" tone="secondary">
        {note}
      </Text>
    </Sheet>
  );
}
