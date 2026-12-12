import { useState } from 'react';
import { View } from 'react-native';

import { DayPickSheet } from '@/components/day-pick-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, IconTile, ListRow, Text } from '@/components/ui';
import { Colors, Spacing, Tabular } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { dayMonth } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { refreshReminders } from '@/lib/reminders';
import { clockTime, untilDay, untilOptions, weekdayCode } from '@/lib/repeat-rules';
import { removeSessions, setRepeatEnd, type Repeat } from '@/lib/repeats';
import { supabase } from '@/lib/supabase';
import { addDaysKey, dayFromKey, zonedParts } from '@/lib/zones';

// A repeat's last day as a message's arguments: { end: 'until', last } or { end: 'none' } (no end date).
export function repeatEndArgs(r: Pick<Repeat, 'ends_on'>): { end: 'until' | 'none'; last: Date } {
  return r.ends_on ? { end: 'until', last: dayFromKey(r.ends_on) } : { end: 'none', last: new Date(0) };
}

// The choices for when a repeat ends (untilOptions, lib/repeat-rules.ts), one row each, a mark on the chosen one. Rows
// rather than chips in a wrapping row: a row's place does not depend on how long the other labels are, so the sheet
// is laid out the same in every language, and its mirror image right to left (design-worldwide 5, 12.1).
export function UntilRows({
  options,
  value,
  onChange,
  testIDPrefix,
}: {
  options: Record<string, string>;
  value: string | null;
  onChange: (value: string) => void;
  // Each row's test id is this followed by its key.
  testIDPrefix: string;
}) {
  const keys = Object.keys(options);
  return (
    <Group style={{ backgroundColor: Colors.tint }}>
      {keys.map((key, i) => {
        const chosen = key === value;
        return (
          <ListRow
            key={key}
            title={options[key]}
            titleLines={0}
            trailing={chosen ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
            chevron={false}
            compact
            onPress={() => {
              if (!chosen) haptic.select();
              onChange(key);
            }}
            accessibilityState={{ selected: chosen }}
            testID={`${testIDPrefix}${key}`}
            last={i === keys.length - 1}
          />
        );
      })}
    </Group>
  );
}

// A repeat booking from one of its sessions: change this and later ones, when it ends, or stop it.
export function RepeatSheet({
  visible,
  repeat,
  person,
  first,
  onClose,
  onChangeLater,
  onStop,
  onEnded,
}: {
  visible: boolean;
  repeat: Repeat | null;
  // Who sees a change in Voltrix: a client with their first name, a client whose name couldn't be read, or nobody
  // (time the trainer booked for themselves).
  person: 'named' | 'unknown' | 'own';
  first: string;
  onClose: () => void;
  onChangeLater: () => void;
  onStop: () => void;
  // The repeat's end changed (and maybe sessions went): the page reloads.
  onEnded: (endsOn: string | null) => void;
}) {
  const toast = useToast();
  const [step, setStep] = useState<'main' | 'until'>('main');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setStep('main');
      setError(null);
    }
  }
  if (!repeat) return <Sheet visible={false} onClose={onClose} />;
  const r = repeat;

  // Sets the last day; booked sessions after it are named in a confirm first, then removed.
  async function setEnd(last: string | null) {
    if (busy) return;
    setError(null);
    if (last) {
      const { data, error: failure } = await supabase
        .from('sessions')
        .select('id, starts_at')
        .eq('series_id', r.id)
        .eq('status', 'scheduled');
      if (failure) return setError(plainError(failure));
      const after = ((data ?? []) as { starts_at: string }[]).filter(
        (s) => zonedParts(new Date(s.starts_at), r.time_zone).day > last,
      ).length;
      if (after) {
        const ok = await confirm(
          t('coach.calendar.repeat.removeAsk.title', { count: after }),
          t('coach.calendar.repeat.removeAsk.body', { last: dayFromKey(last), person, first }),
          t('coach.calendar.repeat.removeAsk.confirm'),
        );
        if (!ok) return;
      }
    }
    setBusy(true);
    let ids: string[];
    try {
      ids = await setRepeatEnd(r.id, last);
    } catch (e) {
      setBusy(false);
      haptic.warning();
      return setError(plainError(e, t('coach.calendar.repeat.endFailed')));
    }
    const ends = last ? ({ end: 'until', last: dayFromKey(last) } as const) : ({ end: 'none', last: new Date(0) } as const);
    try {
      await removeSessions(ids);
      haptic.success();
      toast(t('coach.calendar.repeat.ended', { ...ends, removed: ids.length }));
    } catch {
      haptic.warning();
      toast(t('coach.calendar.repeat.endedLeft', { ...ends, remaining: ids.length }), {
        action: {
          label: t('coach.calendar.tryAgain'),
          onPress: () =>
            removeSessions(ids).then(
              () => onEnded(last),
              () => {},
            ),
        },
      });
    }
    if (ids.length) refreshReminders();
    setBusy(false);
    onEnded(last);
    onClose();
  }

  function chooseUntil(v: string | null) {
    if (!v) return;
    if (v === 'pick') return setPicking(true);
    setEnd(v === 'none' ? null : untilDay(r.starts_on, Number(v.slice(1))));
  }

  const untilKey = r.ends_on == null ? 'none' : 'pick';
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('coach.calendar.repeat.every', { weekday: weekdayCode(r.weekday), start: clockTime(r.start_time) })}>
      <Text variant="callout" tone="secondary" style={{ marginTop: -Spacing.two }}>
        {t('coach.calendar.repeat.span', { from: dayFromKey(r.starts_on), ...repeatEndArgs(r) })}
      </Text>
      {step === 'main' ? (
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('coach.calendar.repeat.changeLater')}
            titleLines={0}
            leading={<IconTile icon="create-outline" />}
            onPress={onChangeLater}
            testID="repeat-change"
          />
          <ListRow
            title={t('coach.calendar.repeat.until.title')}
            titleLines={0}
            leading={<IconTile icon="calendar-outline" />}
            trailing={
              <Text variant="callout" tone="secondary" style={Tabular}>
                {r.ends_on ? dayMonth(dayFromKey(r.ends_on)) : t('coach.calendar.repeat.until.none')}
              </Text>
            }
            onPress={() => setStep('until')}
            testID="repeat-until"
          />
          <ListRow
            title={t('coach.calendar.repeat.stopFromHere')}
            titleLines={0}
            titleTone="danger"
            leading={<IconTile icon="stop-circle-outline" color={Colors.danger} />}
            chevron={false}
            onPress={onStop}
            testID="repeat-stop"
            last
          />
        </Group>
      ) : (
        <View style={{ gap: Spacing.three }}>
          <Text variant="label" tone="secondary">
            {t('coach.calendar.repeat.until.title')}
          </Text>
          <UntilRows options={untilOptions(r.ends_on)} value={untilKey} onChange={chooseUntil} testIDPrefix="repeat-until-" />
          <Text variant="footnote" tone="secondary">
            {t('coach.calendar.repeat.until.explain', { weeks: 12 })}
          </Text>
          <Button title={t('coach.calendar.repeat.back')} variant="ghost" onPress={() => setStep('main')} disabled={busy} />
        </View>
      )}
      <ErrorText>{error}</ErrorText>
      <DayPickSheet
        visible={picking}
        title={t('coach.calendar.repeat.lastDay')}
        from={r.starts_on}
        to={addDaysKey(r.starts_on, 365)}
        value={r.ends_on}
        onPick={(d) => {
          setPicking(false);
          setEnd(d);
        }}
        onClose={() => setPicking(false)}
      />
    </Sheet>
  );
}
