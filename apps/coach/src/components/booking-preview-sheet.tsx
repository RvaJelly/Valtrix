import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import { Sheet } from '@/components/sheet';
import { Notice, Skeleton, Text } from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { durationArgs, previewTimes } from '@/lib/booking-rules';
import { longDate, unitText } from '@/lib/format';
import { hoursTime } from '@/lib/hours';
import { dayFromKey, zonedParts } from '@/lib/zones';

type Slot = { starts_at: string; local_day: string; local_time: string };

// How many days of open times the sheet shows.
const DAYS = 7;

// What clients see: the open times of the next 7 days from the saved rules, by day, as the time
// pills clients tap (here only to look at). Works with booking off.
export function BookingPreviewSheet({
  visible,
  onClose,
  lengths,
  notice,
  zone,
  unsaved,
}: {
  visible: boolean;
  onClose: () => void;
  // The saved rules: the page's unsaved changes aren't in the preview.
  lengths: number[];
  notice: number;
  zone: string;
  unsaved: boolean;
}) {
  const [length, setLength] = useState(lengths[0] ?? 60);
  // The answer for one length and try, so another length's times never show while this one loads.
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] | 'failed' } | null>(null);
  const [tries, setTries] = useState(0);
  const minutes = lengths.includes(length) ? length : (lengths[0] ?? 60);
  const key = `${minutes}-${zone}-${tries}`;
  const answer = loaded?.key === key ? loaded.slots : null;
  const slots = answer === 'failed' ? null : answer;
  const failed = answer === 'failed';

  useEffect(() => {
    if (!visible) return;
    let live = true;
    previewTimes(zonedParts(new Date(), zone).day, DAYS, minutes).then(
      (found) => live && setLoaded({ key, slots: found }),
      () => live && setLoaded({ key, slots: 'failed' }),
    );
    return () => {
      live = false;
    };
  }, [key, minutes, visible, zone]);

  // A new key: the effect above reads again (and shows the skeleton meanwhile).
  function retry() {
    setTries((n) => n + 1);
  }

  const days: { day: string; times: string[] }[] = [];
  for (const s of slots ?? []) {
    const last = days[days.length - 1];
    if (last && last.day === s.local_day) last.times.push(s.local_time.slice(0, 5));
    else days.push({ day: s.local_day, times: [s.local_time.slice(0, 5)] });
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('coach.booking.preview.title')}>
      {unsaved ? (
        <Notice tone="warning" onCard>
          {t('coach.booking.preview.unsaved')}
        </Notice>
      ) : null}
      {lengths.length > 1 ? (
        <Chips
          options={Object.fromEntries(lengths.map((m) => [String(m), unitText(m, 'minute')]))}
          value={String(minutes)}
          onChange={(v) => v && setLength(Number(v))}
          background={Colors.surfaceHigh}
          testIDPrefix="preview-length-"
        />
      ) : null}
      {failed ? (
        <Notice tone="danger" onCard action={{ label: t('coach.booking.tryAgain'), onPress: retry }}>
          {t('coach.booking.preview.failed')}
        </Notice>
      ) : !slots ? (
        <View style={{ gap: Spacing.three }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ gap: Spacing.two }}>
              <Skeleton width={140} height={14} />
              <Skeleton width="80%" height={36} radius={Radius.pill} />
            </View>
          ))}
        </View>
      ) : days.length ? (
        <View style={{ gap: Spacing.gutter }} testID="booking-preview-list">
          {days.map((d) => (
            <View key={d.day} style={{ gap: Spacing.two }}>
              <Text variant="label" tone="secondary" accessibilityRole="header">
                {longDate(dayFromKey(d.day))}
              </Text>
              <View style={styles.pills}>
                {d.times.map((time) => (
                  <View key={time} style={styles.pill} accessibilityRole="text">
                    <Text variant="callout" style={[Tabular, { ...fontOf('textMedium') }]}>
                      {hoursTime(time)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text variant="body" tone="secondary" testID="booking-preview-empty">
          {t('coach.booking.preview.empty', { days: DAYS })}
        </Text>
      )}
      <Text variant="footnote" tone="secondary">
        {t('coach.booking.preview.hidden', durationArgs(notice))}
      </Text>
    </Sheet>
  );
}

const styles = themed(() => ({
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  pill: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.tint,
  },
}));
