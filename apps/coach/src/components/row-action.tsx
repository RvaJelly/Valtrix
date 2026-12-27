import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';

import { logicalStart, useRTL } from '@/components/dir';
import { ListRow } from '@/components/ui';
import { Spacing, themed } from '@/constants/theme';

// Where the gap sits in the row, from the row's left edge, and the row's width (null until it is known).
type Box = { x: number; y: number; width: number; height: number; outer: number | null };

// A row with its own small button at the end ("Approve", "Mark paid", "Sell"), beside the row's
// rather than inside it, so a screen reader reaches both and a tap on one never opens the other. The
// row keeps a gap the button's size, and the button sits over the gap. `before` shows in front of
// the gap, above it with `stacked` (an amount over its button). The button takes at most half the row
// (design-worldwide 6.4): a long translated label on a `oneLine` button shrinks or ends in an ellipsis
// instead of pushing the row's words out. When the row's words need the width, ListRow puts the gap under them, and
// the button (with `before`) starts where they do.
export function RowWithAction({
  action,
  before,
  stacked,
  ...row
}: Omit<ComponentProps<typeof ListRow>, 'trailing' | 'chevron'> & {
  action: ReactNode;
  before?: ReactNode;
  stacked?: boolean;
}) {
  const wrap = useRef<View>(null);
  const gap = useRef<View>(null);
  const wrapWidth = useRef<number | null>(null);
  const rtl = useRTL();
  // The button's own size, then where the gap sits in the row.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [at, setAt] = useState<Box | null>(null);

  function place() {
    if (!gap.current || !wrap.current) return;
    gap.current.measureLayout(
      wrap.current,
      (x, y, width, height) => {
        const outer = wrapWidth.current;
        setAt((old) =>
          old && old.x === x && old.y === y && old.width === width && old.height === height && old.outer === outer
            ? old
            : { x, y, width, height, outer },
        );
      },
      () => {},
    );
  }

  // measureLayout counts from the row's left edge on every platform; the button is placed from its start edge,
  // which is the right one in a right-to-left language (and needs the row's width there).
  const start = !at ? null : !rtl ? at.x : at.outer === null ? null : logicalStart(at.x, at.width, at.outer, { rtl });

  // Under the words the gap starts in the row's first half; beside them it takes at most the second.
  const under = start !== null && !!at?.outer && start < at.outer / 2;
  // `before` moves to the other edge then, which can move the gap without changing its size.
  useEffect(place, [under]);

  return (
    <View
      ref={wrap}
      onLayout={(e) => {
        wrapWidth.current = e.nativeEvent.layout.width;
        place();
      }}>
      <ListRow
        {...row}
        chevron={false}
        trailing={
          <View style={stacked ? [styles.stacked, under && styles.stackedUnder] : styles.inline}>
            {before}
            <View ref={gap} onLayout={place} style={size ?? styles.guess} />
          </View>
        }
      />
      <View
        pointerEvents="box-none"
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setSize((old) => (old && old.width === width && old.height === height ? old : { width, height }));
        }}
        style={[styles.action, at && start !== null ? { start, top: at.y } : styles.unplaced]}>
        {action}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stacked: {
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  stackedUnder: {
    alignItems: 'flex-start',
  },
  // Until the button has been measured: the usual size of a small button with a short word.
  guess: {
    width: 88,
    height: 36,
  },
  action: {
    position: 'absolute',
    maxWidth: '50%',
  },
  // Hidden until placed, so it never shows in the wrong spot.
  unplaced: {
    end: Spacing.gutter,
    top: 0,
    opacity: 0,
  },
}));
