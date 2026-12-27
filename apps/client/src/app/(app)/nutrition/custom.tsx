import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodSheet } from '@/components/food-sheet';
import { Button, ErrorText, Notice, Section, Segmented, Text, TextField } from '@/components/ui';
import { Colors, fontOf, Layout, Spacing, themed } from '@/constants/theme';
import { T, t } from '@/i18n';
import { plainError } from '@/lib/errors';
import { dayKey, isBarcode, isDayKey, isMeal, mealForNow } from '@/lib/food';
import { addToDiary, saveMyFood, type SavedFood } from '@/lib/nutrition';
import { formatNumber, parseNumber } from '@/lib/units';

type Basis = '100g' | '100ml' | 'serving';

// What the label's numbers are for, and the energy unit, each a code its label is read for when drawn.
const BASIS: readonly Basis[] = ['100g', '100ml', 'serving'];
const ENERGY: readonly ('kcal' | 'kJ')[] = ['kcal', 'kJ'];

// The most digits a barcode has, and the least (lib/food.ts isBarcode).
const BARCODE_DIGITS = { min: 6, max: 14 };

// A typed number in the person's digits and decimal mark ("12,5" and "12.5" both work; lib/units.ts parseNumber);
// blank is fine for the optional numbers, and anything else is not a number.
function parse(text: string) {
  if (!text.trim()) return null;
  return parseNumber(text) ?? NaN;
}

// Digits of any script, and the marks a number may have.
function numberOnly(text: string) {
  return text.replace(/[^\p{Nd}.,\u066b\u066c]/gu, '');
}

// The field a check failed on. Its box turns red with the reason under it, and it takes the focus.
type Field = 'name' | 'barcode' | 'energy' | 'protein' | 'carbs' | 'fat' | 'serving';

