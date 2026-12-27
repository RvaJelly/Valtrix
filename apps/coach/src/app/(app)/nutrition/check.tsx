import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { FoodRow, FoodSheet } from '@/components/food-sheet';
import { Body, Button, ErrorText, Group, IconTile, ListRow, SearchField, SkeletonRows, Text } from '@/components/ui';
import { Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { FoodError, fullProduct, searchFoods, type Food } from '@/lib/food';

// Look up any food's calories, protein, carbs and fat, by barcode or by name.
export default function CheckFood() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ query: string; foods: Food[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [opening, setOpening] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [food, setFood] = useState<Food | null>(null);

  async function search() {
    const q = query.trim();
    if (!q || searching) return;
    setSearching(true);
    setError(null);
    try {
      setResults({ query: q, foods: await searchFoods(q) });
    } catch (e) {
      setError(e instanceof FoodError ? e.message : t('coach.nutrition.check.searchFailed'));
    }
    setSearching(false);
  }

  // Products open from their full product page, which has the serving size.
  async function open(item: Food, index: number) {
    setError(null);
    if (!item.barcode) return setFood(item);
    setOpening(index);
    try {
      setFood(await fullProduct(item));
    } catch (e) {
      setError(e instanceof FoodError ? e.message : t('coach.nutrition.check.openFailed'));
    }
    setOpening(null);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Stack.Screen options={{ title: t('coach.nutrition.check.title') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Group>
          <ListRow
            title={t('coach.nutrition.check.scan')}
            titleLines={0}
            subtitle={t('coach.nutrition.check.scanHint')}
            subtitleLines={0}
            leading={<IconTile icon="barcode-outline" />}
            onPress={() => router.push('/nutrition/scan')}
            last
          />
        </Group>

        <Text variant="label" tone="secondary" style={styles.or}>
          {t('coach.nutrition.check.or')}
        </Text>
        <View style={styles.searchRow}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('coach.nutrition.check.example')}
            accessibilityLabel={t('coach.nutrition.check.searchSpoken')}
            autoCapitalize="sentences"
            onSubmitEditing={search}
            style={styles.search}
          />
          <Button
            title={t('coach.nutrition.check.search')}
            variant="secondary"
            size="medium"
            onPress={search}
            loading={searching}
            disabled={!query.trim()}
            testID="food-search"
          />
        </View>

        <ErrorText>{error}</ErrorText>
        {searching ? <SkeletonRows count={4} /> : null}

        {results && !searching ? (
          results.foods.length ? (
            <View style={{ gap: Spacing.two }}>
              {results.foods.map((f, i) => (
                <FoodRow
                  key={`${f.barcode ?? f.name}-${i}`}
                  food={f}
                  loading={opening === i}
                  onPress={() => open(f, i)}
                />
              ))}
              <Text variant="footnote" tone="secondary" style={styles.credit}>
                {t('coach.nutrition.check.credit')}
              </Text>
            </View>
          ) : (
            <Body secondary>{t('coach.nutrition.check.nothing', { query: results.query })}</Body>
          )
        ) : null}
      </ScrollView>

      <FoodSheet mode="info" food={food} onClose={() => setFood(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.three,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  or: {
    textAlign: 'center',
  },
  // The button goes under the field when a longer word on it would leave the field too little room for its example.
  searchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  search: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 216, // the magnifier and an example of 20 characters
  },
  credit: {
    textAlign: 'center',
    marginTop: Spacing.two,
  },
}));
