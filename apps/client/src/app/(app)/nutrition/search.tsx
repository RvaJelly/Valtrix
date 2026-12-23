import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodRow, FoodSheet } from '@/components/food-sheet';
import {
  Button,
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  SearchField,
  Section,
  SkeletonRows,
  Text,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import {
  dayKey,
  foodName,
  FoodError,
  fullProduct,
  hasNutrition,
  isDayKey,
  isMeal,
  mealForNow,
  searchFoods,
  type Food,
} from '@/lib/food';
import { addToDiary, loadMyFoods, loadRecent } from '@/lib/nutrition';

function matches(food: Food, query: string) {
  const q = query.trim().toLowerCase();
  return !q || `${food.name} ${food.brand ?? ''}`.toLowerCase().includes(q);
}

// Find a food by name: the person's own foods and recent foods straight away, and
// products from Open Food Facts when they search.
export default function SearchFood() {
  const params = useLocalSearchParams<{ meal?: string; day?: string; mode?: string }>();
  const meal = isMeal(params.meal) ? params.meal : mealForNow();
  const day = isDayKey(params.day) ? params.day : dayKey(new Date());
  const recentFirst = params.mode === 'recent';
  const [query, setQuery] = useState('');
  // Null until loaded; a failed load says so (never "No recent foods").
  const [recent, setRecent] = useState<Food[] | null>(null);
  const [recentFailed, setRecentFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mine, setMine] = useState<Food[]>([]);
  const [results, setResults] = useState<{ query: string; foods: Food[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [food, setFood] = useState<Food | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let alive = true;
    Promise.all([loadRecent().catch(() => null), loadMyFoods().catch(() => [] as Food[])]).then(([r, m]) => {
      if (!alive) return;
      if (r) setRecent(r);
      else setRecentFailed(true);
      setMine(m);
    });
    return () => {
      alive = false;
    };
  }, [attempt]);

  async function search() {
    const q = query.trim();
    if (!q || searching) return;
    setSearching(true);
    setError(null);
    try {
      setResults({ query: q, foods: await searchFoods(q) });
    } catch (e) {
      setError(e instanceof FoodError ? e.message : t('client.food.search.failed'));
    }
    setSearching(false);
  }

  // A product with no name is stored as the English "Unnamed product" (lib/food.ts foodName): the form starts with
  // an empty name then, for the person to type the food's own.
  function enterYourself(from?: Food | null) {
    const name = from ? (foodName(from.name) === from.name ? from.name : '') : query.trim();
    router.push({
      pathname: '/nutrition/custom',
      params: { meal, day, barcode: from?.barcode ?? '', name, brand: from?.brand ?? '', known: from ? 'yes' : '' },
    });
  }

  // Products from a search open from their full product page, which has the serving size.
  async function open(item: Food, key: string) {
    setError(null);
    if (item.source !== 'off' || !item.barcode) return hasNutrition(item) ? setFood(item) : enterYourself(item);
    setOpening(key);
    try {
      const full = await fullProduct(item);
      if (hasNutrition(full)) setFood(full);
      else enterYourself(full);
    } catch (e) {
      setError(e instanceof FoodError ? e.message : t('client.food.search.openFailed'));
    }
    setOpening(null);
  }

  const myMatches = mine.filter((f) => matches(f, query));
  const recentMatches = (recent ?? []).filter((f) => matches(f, query));
  const recentSection: { key: string; title: Key; foods: Food[] } = {
    key: 'recent',
    title: 'client.food.search.recent',
    foods: recentMatches,
  };
  const mineSection: { key: string; title: Key; foods: Food[] } = {
    key: 'mine',
    title: 'client.food.search.mine',
    foods: myMatches,
  };
  // While searching, the person's own foods come first; otherwise what they had lately.
  const sections = !recentFirst && query.trim() ? [mineSection, recentSection] : [recentSection, mineSection];
  // The one orange button: search for what's typed, until it has been searched.
  const canSearch = !!query.trim() && results?.query !== query.trim();

  // Recent foods first: in their place while they load or after they failed (never "No recent foods" then).
  const recentWait =
    recentFirst && !recent && !query.trim() ? (
      recentFailed ? (
        <Notice
          tone="danger"
          action={{
            label: t('client.food.tryAgain'),
            onPress: () => {
              setRecentFailed(false);
              setAttempt((n) => n + 1);
            },
            testID: 'food-recent-retry',
          }}>
          {t('client.food.search.recentFailed')}
        </Notice>
      ) : (
        <View testID="food-recent-loading">
          <Section title={t('client.food.search.recent')}>
            <SkeletonRows count={3} avatar />
          </Section>
        </View>
      )
    ) : null;

  const list = (title: Key, key: string, foods: Food[]) =>
    foods.length ? (
      <Section key={key} title={t(title)}>
        <Group>
          {foods.map((f, i) => (
            <FoodRow
              key={`${key}-${f.barcode ?? f.name}-${i}`}
              food={f}
              grouped
              last={i === foods.length - 1}
              loading={opening === `${key}-${i}`}
              onPress={() => open(f, `${key}-${i}`)}
            />
          ))}
        </Group>
      </Section>
    ) : null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Stack.Screen options={{ title: t(recentFirst ? 'client.food.search.recentTitle' : 'client.food.search.title') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t('client.food.search.placeholder')}
          accessibilityLabel={t('client.food.search.field')}
          autoFocus={!recentFirst}
          onSubmitEditing={search}
        />

        <Group>
          <ListRow
            title={t('client.food.search.scan')}
            leading={<IconTile icon="barcode-outline" />}
            onPress={() => router.replace({ pathname: '/nutrition/scan', params: { meal, day } })}
            titleLines={2}
            compact
          />
          <ListRow
            title={t('client.food.search.custom')}
            leading={<IconTile icon="create-outline" />}
            onPress={() => enterYourself()}
            titleLines={2}
            compact
            last
          />
        </Group>

        <ErrorText>{error}</ErrorText>

        {sections.map((s) =>
          s.key === 'recent' && recentWait ? <View key="recent">{recentWait}</View> : list(s.title, s.key, s.foods),
        )}

        {searching ? (
          <Section title={t('client.food.search.products')}>
            <SkeletonRows count={4} avatar />
          </Section>
        ) : null}

        {results && !searching ? (
          results.foods.length ? (
            <View style={{ gap: Spacing.tight }}>
              {list('client.food.search.products', 'results', results.foods)}
              <Text variant="footnote" tone="tertiary" style={{ textAlign: 'center' }}>
                {t('client.food.search.credit')}
              </Text>
            </View>
          ) : (
            <EmptyState
              compact
              icon="search-outline"
              title={t('client.food.search.nothing', { query: results.query })}
              message={t('client.food.search.nothingHint')}
            />
          )
        ) : null}

        {recent && recentFirst && !recent.length && !query.trim() ? (
          <EmptyState
            compact
            icon="time-outline"
            title={t('client.food.search.noRecent')}
            message={t('client.food.search.noRecentHint')}
          />
        ) : null}
      </ScrollView>

      {canSearch && !searching ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
          <Button
            title={t('client.food.search.searchFor', { query: query.trim() })}
            icon="search-outline"
            onPress={search}
            style={styles.footerButton}
          />
        </View>
      ) : null}

      <FoodSheet
        mode="add"
        food={food}
        actionLabel={t('client.food.addTo', { meal })}
        onClose={() => setFood(null)}
        onSubmit={async (amount, unit) => {
          if (!food) return;
          await addToDiary(food, amount, unit, meal, day);
          setFood(null);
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
    // The same side margins as the other tabs.
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.four,
  },
  footer: {
    paddingTop: Spacing.tight,
    paddingHorizontal: Spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  footerButton: {
    width: '100%',
    maxWidth: Layout.maxClient - Spacing.gutter * 2,
    alignSelf: 'center',
  },
}));