// Type in a food from its label. It's saved as the person's own food, so Search
// finds it and the next scan of its barcode does too.
export default function CustomFood() {
  const params = useLocalSearchParams<{
    meal?: string;
    day?: string;
    barcode?: string;
    name?: string;
    brand?: string;
    // 'yes' when Open Food Facts knows the barcode (with no calories, and maybe no name).
    known?: string;
  }>();
  const meal = isMeal(params.meal) ? params.meal : mealForNow();
  const day = isDayKey(params.day) ? params.day : dayKey(new Date());
  const scanned = params.barcode && isBarcode(params.barcode) ? params.barcode : '';
  const [name, setName] = useState(params.name ?? '');
  const [brand, setBrand] = useState(params.brand ?? '');
  const [barcode, setBarcode] = useState(scanned);
  const [basis, setBasis] = useState<Basis>('100g');
  const [energyUnit, setEnergyUnit] = useState<'kcal' | 'kJ'>('kcal');
  const [energy, setEnergy] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [servingSize, setServingSize] = useState('');
  const [invalid, setInvalid] = useState<{ field: Field; message: string } | null>(null);
  // Only for a save that failed; a field's own problem shows at the field.
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const top = useRef({ food: 0, label: 0 });
  const nameInput = useRef<TextInput>(null);
  const barcodeInput = useRef<TextInput>(null);
  const energyInput = useRef<TextInput>(null);
  const proteinInput = useRef<TextInput>(null);
  const carbsInput = useRef<TextInput>(null);
  const fatInput = useRef<TextInput>(null);
  const servingInput = useRef<TextInput>(null);
  // What this form saved, kept after Cancel so saving again changes it instead of adding a copy.
  const [saved, setSaved] = useState<SavedFood | null>(null);
  const [adding, setAdding] = useState(false);
  const insets = useSafeAreaInsets();

  const liquid = basis === '100ml';
  const measure = liquid ? 'ml' : 'g';

  function bad(field: Field, message: string) {
    setInvalid({ field, message });
    setError(null);
    // Bring the field into view, then put the cursor in it.
    const y = field === 'name' || field === 'barcode' ? top.current.food : top.current.label;
    scroll.current?.scrollTo({ y: Math.max(0, y - Spacing.three), animated: true });
    const input = {
      name: nameInput,
      barcode: barcodeInput,
      energy: energyInput,
      protein: proteinInput,
      carbs: carbsInput,
      fat: fatInput,
      serving: servingInput,
    }[field];
    input.current?.focus();
  }

  // Typing in the field that was wrong clears its message.
  function edited(field: Field | Field[]) {
    if (invalid && ([] as Field[]).concat(field).includes(invalid.field)) setInvalid(null);
  }

  async function save() {
    const code = barcode.replace(/\D/g, '');
    const value = parse(energy);
    const macros = [parse(protein), parse(carbs), parse(fat)];
    const size = parse(servingSize);
    if (!name.trim()) return bad('name', t('client.food.custom.noName'));
    if (code && !isBarcode(code)) return bad('barcode', t('client.food.custom.badBarcode', BARCODE_DIGITS));
    if (value === null || Number.isNaN(value) || value < 0) return bad('energy', t('client.food.custom.noEnergy'));
    const kcal = energyUnit === 'kJ' ? value / 4.184 : value;
    if (basis !== 'serving' && kcal > 950)
      return bad('energy', t('client.food.custom.tooMuch', { amount: 100, unit: liquid ? 'ml' : 'g' }));
    if (kcal > 20000) return bad('energy', t('client.food.custom.wayTooMuch'));
    const wrong = macros.findIndex((m) => m !== null && (Number.isNaN(m) || m < 0 || m > 5000));
    if (wrong >= 0) return bad((['protein', 'carbs', 'fat'] as const)[wrong], t('client.food.custom.badMacros'));
    if (size !== null && (Number.isNaN(size) || size <= 0 || size > 10000))
      return bad('serving', t('client.food.custom.badServing', { unit: measure }));
    setInvalid(null);
    setError(null);
    setBusy(true);
    try {
      const food = await saveMyFood(
        {
          barcode: code || null,
          name: name.trim().slice(0, 200),
          brand: brand.trim().slice(0, 200) || null,
          per: basis === 'serving' ? 'serving' : '100g',
          kcal: Math.round(kcal * 10) / 10,
          protein: macros[0],
          carbs: macros[1],
          fat: macros[2],
          serving_size: size,
          liquid,
        },
        saved,
      );
      setSaved(food);
      setAdding(true);
    } catch (e) {
      setError(plainError(e, t('client.food.custom.saveFailed')));
    }
    setBusy(false);
  }

  const kj = energyUnit === 'kJ' ? parse(energy) : null;
  // The message under a field, or, for the energy and macro rows, under the row.
  const fieldError = (field: Field) => (invalid?.field === field ? invalid.message : null);
  const rowBad = (field: Field) => (invalid?.field === field ? styles.inputBad : null);
  const macroError = invalid && ['protein', 'carbs', 'fat'].includes(invalid.field) ? invalid.message : null;
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Stack.Screen options={{ title: t('client.food.custom.title') }} />
      <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {scanned ? (
          <Notice>
            <T
              k="client.food.custom.unknownBarcode"
              args={{ known: params.known === 'yes' || params.name ? 'yes' : 'no', barcode: scanned }}
              tags={{
                lead: (chunk) => (
                  <Text variant="callout" style={{ ...fontOf('textMedium') }}>
                    {chunk}
                  </Text>
                ),
              }}
            />
          </Notice>
        ) : null}

        <View onLayout={(e) => (top.current.food = e.nativeEvent.layout.y)}>
          <Section title={t('client.food.custom.food')}>
            <View style={styles.fields}>
              <TextField
                ref={nameInput}
                label={t('client.food.custom.name')}
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  edited('name');
                }}
                error={fieldError('name')}
                placeholder={t('client.food.custom.namePlaceholder')}
                autoCapitalize="sentences"
                maxLength={200}
              />
              <TextField
                label={t('client.food.custom.brand')}
                optional
                value={brand}
                onChangeText={setBrand}
                placeholder={t('client.food.custom.brandPlaceholder')}
                maxLength={200}
              />
              <TextField
                ref={barcodeInput}
                label={t('client.food.custom.barcode')}
                optional
                value={barcode}
                onChangeText={(t) => {
                  setBarcode(t.replace(/[^0-9]/g, ''));
                  edited('barcode');
                }}
                error={fieldError('barcode')}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={14}
                placeholder={t('client.food.custom.barcodePlaceholder')}
              />
            </View>
          </Section>
        </View>

        <View onLayout={(e) => (top.current.label = e.nativeEvent.layout.y)}>
          <Section title={t('client.food.custom.fromLabel')}>
            <View style={styles.fields}>
              <View style={{ gap: Spacing.two }}>
                <Text variant="footnote" tone="secondary" style={{ ...fontOf('textMedium') }}>
                  {t('client.food.custom.numbersFor')}
                </Text>
                <Segmented
                  options={BASIS.map((value) => ({
                    value,
                    label: t('client.food.custom.basis', { basis: value, n: value === 'serving' ? 1 : 100 }),
                  }))}
                  value={basis}
                  onChange={setBasis}
                />
              </View>

              <View style={styles.energyRow}>
                <View style={{ flex: 1 }}>
                  <TextField
                    ref={energyInput}
                    label={t('client.food.custom.energy')}
                    value={energy}
                    onChangeText={(t) => {
                      setEnergy(numberOnly(t));
                      edited('energy');
                    }}
                    style={rowBad('energy')}
                    keyboardType="decimal-pad"
                    placeholder={t('client.food.custom.example', { n: 250 })}
                    maxLength={7}
                  />
                </View>
                <Segmented
                  options={ENERGY.map((value) => ({ value, label: t('client.food.custom.energyUnit', { unit: value }) }))}
                  value={energyUnit}
                  onChange={setEnergyUnit}
                  style={{ width: 132 }}
                />
              </View>
              {fieldError('energy') ? (
                <View style={{ marginTop: -Spacing.two }}>
                  <ErrorText>{fieldError('energy')}</ErrorText>
                </View>
              ) : null}
              {kj ? (
                <Text variant="footnote" tone="secondary" style={{ marginTop: -Spacing.two }}>
                  {t('client.food.custom.kjIs', { kcal: Math.round(kj / 4.184) })}
                </Text>
              ) : null}

              <View style={styles.macroRow}>
                <View style={{ flex: 1 }}>
                  <TextField
                    ref={proteinInput}
                    label={t('client.food.custom.macro', { macro: 'protein' })}
                    value={protein}
                    onChangeText={(t) => {
                      setProtein(numberOnly(t));
                      edited(['protein', 'carbs', 'fat']);
                    }}
                    style={rowBad('protein')}
                    keyboardType="decimal-pad"
                    placeholder={formatNumber(0)}
                    maxLength={6}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    ref={carbsInput}
                    label={t('client.food.custom.macro', { macro: 'carbs' })}
                    value={carbs}
                    onChangeText={(t) => {
                      setCarbs(numberOnly(t));
                      edited(['protein', 'carbs', 'fat']);
                    }}
                    style={rowBad('carbs')}
                    keyboardType="decimal-pad"
                    placeholder={formatNumber(0)}
                    maxLength={6}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    ref={fatInput}
                    label={t('client.food.custom.macro', { macro: 'fat' })}
                    value={fat}
                    onChangeText={(t) => {
                      setFat(numberOnly(t));
                      edited(['protein', 'carbs', 'fat']);
                    }}
                    style={rowBad('fat')}
                    keyboardType="decimal-pad"
                    placeholder={formatNumber(0)}
                    maxLength={6}
                  />
                </View>
              </View>
              {macroError ? (
                <View style={{ marginTop: -Spacing.two }}>
                  <ErrorText>{macroError}</ErrorText>
                </View>
              ) : null}

              <TextField
                ref={servingInput}
                label={t('client.food.custom.serving', { unit: measure })}
                optional
                value={servingSize}
                onChangeText={(t) => {
                  setServingSize(numberOnly(t));
                  edited('serving');
                }}
                error={fieldError('serving')}
                keyboardType="decimal-pad"
                placeholder={t('client.food.custom.example', { n: liquid ? 250 : 30 })}
                maxLength={7}
              />
            </View>
          </Section>
        </View>

        <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
          {t('client.food.custom.savedNote')}
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
        <View style={styles.footerInner}>
          <ErrorText>{error}</ErrorText>
          <Button title={t('client.food.custom.save')} onPress={save} loading={busy} testID="custom-save" />
        </View>
      </View>

      <FoodSheet
        mode="add"
        food={adding && saved ? saved.food : null}
        actionLabel={t('client.food.addTo', { meal })}
        onClose={() => setAdding(false)}
        onSubmit={async (amount, unit) => {
          if (!saved) return;
          await addToDiary(saved.food, amount, unit, meal, day);
          setAdding(false);
          router.dismissTo('/nutrition');
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.section,
    gap: Spacing.section,
  },
  fields: {
    gap: Spacing.three,
  },
  energyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  // The boxes share a line when one label takes two.
  macroRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  inputBad: {
    borderColor: Colors.danger,
  },
  footer: {
    paddingTop: Spacing.tight,
    paddingHorizontal: Spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  footerInner: {
    width: '100%',
    maxWidth: Layout.maxClient - Spacing.gutter * 2,
    alignSelf: 'center',
    gap: Spacing.two,
  },
}));
