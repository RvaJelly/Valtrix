import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Button, ErrorText, Group, IconButton, IconTile, ListRow, Segmented, StatStrip, Text } from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { plainError } from '@/lib/errors';
import {
  amountInput,
  baseUnit,
  formatGrams,
  formatKcal,
  nutrientsFor,
  perServing,
  servingLabel,
  startingAmount,
  unitsFor,
  type Food,
  type Macros,
  type Unit,
} from '@/lib/food';
import { parseNumber } from '@/lib/units';

type Props = {
  // The food to show; null hides the sheet.
  food: Food | null;
  onClose: () => void;
  // add: pick an amount and add it. edit: change the amount or remove it. info: just look.
  mode: 'add' | 'edit' | 'info';
  // The main button, like "Add to Breakfast".
  actionLabel?: string;
  initial?: { amount: number; unit: Unit };
  // Throw to show a problem in the sheet.
  onSubmit?: (amount: number, unit: Unit) => Promise<void>;
  onRemove?: () => Promise<void>;
  // Extra buttons under the main one.
  footer?: ReactNode;
};

type Shown = { food: Food; initial?: Props['initial']; key: string };

// A food's calories per 100 g and per serving, with an amount picker and what it adds up to.
export function FoodSheet({ food, onClose, ...rest }: Props) {
  // The same food can come back as a new object, so it is told apart by what it shows.
  const key = food ? `${food.source}|${food.barcode}|${food.name}|${rest.initial?.amount}|${rest.initial?.unit}` : null;
  // The last food stays on the sheet while it slides away, so it doesn't empty out first.
  // Each opening starts afresh, even for the same food.
  const [last, setLast] = useState<{ key: string | null; opened: number; shown: Shown | null }>({
    key: null,
    opened: 0,
    shown: null,
  });
  if (key !== last.key) {
    const opened = key ? last.opened + 1 : last.opened;
    setLast({
      key,
      opened,
      shown: food && key ? { food, initial: rest.initial, key: `${opened}|${key}` } : last.shown,
    });
  }
  const shown = last.shown;
  return (
    <Sheet visible={!!food} onClose={onClose}>
      {shown ? (
        <FoodDetails key={shown.key} {...rest} food={shown.food} initial={shown.initial} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}

const STEP: Record<Unit, number> = { g: 10, ml: 10, serving: 0.5 };

// The largest amount a diary entry takes, per unit.
const MOST: Record<Unit, number> = { g: 100000, ml: 100000, serving: 100 };

// What a typed amount may hold: digits of any script and the decimal marks (lib/units.ts parseNumber reads them).
const NOT_AMOUNT = /[^\p{Nd}.,\u066b\u066c]/gu;

function FoodDetails({
  food,
  onClose,
  mode,
  actionLabel,
  initial,
  onSubmit,
  onRemove,
  footer,
}: Props & { food: Food }) {
  const units = unitsFor(food);
  const start = initial ?? startingAmount(food);
  const [unit, setUnit] = useState<Unit>(units.includes(start.unit) ? start.unit : (units[0] ?? 'g'));
  const [text, setText] = useState(amountInput(start.amount));
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const amount = parseNumber(text) ?? Number.NaN;
  const totals = nutrientsFor(food, amount, unit);
  const serving = perServing(food);
  const size = food.serving?.size ?? null;

  function switchUnit(next: Unit) {
    if (next === unit) return;
    // Keep the same food on the plate when switching between grams and servings.
    if (Number.isFinite(amount) && amount > 0 && size) {
      const converted = next === 'serving' ? amount / size : amount * size;
      setText(amountInput(Math.round(converted * (next === 'serving' ? 100 : 1)) / (next === 'serving' ? 100 : 1)));
    } else {
      setText(amountInput(next === 'serving' ? 1 : 100));
    }
    setUnit(next);
  }

  function step(direction: 1 | -1) {
    const current = Number.isFinite(amount) ? amount : 0;
    const next = Math.max(STEP[unit], Math.round((current + direction * STEP[unit]) * 100) / 100);
    setText(amountInput(next));
  }

  async function submit() {
    if (!onSubmit) return;
    if (!(amount > 0) || amount > MOST[unit]) {
      setError(t('shared.food.sheet.amountTooSmall', { min: 0 }));
      return;
    }
    setError(null);
    setBusy('save');
    try {
      await onSubmit(amount, unit);
    } catch (e) {
      setError(plainError(e, t('shared.food.sheet.saveFailed')));
      setBusy(null);
    }
  }

  async function remove() {
    if (!onRemove) return;
    setError(null);
    setBusy('remove');
    try {
      await onRemove();
    } catch (e) {
      setError(plainError(e, t('shared.food.sheet.removeFailed')));
      setBusy(null);
    }
  }

  // The label's own figures are reference, so they sit quietly under the name. A diary entry knows
  // only the unit it was logged in, so nothing shows for the other. Each figure keeps its name and
  // unit on one line ("Fat 7.6 g"), so a narrow sheet wraps at the dots, never inside a figure.
  const keep = (figure: string) => figure.replace(/ /g, '\u00A0');
  const line = (label: string, n: Macros) =>
    t('shared.food.sheet.facts', {
      label,
      kcal: keep(formatKcal(n.kcal)),
      protein: keep(formatGrams(n.protein)),
      carbs: keep(formatGrams(n.carbs)),
      fat: keep(formatGrams(n.fat)),
    });
  const unitOf = baseUnit(food) === 'ml' ? 'ml' : 'g';
  const facts = [
    food.per100 ? line(t('shared.food.sheet.per100', { n: 100, unit: unitOf }), food.per100) : null,
    serving ? line(servingLabel(food), serving) : null,
  ].filter((f): f is string => !!f);
  return (
    <>
      <View style={styles.header}>
        {food.image ? (
          <Image source={{ uri: food.image }} style={styles.image} contentFit="cover" accessibilityLabel="" />
        ) : (
          <IconTile icon="restaurant-outline" style={styles.image} />
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" numberOfLines={3}>
            {food.name}
          </Text>
          {food.brand ? (
            <Text variant="footnote" tone="secondary">
              {food.brand}
            </Text>
          ) : null}
        </View>
      </View>

      {facts.length ? (
        <View style={{ gap: Spacing.one }}>
          {facts.map((fact) => (
            <Text key={fact} variant="footnote" tone="secondary" style={Tabular}>
              {fact}
            </Text>
          ))}
        </View>
      ) : null}

      {units.length ? (
        <View style={{ gap: Spacing.tight }}>
          <Text variant="label" tone="secondary">
            {t(mode === 'info' ? 'shared.food.sheet.workOut' : 'shared.food.sheet.howMuch')}
          </Text>
          {units.length > 1 ? (
            <Segmented
              options={units.map((u) => ({ value: u, label: t('shared.food.sheet.unitName', { unit: u }) }))}
              value={unit}
              onChange={switchUnit}
            />
          ) : null}
          <View style={styles.amountRow}>
            <IconButton
              icon="remove"
              label={t('shared.food.sheet.less')}
              variant="tonal"
              onPress={() => step(-1)}
              style={styles.stepper}
            />
            <View style={[styles.amountBox, focused && styles.amountBoxFocused]}>
              <TextInput
                accessibilityLabel={t('shared.food.sheet.amount')}
                value={text}
                onChangeText={(typed) => setText(typed.replace(NOT_AMOUNT, ''))}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                keyboardType="decimal-pad"
                selectTextOnFocus
                maxLength={7}
                selectionColor={Colors.accent}
                style={styles.amountInput}
              />
              {/* In the text colour: grey on the box's fill is too faint in a dark sheet. */}
              <Text variant="callout">
                {t('shared.food.sheet.unitWord', { unit, amount: Number.isFinite(amount) ? amount : 0 })}
              </Text>
            </View>
            <IconButton
              icon="add"
              label={t('shared.food.sheet.more')}
              variant="tonal"
              onPress={() => step(1)}
              style={styles.stepper}
            />
          </View>
        </View>
      ) : null}

      {/* What the chosen amount adds up to: the loudest numbers on the sheet, updating as it changes. */}
      {units.length ? (
        <View style={styles.result}>
          <View
            style={styles.total}
            accessible
            accessibilityLabel={
              totals ? t('shared.food.sheet.addsUp', { kcal: formatKcal(totals.kcal) }) : t('shared.food.sheet.enterAmount')
            }>
            <Text variant="stat" style={Tabular}>
              {totals ? formatKcal(totals.kcal) : '–'}
            </Text>
            {totals ? null : (
              <Text variant="footnote" tone="secondary">
                {t('shared.food.sheet.enterAmount')}
              </Text>
            )}
          </View>
          <View style={styles.facts}>
            <StatStrip
              items={[
                { value: totals ? formatGrams(totals.protein) : null, label: t('shared.food.macro.protein') },
                { value: totals ? formatGrams(totals.carbs) : null, label: t('shared.food.macro.carbs') },
                { value: totals ? formatGrams(totals.fat) : null, label: t('shared.food.macro.fat') },
              ]}
            />
          </View>
        </View>
      ) : null}

      {!units.length ? (
        <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
          {t('shared.food.sheet.noCalories')}
        </Text>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <View style={{ gap: Spacing.two }}>
        {onSubmit && units.length ? (
          <Button
            title={actionLabel ?? t(mode === 'edit' ? 'shared.food.sheet.save' : 'shared.food.sheet.add')}
            onPress={submit}
            loading={busy === 'save'}
            disabled={!!busy}
          />
        ) : null}
        {footer}
        {onRemove ? (
          <Button
            title={t('shared.food.sheet.remove')}
            icon="trash-outline"
            variant="destructive"
            onPress={remove}
            loading={busy === 'remove'}
            disabled={!!busy}
          />
        ) : null}
        <Button
          title={t(mode === 'info' ? 'shared.food.sheet.done' : 'shared.food.sheet.cancel')}
          variant="ghost"
          onPress={onClose}
          disabled={!!busy}
        />
      </View>
      {food.source === 'off' ? (
        <Text variant="footnote" tone="tertiary" style={{ textAlign: 'center' }}>
          {t('shared.food.credit')}
        </Text>
      ) : null}
      {food.source === 'mine' ? (
        <Text variant="footnote" tone="tertiary" style={{ textAlign: 'center' }}>
          {t('shared.food.sheet.mine')}
        </Text>
      ) : null}
    </>
  );
}

// One food in a list, with its calories. On its own it is a small card; `grouped` makes it a row
// of a Group (`last` drops its hairline). The line under the name is the app's own words about its calories (with the
// brand before them), so it takes a second line where a language needs one (design-worldwide 6.4).
export function FoodRow({
  food,
  onPress,
  loading,
  grouped,
  last,
}: {
  food: Food;
  onPress: () => void;
  loading?: boolean;
  grouped?: boolean;
  last?: boolean;
}) {
  // Its calories per 100 g (100 ml for a drink), else per serving, else none listed.
  const serving = perServing(food);
  const per = food.per100 ? baseUnit(food) : serving ? 'serving' : 'none';
  const calories = { per, kcal: Math.round(food.per100?.kcal ?? serving?.kcal ?? 0), n: 100 } as const;
  const row = (
    <ListRow
      title={food.name}
      titleLines={2}
      subtitle={
        food.brand
          ? t('shared.food.row.subtitle', { brand: food.brand, ...calories })
          : t('shared.food.row.detail', calories)
      }
      subtitleLines={2}
      leading={
        food.image ? (
          <Image source={{ uri: food.image }} style={styles.rowImage} contentFit="cover" accessibilityLabel="" />
        ) : (
          <IconTile icon={food.source === 'recent' ? 'time-outline' : 'restaurant-outline'} />
        )
      }
      trailing={loading ? <ActivityIndicator size="small" color={Colors.textSecondary} /> : null}
      chevron={!loading}
      accessibilityLabel={
        food.brand
          ? t('shared.food.row.spoken', { name: food.name, brand: food.brand, ...calories })
          : t('shared.food.row.spokenNoBrand', { name: food.name, ...calories })
      }
      onPress={loading ? undefined : onPress}
      last={!grouped || last}
    />
  );
  return grouped ? row : <Group>{row}</Group>;
}

const styles = themed(() => ({
  rowImage: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.tint,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  image: {
    width: 56,
    height: 56,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
  },
  facts: {
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.one,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  stepper: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  // A field like any other: a fill at rest, and the whole box shows focus in the text colour (in
  // place of the browser's outline around the number only).
  amountBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.tint,
  },
  amountBoxFocused: {
    borderColor: Colors.text,
  },
  // Typed numbers are Inter with even-width figures; Chakra Petch is for numbers that stand still.
  amountInput: {
    flex: 1,
    minWidth: 0,
    outlineWidth: 0,
    color: Colors.text,
    ...fontOf('textSemi'),
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    paddingVertical: Spacing.two,
  },
  result: {
    gap: Spacing.tight,
  },
  total: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
}));
