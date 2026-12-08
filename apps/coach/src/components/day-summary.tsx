import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';

import { useDirSign } from '@/components/dir';
import { Card, EnterUp, ProgressBar, Skeleton, Text } from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { formatKcal, formatNumber, type Targets, type Totals } from '@/lib/food';
import { formatNumber as numberText } from '@/lib/units';

type Props = {
  totals: Totals;
  // A trainer's targets, null when nobody set any, or undefined while they aren't known (still loading, or they
  // couldn't be loaded): then it says nothing about a target either way.
  targets: Targets | null | undefined;
  // The targets couldn't be loaded: a still dash where the target goes, not a loading line that never ends.
  failed?: boolean;
};

// Calories eaten against the daily target in a ring, with protein, carbs and fat below. The ring
// is the screen's main progress, so it is the one orange mark; the macro bars are text-coloured.
export function DaySummary({ totals, targets, failed }: Props) {
  const known = targets !== undefined;
  // While they load, the card has the shape it takes with a target (Eaten above it, a bar under each amount), so
  // nothing moves when one comes; with no target it narrows once.
  const waiting = !known && !failed;
  const target = targets?.kcal ?? null;
  const left = target === null ? null : Math.round(target) - Math.round(totals.kcal);
  const over = left !== null && left < 0;
  const eaten = Math.round(totals.kcal);
  const summary = !known
    ? t('shared.food.day.eaten', { eaten })
    : target === null
      ? t('shared.food.day.noTarget', { eaten })
      : t('shared.food.day.ofTarget', {
          eaten,
          target: Math.round(target),
          rest: Math.abs(left ?? 0),
          state: over ? 'over' : 'left',
        });

  return (
    <EnterUp>
      <Card hero style={{ gap: Spacing.four }}>
        <View style={styles.top} accessible accessibilityLabel={summary} testID="day-summary">
          <Ring
            size={136}
            thickness={10}
            progress={target ? totals.kcal / target : 0}
            color={over ? Colors.warning : Colors.accent}
            track={Colors.track}>
            <Text variant="stat" style={Tabular}>
              {formatNumber(left === null ? totals.kcal : Math.abs(left))}
            </Text>
            <Text variant="footnote" tone="secondary" style={{ marginTop: 2 }}>
              {t('shared.food.day.ring', { state: left === null ? 'eaten' : over ? 'over' : 'left' })}
            </Text>
          </Ring>
          <View style={{ flex: 1, gap: Spacing.three }}>
            {target !== null || waiting ? (
              <View style={{ gap: 2 }}>
                <Text variant="label" tone="secondary">
                  {t('shared.food.day.eatenLabel')}
                </Text>
                <Text variant="headline" style={Tabular}>
                  {formatKcal(totals.kcal)}
                </Text>
              </View>
            ) : null}
            <View style={{ gap: 2 }}>
              <Text variant="label" tone="secondary">
                {t('shared.food.day.target')}
              </Text>
              {waiting ? (
                <View style={styles.targetLoading} testID="day-summary-target-loading">
                  <Skeleton width={88} height={14} radius={7} />
                </View>
              ) : !known ? (
                <Text variant="callout" tone="secondary" testID="day-summary-target-failed">
                  –
                </Text>
              ) : target === null ? (
                <Text variant="callout" tone="secondary">
                  {t('shared.food.day.notSet')}
                </Text>
              ) : (
                <Text variant="headline" style={Tabular}>
                  {formatKcal(target)}
                </Text>
              )}
            </View>
          </View>
        </View>
        <View style={styles.macros}>
          <MacroBar macro="protein" grams={totals.protein} target={targets?.protein_g ?? null} waiting={waiting} />
          <MacroBar macro="carbs" grams={totals.carbs} target={targets?.carbs_g ?? null} waiting={waiting} />
          <MacroBar macro="fat" grams={totals.fat} target={targets?.fat_g ?? null} waiting={waiting} />
        </View>
      </Card>
    </EnterUp>
  );
}

type Macro = 'protein' | 'carbs' | 'fat';
const MACRO_NAMES: Record<Macro, Key> = {
  protein: 'shared.food.macro.protein',
  carbs: 'shared.food.macro.carbs',
  fat: 'shared.food.macro.fat',
};

function MacroBar({
  macro,
  grams,
  target,
  waiting,
}: {
  macro: Macro;
  grams: number;
  target: number | null;
  // The target is still loading: a still loading bar where its bar goes.
  waiting?: boolean;
}) {
  // One decimal for small amounts, as lib/food.ts formatGrams shows them.
  const decimals = grams < 10 ? 1 : 0;
  const shown = Math.round(grams * 10 ** decimals) / 10 ** decimals;
  return (
    <View
      style={{ flex: 1 }}
      accessible
      accessibilityLabel={
        target
          ? t('shared.food.macro.spokenTarget', { macro, grams: shown, target })
          : t('shared.food.macro.spoken', { macro, grams: shown })
      }>
      <Text variant="label" tone="secondary">
        {t(MACRO_NAMES[macro])}
      </Text>
      {/* On a narrow phone the target moves under the amount instead of being cut off. */}
      <View style={styles.macroValueRow}>
        <Text variant="rowTitle" style={Tabular}>
          {numberText(grams, decimals)}
        </Text>
        <Text variant="footnote" tone="secondary" style={Tabular}>
          {target ? t('shared.food.macro.ofTarget', { target }) : t('shared.food.macro.unit')}
        </Text>
      </View>
      {target ? (
        <View style={{ marginTop: Spacing.two }}>
          <ProgressBar progress={grams / target} color={grams > target * 1.05 ? Colors.warning : Colors.text} />
        </View>
      ) : waiting ? (
        <View style={{ marginTop: Spacing.two }}>
          <Skeleton width="100%" height={4} radius={2} />
        </View>
      ) : null}
    </View>
  );
}

type RingProps = PropsWithChildren<{
  size: number;
  thickness: number;
  // 0 to 1; anything above 1 shows a full ring.
  progress: number;
  color: ColorValue;
  track: ColorValue;
}>;

// A progress ring drawn with plain views, so it works the same on phones and the web.
// Each half of the ring is a half-coloured circle turned into place inside a clip.
function Ring({ size, thickness, progress, color, track, children }: RingProps) {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  // Clockwise from the top left to right; in a right-to-left language the ring is the mirror image: it fills
  // anticlockwise, from the start edge.
  const sign = useDirSign();
  const half = size / 2;
  const circle = {
    position: 'absolute' as const,
    top: 0,
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: thickness,
    borderColor: 'transparent',
  };
  const clip = { position: 'absolute' as const, top: 0, width: half, height: size, overflow: 'hidden' as const };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[circle, { start: 0, borderColor: track }]} />
      {p > 0 ? (
        <View style={[clip, { start: half }]}>
          <View
            style={[
              circle,
              {
                start: -half,
                borderStartColor: color,
                borderBottomColor: color,
                transform: [{ rotate: `${sign * (45 + Math.min(p, 0.5) * 360)}deg` }],
              },
            ]}
          />
        </View>
      ) : null}
      {p > 0.5 ? (
        <View style={[clip, { start: 0 }]}>
          <View
            style={[
              circle,
              {
                start: 0,
                borderTopColor: color,
                borderEndColor: color,
                transform: [{ rotate: `${sign * (45 + (p - 0.5) * 360)}deg` }],
              },
            ]}
          />
        </View>
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = themed(() => ({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The height of the line it stands in for.
  targetLoading: {
    height: 21,
    justifyContent: 'center',
  },
  macros: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  macroValueRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 3,
    marginTop: Spacing.one,
  },
}));
