import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { logicalScroll, logicalStart, scrollToStart, useRTL } from '@/components/dir';
import { segmentOn, Text } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing, Tabular, themed, withAlpha } from '@/constants/theme';
import { dayMonth, weekdayLong, weekdayShort } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { dayFromKey } from '@/lib/zones';

// One day in the strip: its 'YYYY-MM-DD' key on the trainer's clock and how many open times it has
// (null while they are still loading).
export type StripDay = { key: string; count: number | null };

const PILL_WIDTH = 52;

// The days to book on, sideways, today first: weekday over day number, the chosen one raised like a
// segmented control's choice (never orange). A day with no open time is muted and can't be picked. On a
// wide window every day shows without scrolling, in even rows of at most two weeks, so no day is left on a
// row of its own. `onNearEnd` asks for more days' times when the strip is scrolled close to its end.
//
// Sideways offsets count from the strip's start edge (components/dir.tsx), so in a right-to-left language the strip
// starts on the right, opens on the chosen day there too, and asks for more days only near its logical end: the
// largest offset Android reports at the start, and the 0 Chrome reports there, are both the start.
export function DayStrip({
  days,
  value,
  onChange,
  onNearEnd,
}: {
  days: StripDay[];
  value: string | null;
  onChange: (key: string) => void;
  onNearEnd?: () => void;
}) {
  const wide = useWindowDimensions().width >= 768;
  const perRow = Math.ceil(days.length / Math.max(1, Math.ceil(days.length / 14)));
  const scroll = useRef<ScrollView>(null);
  const rtl = useRTL();
  // The one scroll to the chosen day: where its pill was laid out in the track (from the left, as onLayout gives
  // it), and the widths it is measured against. Right to left it waits for the strip's and the content's widths.
  const place = useRef({
    placed: false,
    view: 0,
    content: 0,
    track: 0,
    pill: null as { x: number; width: number } | null,
  });
  const [atEnd, setAtEnd] = useState(false);

  // Opens scrolled to the chosen day, with the day before it in view.
  function placeChosen() {
    const p = place.current;
    if (p.placed || !p.pill || (rtl && (!p.view || !p.content || !p.track))) return;
    p.placed = true;
    // The pill's start in the track, from the track's start edge: its x itself left to right.
    const start = logicalStart(p.pill.x, p.pill.width, p.track, { rtl });
    if (start > PILL_WIDTH * 3) {
      const to = scrollToStart(Math.max(0, start - PILL_WIDTH - Spacing.gutter), p.content, p.view, { rtl });
      scroll.current?.scrollTo({ x: to, animated: false });
    }
  }

  const pills = days.map((d) => {
    const date = dayFromKey(d.key);
    const selected = d.key === value;
    const empty = d.count === 0;
    return (
      <Pressable
        key={d.key}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: empty }}
        accessibilityLabel={`${weekdayLong(date)} ${dayMonth(date)}, ${
          d.count == null ? 'loading times' : d.count === 0 ? 'no times' : d.count === 1 ? '1 time' : `${d.count} times`
        }`}
        disabled={empty}
        testID={`book-day-${d.key}`}
        onPress={() => {
          if (selected) return;
          haptic.select();
          onChange(d.key);
        }}
        onLayout={(e) => {
          if (!selected || place.current.placed || wide) return;
          place.current.pill = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width };
          placeChosen();
        }}
        style={[
          styles.pill,
          wide && { width: `${100 / perRow}%` },
          Platform.OS === 'web' && !empty && { cursor: 'pointer' },
        ]}>
        {({ pressed }) => (
          <View
            style={[
              styles.pillInner,
              selected ? segmentOn() : pressed && !empty ? { backgroundColor: Colors.tintPressed } : null,
            ]}>
            <Text
              variant="footnote"
              tone={empty ? 'tertiary' : selected ? 'primary' : 'secondary'}
              style={{ fontFamily: Fonts.textMedium }}
              maxFontSizeMultiplier={1.3}>
              {weekdayShort(date)}
            </Text>
            <Text
              variant="callout"
              tone={empty ? 'tertiary' : 'primary'}
              style={[Tabular, { fontFamily: selected ? Fonts.textSemi : Fonts.textMedium }]}
              maxFontSizeMultiplier={1.3}>
              {date.getDate()}
            </Text>
          </View>
        )}
      </Pressable>
    );
  });

  if (wide) {
    return <View style={[styles.track, styles.wrap]}>{pills}</View>;
  }

  const behind = Colors.background;
  // Towards the end edge: 90deg is "to right", 270deg "to left".
  const fade = `linear-gradient(${rtl ? 270 : 90}deg, ${withAlpha(behind, 0)}, ${behind})`;
  const fadeStyle = (
    Platform.OS === 'web' ? { backgroundImage: fade } : { experimental_backgroundImage: fade }
  ) as ViewStyle;
  return (
    <View style={styles.bleed}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={64}
        onLayout={(e) => {
          place.current.view = e.nativeEvent.layout.width;
          placeChosen();
        }}
        onContentSizeChange={(width) => {
          place.current.content = width;
          placeChosen();
        }}
        onScroll={(e) => {
          const { contentSize, layoutMeasurement } = e.nativeEvent;
          // How far the strip's end edge is from the content's start, in either direction.
          const end = logicalScroll(e.nativeEvent, { rtl }) + layoutMeasurement.width;
          setAtEnd(end >= contentSize.width - 2);
          if (end >= contentSize.width - PILL_WIDTH * 4) onNearEnd?.();
        }}
        contentContainerStyle={styles.bleedContent}>
        <View
          style={styles.track}
          onLayout={(e) => {
            place.current.track = e.nativeEvent.layout.width;
            placeChosen();
          }}>
          {pills}
        </View>
      </ScrollView>
      {atEnd ? null : <View pointerEvents="none" style={[styles.fade, fadeStyle]} />}
    </View>
  );
}

const styles = themed(() => ({
  bleed: {
    marginHorizontal: -Spacing.gutter,
  },
  bleedContent: {
    paddingHorizontal: Spacing.gutter,
  },
  // The segmented control's track: a tint fill holding the day pills.
  track: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  pill: {
    width: PILL_WIDTH,
  },
  pillInner: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.one,
    borderRadius: 10,
  },
  fade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    end: 0,
    width: Spacing.four,
  },
}));
