import { useEffect, useEffectEvent } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, ProgressBar, Text } from '@/components/ui';
import { Colors, fontOf, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { minutesSeconds, unitText } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { LATE_MS, useCountdown } from '@/lib/rest-timer';

type RestTimerProps = {
  endsAt: number;
  // Seconds, for the bar.
  total: number;
  sound: boolean;
  // +15 s
  onAdd: () => void;
  // Skip, the silent clear of a rest that ended while the phone slept, and the end of "Rest over".
  onSkip: () => void;
  onToggleSound: () => void;
  // Once, at zero, on time: the screen buzzes, beeps and announces it.
  onDone: () => void;
};

// What +15 s adds to the rest.
const ADD_SECONDS = 15;

// The rest between sets, fixed above the workout's footer: a calm countdown, a text-coloured bar and
// two quiet buttons. Nothing here is orange; the screen's one orange button stays below it.
export function RestTimer({ endsAt, total, sound, onAdd, onSkip, onToggleSound, onDone }: RestTimerProps) {
  const left = useCountdown(endsAt) ?? 0;
  const over = left === 0;
  const done = useEffectEvent(onDone);
  const skip = useEffectEvent(onSkip);

  // At zero: buzz once and show "Rest over" for 3 s. When the end is noticed late (the phone
  // or the browser tab was asleep), it is cleared without a sound instead.
  useEffect(() => {
    if (!over) return;
    if (Date.now() - endsAt > LATE_MS) {
      skip();
      return;
    }
    done();
    const timer = setTimeout(() => skip(), 3000);
    return () => clearTimeout(timer);
  }, [over, endsAt]);

  const share = total > 0 ? Math.min(1, left / total) : 0;
  return (
    <View style={styles.bar} testID="rest-timer">
      <View style={styles.inner}>
        <View style={styles.row}>
          {/* Not a live region: it changes every second, and a screen reader would read out
              every tick. The end is announced once, by the screen (announceForAccessibility). */}
          {over ? (
            <Text variant="headline" style={styles.time}>
              {t('client.workouts.rest.over')}
            </Text>
          ) : (
            <View style={[styles.time, styles.countdown]}>
              <Text variant="callout" tone="secondary">
                {t('client.workouts.rest.label')}
              </Text>
              {/* '1:30' in the format locale's digits and time separator. */}
              <Text style={styles.clock} maxFontSizeMultiplier={1.3}>
                {minutesSeconds(left)}
              </Text>
            </View>
          )}
          {over ? null : (
            <>
              <Button
                title={unitText(ADD_SECONDS, 'second', 'short', undefined, 'always')}
                variant="secondary"
                size="small"
                accessibilityLabel={t('client.workouts.rest.addSpoken', { seconds: ADD_SECONDS })}
                testID="rest-add"
                onPress={onAdd}
              />
              <Button
                title={t('client.workouts.rest.skip')}
                variant="secondary"
                size="small"
                accessibilityLabel={t('client.workouts.rest.skipSpoken')}
                testID="rest-skip"
                onPress={onSkip}
              />
            </>
          )}
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={t('client.workouts.rest.sound')}
            accessibilityState={{ checked: sound }}
            onPress={onToggleSound}
            style={({ pressed }) => [styles.bell, pressed && { backgroundColor: Colors.tint }]}>
            <Ionicons
              name={sound ? 'notifications-outline' : 'notifications-off-outline'}
              size={22}
              color={sound ? Colors.text : Colors.textTertiary}
            />
          </Pressable>
        </View>
        <ProgressBar progress={share} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  bar: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.tight,
    paddingBottom: Spacing.tight,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  inner: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  time: {
    flex: 1,
  },
  countdown: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  clock: {
    ...Tabular,
    ...fontOf('displaySemi'),
    fontSize: 28,
    lineHeight: 32,
    color: Colors.text,
  },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
