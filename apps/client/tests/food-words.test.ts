/// <reference types="node" />
// lib/food.ts in the person's language and formats (PLAN X5; design-worldwide 4.4, 4.10, 7.7). In English, region
// ZA, the numbers, amounts, meal names, days and messages are today's, byte for byte: each helper is compared with
// the code before Release C, copied below as BEFORE. In another language the meal names and messages come from
// shared.food keys, and food search asks Open Food Facts for names in the app language and puts the products of the
// format region first. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, mock, test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, t } from '@/i18n/runtime';
import { KEPT, type DeviceFormats, type Formats } from '@/i18n/storage';
import {
  amountInput,
  countrySlug,
  dayTitle,
  factsLines,
  FOOD_CREDIT,
  foodCredit,
  FoodError,
  formatAmount,
  formatGrams,
  formatKcal,
  formatNumber,
  foodName,
  lookupBarcode,
  mealLabel,
  mealName,
  MEALS,
  perServing,
  searchFoods,
  type Food,
  type Macros,
} from '@/lib/food';
import { parseNumber } from '@/lib/units';

process.env.TZ = 'Africa/Johannesburg';
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-09T08:00:00.000Z') });

const NO_DEVICE: DeviceFormats = { region: null, hourCycle: null, firstDay: null };
const formats = (f: Partial<Formats>): Formats => ({ region: null, hourCycle: null, firstDay: null, digits: null, ...f });

// Today's look: English, region ZA, 24-hour, weeks from Monday (design-worldwide 2.8).
function english() {
  activate('en', en, { formats: { ...KEPT }, device: NO_DEVICE });
}
english();
afterEach(english);

// A test language: its CLDR pack (i18n/data/cldr), the English messages but for some of shared.food, which take test
// words in the language, as a translation would give them.
const keys = en.keys as readonly string[];
function bundleOf(lang: string, own: Record<string, string>) {
  const pack = JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
  for (const key of Object.keys(own)) assert.ok(keys.includes(key), `no such key: ${key}`);
  const messages = en.messages.map((m, i) => (keys[i] in own ? own[keys[i]] : m));
  return { v: 1, locale: lang, dir: lang === 'ar' ? 'rtl' : 'ltr', hash: en.hash, messages, format: pack } as unknown as typeof en;
}
const AF_WORDS = {
  'shared.food.meal.breakfast': 'Ontbyt',
  'shared.food.meal.lunch': 'Middagete',
  'shared.food.meal.dinner': 'Aandete',
  'shared.food.meal.snacks': 'Peuselhappies',
  'shared.food.credit': 'Kosfeite van Open Food Facts',
  'shared.food.unnamed': 'Produk sonder naam',
  'shared.food.error.trouble': 'Kon dit nie nou opsoek nie. Probeer weer.',
};
const AF = bundleOf('af', AF_WORDS);
const AR = bundleOf('ar', {});

// ---------------------------------------------------------------------------------------------------------------
// The code before Release C (apps/*/src/lib/food.ts at the train base), for comparing.

type Unit = 'g' | 'ml' | 'serving';
const BEFORE = {
  formatNumber(n: number) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  },
  formatKcal(n: number) {
    return `${BEFORE.formatNumber(n)}\u00a0kcal`;
  },
  formatGrams(n: number | null) {
    if (n === null) return '–';
    return n < 10 ? `${Math.round(n * 10) / 10}\u00a0g` : `${Math.round(n)}\u00a0g`;
  },
  tidy(n: number) {
    return String(Math.round(n * 100) / 100);
  },
  formatAmount(amount: number, unit: Unit) {
    if (unit === 'serving') return `${BEFORE.tidy(amount)} ${amount === 1 ? 'serving' : 'servings'}`;
    return `${BEFORE.tidy(amount)} ${unit}`;
  },
  servingLabel(food: Food) {
    const size = food.serving?.size;
    if (size) return `1 serving (${BEFORE.tidy(size)} ${food.liquid ? 'ml' : 'g'})`;
    return food.serving?.label ? `1 serving (${food.serving.label})` : '1 serving';
  },
  // components/food-sheet.tsx's lines of figures.
  factsLines(food: Food) {
    const keep = (text: string) => text.replace(/ /g, '\u00A0');
    const line = (label: string, n: Macros) =>
      [
        `${label}: ${keep(BEFORE.formatKcal(n.kcal))}`,
        keep(`Protein ${BEFORE.formatGrams(n.protein)}`),
        keep(`Carbs ${BEFORE.formatGrams(n.carbs)}`),
        keep(`Fat ${BEFORE.formatGrams(n.fat)}`),
      ].join(' · ');
    const serving = perServing(food);
    return [
      food.per100 ? line(`Per 100 ${food.liquid ? 'ml' : 'g'}`, food.per100) : null,
      serving ? line(BEFORE.servingLabel(food), serving) : null,
    ].filter((f): f is string => !!f);
  },
  meals: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'],
  credit: 'Food facts from Open Food Facts',
  unnamed: 'Unnamed product',
  trouble: 'Couldn’t look that up right now. Try again.',
  barcode: 'Barcodes have 6 to 14 numbers. Check the number and try again.',
};

const NUMBERS = [0, 0.04, 0.05, 1, 4.5, 4.55, 9.94, 9.96, 10, 12.4, 99.5, 100, 250, 999, 999.4];
const BIG = [999.6, 1000, 1250, 12345, 123456.7];

// Isolation marks (FSI, PDI) around a text argument: invisible, so compared apart.
const unmarked = (s: string) => s.replace(/[\u2068\u2069]/g, '');

function food(f: Partial<Food>): Food {
  return { barcode: null, name: 'Oats', brand: null, image: null, liquid: false, per100: null, serving: null, source: 'off', ...f };
}

// ---------------------------------------------------------------------------------------------------------------

test('English, region ZA: numbers, kcal and grams are today’s, byte for byte', () => {
  for (const n of [...NUMBERS, ...BIG]) {
    assert.equal(formatNumber(n), BEFORE.formatNumber(n), `formatNumber(${n})`);
    assert.equal(formatKcal(n), BEFORE.formatKcal(n), `formatKcal(${n})`);
  }
  for (const n of NUMBERS) assert.equal(formatGrams(n), BEFORE.formatGrams(n), `formatGrams(${n})`);
  assert.equal(formatGrams(null), BEFORE.formatGrams(null));
  assert.equal(formatKcal(1250), '1\u00a0250\u00a0kcal');
  // The one change: 1 000 g or more of a macro is grouped, as kcal always were.
  assert.equal(BEFORE.formatGrams(1250), '1250\u00a0g');
  assert.equal(formatGrams(1250), '1\u00a0250\u00a0g');
});

// Grams and millilitres take CLDR's unit pattern (design-worldwide 4.4), whose English joins the number and the unit
// with a no-break space where the code before wrote a plain one.
const unitSpace = (s: string) => s.replace(/ (g|ml)\b/g, '\u00a0$1');

test('English, region ZA: amounts and servings are today’s below 1 000 (g and ml with CLDR’s no-break space)', () => {
  for (const n of NUMBERS) {
    assert.equal(formatAmount(n, 'serving'), BEFORE.formatAmount(n, 'serving'), `formatAmount(${n}, serving)`);
    for (const unit of ['g', 'ml'] as const) {
      assert.equal(formatAmount(n, unit), unitSpace(BEFORE.formatAmount(n, unit)), `formatAmount(${n}, ${unit})`);
    }
  }
  assert.equal(formatAmount(250, 'ml'), '250\u00a0ml');
  assert.equal(formatAmount(1.5, 'serving'), '1.5 servings');
  // A number of 1 000 or more is grouped the format region's way, as every other number in the app.
  assert.equal(BEFORE.formatAmount(1500, 'ml'), '1500 ml');
  assert.equal(formatAmount(1500, 'ml'), '1\u00a0500\u00a0ml');
});

test('English, region ZA: the food sheet’s figures are today’s, each line one message', () => {
  const per100: Macros = { kcal: 370, protein: 13.2, carbs: 58.7, fat: 7.6 };
  const one: Macros = { kcal: 210, protein: 30, carbs: 12, fat: null };
  const shapes: Food[] = [
    food({ per100 }),
    food({ liquid: true, per100: { kcal: 32, protein: 0, carbs: 8, fat: 0 } }),
    food({ per100, serving: { size: 40, label: '40 g', macros: null } }),
    food({ liquid: true, per100, serving: { size: 330, label: '1 can', macros: null } }),
    food({ per100, serving: { size: 37.5, label: null, macros: null } }),
    food({ serving: { size: null, label: '2 slices', macros: one } }),
    food({ serving: { size: null, label: null, macros: one } }),
    food({ per100: { kcal: 1250.4, protein: null, carbs: null, fat: null } }),
  ];
  for (const f of shapes) {
    const now = factsLines(f).map(unmarked);
    const before = BEFORE.factsLines(f).map((line) => line.replace(/^(Per 100|1 serving \([\d.]+) (g|ml)/, '$1\u00a0$2'));
    assert.deepEqual(now, before, JSON.stringify(f));
  }
  assert.equal(
    factsLines(shapes[0])[0],
    'Per \u2068100\u00a0g\u2069: 370\u00a0kcal · Protein\u00a0\u206813\u00a0g\u2069 · Carbs\u00a0\u206859\u00a0g\u2069 · Fat\u00a0\u20687.6\u00a0g\u2069',
  );
  // A serving the pack names in its own words is text in its own direction, isolated.
  assert.equal(factsLines(shapes[5])[0].startsWith('1 serving (\u20682 slices\u2069): 210\u00a0kcal'), true);
});

test('English: meal names, the credit and messages are today’s', () => {
  assert.deepEqual(
    MEALS.map((m) => m.label),
    BEFORE.meals,
  );
  assert.equal(mealLabel('dinner'), 'Dinner');
  assert.equal(mealLabel(undefined), 'Snacks');
  assert.equal(mealLabel('brunch'), 'Snacks');
  assert.equal(FOOD_CREDIT, BEFORE.credit);
  assert.equal(foodCredit(), BEFORE.credit);
  assert.equal(t('shared.food.error.trouble'), BEFORE.trouble);
  assert.equal(t('shared.food.unnamed'), BEFORE.unnamed);
});

test('English: days are Today, Yesterday, Tomorrow or the day in full, as before', () => {
  const today = new Date('2026-10-09T10:00:00+02:00');
  assert.equal(dayTitle('2026-10-09', today), 'Today');
  assert.equal(dayTitle('2026-10-08', today), 'Yesterday');
  assert.equal(dayTitle('2026-10-10', today), 'Tomorrow');
  // lib/format.ts longDate, as before (tests/format-golden.test.ts holds its English).
  assert.equal(dayTitle('2026-10-06', today), 'Tuesday 6\u00a0October');
  assert.equal(dayTitle('2025-12-31', today), 'Wednesday 31\u00a0December\u00a02025');
});

test('a meal a plan left unnamed shows in the reader’s words; any other name as typed', () => {
  assert.equal(mealName('Meal 1'), 'Meal 1');
  assert.equal(mealName(' Meal 12 '), 'Meal 12');
  assert.equal(mealName('Meal one'), 'Meal one');
  assert.equal(mealName('Pre-workout'), 'Pre-workout');
  activate('ar', AR, { formats: formats({ digits: 'arab' }), device: NO_DEVICE });
  assert.equal(mealName('Meal 3'), 'Meal ٣');
  assert.equal(mealName('Pre-workout'), 'Pre-workout');
});

test('another language: meal names, the credit and messages from shared.food keys', () => {
  activate('af', AF, { formats: null, device: NO_DEVICE });
  assert.deepEqual(
    MEALS.map((m) => m.label),
    ['Ontbyt', 'Middagete', 'Aandete', 'Peuselhappies'],
  );
  assert.equal(mealLabel('lunch'), 'Middagete');
  // The credit follows the language (a live binding, for the screens that show it as a value).
  assert.equal(FOOD_CREDIT, AF_WORDS['shared.food.credit']);
  assert.equal(foodCredit(), AF_WORDS['shared.food.credit']);
  english();
  assert.equal(FOOD_CREDIT, BEFORE.credit);
  assert.equal(foodCredit(), BEFORE.credit);
});

test('another language and its digits: amounts and the amount field use them, and parseNumber reads them back', () => {
  activate('ar', AR, { formats: formats({ region: 'EG', digits: 'arab' }), device: NO_DEVICE });
  assert.equal(formatKcal(1250).includes('١'), true);
  assert.doesNotMatch(formatAmount(250, 'ml'), /[0-9]/);
  assert.doesNotMatch(factsLines(food({ per100: { kcal: 370, protein: 13, carbs: 58, fat: 7.6 } })).join(''), /[0-9]/);
  assert.doesNotMatch(formatGrams(4.5) ?? '', /[0-9]/);
  for (const n of [0.5, 1, 37.5, 125, 1500, 2.25]) {
    const typed = amountInput(n);
    assert.doesNotMatch(typed, /[0-9]/, `amountInput(${n}) = ${typed}`);
    assert.equal(parseNumber(typed), n, `parseNumber(amountInput(${n}))`);
  }
  english();
  assert.equal(amountInput(37.5), '37.5');
  assert.equal(amountInput(1500), '1500');
});

test('countrySlug: the region’s English name as Open Food Facts tags countries, whatever the language', () => {
  assert.equal(countrySlug('ZA'), 'south-africa');
  assert.equal(countrySlug('GB'), 'united-kingdom');
  assert.equal(countrySlug('US'), 'united-states');
  assert.equal(countrySlug('CI'), 'cote-d-ivoire');
  // Every English region name with an accent, folded by the letter table (no String.prototype.normalize).
  assert.equal(countrySlug('AX'), 'aland-islands');
  assert.equal(countrySlug('BL'), 'st-barthelemy');
  assert.equal(countrySlug('CW'), 'curacao');
  assert.equal(countrySlug('RE'), 'reunion');
  assert.equal(countrySlug('ST'), 'sao-tome-principe');
  assert.equal(countrySlug('TR'), 'turkiye');
  const normalize = mock.method(String.prototype, 'normalize');
  try {
    for (const region of ['AX', 'BL', 'CI', 'CW', 'RE', 'ST', 'TR', 'ZA']) {
      assert.match(countrySlug(region), /^[a-z0-9]+(?:-[a-z0-9]+)*$/, region);
    }
    assert.equal(normalize.mock.callCount(), 0);
  } finally {
    normalize.mock.restore();
  }
  activate('ar', AR, { formats: formats({ region: 'SA', digits: 'arab' }), device: NO_DEVICE });
  assert.equal(countrySlug('ZA'), 'south-africa');
  assert.equal(countrySlug('SA'), 'saudi-arabia');
});

// ---------------------------------------------------------------------------------------------------------------
// Food search against a stand-in for Open Food Facts.

type Answer = { status?: number; body: unknown };
function openFoodFacts(answer: (url: URL) => Answer) {
  const asked: URL[] = [];
  mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input);
    asked.push(url);
    const a = answer(url);
    return { status: a.status ?? 200, json: async () => a.body } as unknown as Response;
  });
  return asked;
}
afterEach(() => mock.restoreAll());

const SEARCH_FIELDS_BEFORE =
  'code,product_name,brands,nutriments,serving_size,serving_quantity,quantity,image_front_small_url,countries';
const PRODUCT_FIELDS_BEFORE =
  'code,product_name,product_name_en,generic_name,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,quantity,image_front_small_url';

const NUTRIMENTS = { 'energy-kcal_100g': 370 };

test('English, region ZA: search asks as before, South African products first', async () => {
  const asked = openFoodFacts((url) =>
    url.searchParams.get('q')?.includes('countries:')
      ? { body: { hits: [{ code: '6001234567890', product_name: 'Jungle Oats', brands: 'Jungle', nutriments: NUTRIMENTS }] } }
      : {
          body: {
            hits: [
              { code: '5000000000001', product_name: 'Porridge Oats', nutriments: NUTRIMENTS, countries: ['en:united-kingdom'] },
              { code: '6009876543210', product_name: 'Oats', product_name_en: 'Oats (en)', nutriments: NUTRIMENTS, countries: ['en:south-africa'] },
            ],
          },
        },
  );
  const foods = await searchFoods('oats');
  assert.equal(asked.length, 2);
  const local = asked.find((u) => u.searchParams.get('q')?.includes('countries:'))!;
  const world = asked.find((u) => !u.searchParams.get('q')?.includes('countries:'))!;
  assert.equal(local.searchParams.get('q'), 'oats countries:"en:south-africa"');
  assert.equal(world.searchParams.get('q'), 'oats');
  for (const u of asked) {
    assert.equal(u.searchParams.get('langs'), 'en');
    assert.equal(u.searchParams.get('fields'), SEARCH_FIELDS_BEFORE);
  }
  // The South African products before the British one; a name as the product gives it, as before.
  assert.deepEqual(
    foods.map((f) => f.name),
    ['Jungle Oats', 'Oats', 'Porridge Oats'],
  );
});

test('another language and region: names in the language first, that region’s products first', async () => {
  activate('af', AF, { formats: formats({ region: 'NA' }), device: NO_DEVICE });
  const asked = openFoodFacts((url) =>
    url.searchParams.get('q')?.includes('countries:')
      ? { body: { hits: [] } }
      : {
          body: {
            hits: [
              { code: '5000000000001', product_name: 'Porridge Oats', nutriments: NUTRIMENTS, countries: 'en:south-africa' },
              { code: '6009876543210', product_name: 'Oats', product_name_af: 'Hawermout', nutriments: NUTRIMENTS, countries: 'en:namibia' },
              { code: '6000000000002', product_name: { af: 'Mieliepap', en: 'Maize meal' }, nutriments: NUTRIMENTS },
            ],
          },
        },
  );
  const foods = await searchFoods('oats');
  const local = asked.find((u) => u.searchParams.get('q')?.includes('countries:'))!;
  assert.equal(local.searchParams.get('q'), 'oats countries:"en:namibia"');
  for (const u of asked) {
    assert.equal(u.searchParams.get('langs'), 'af,en');
    assert.match(u.searchParams.get('fields') ?? '', /(^|,)product_name_af(,|$)/);
  }
  assert.deepEqual(
    foods.map((f) => f.name),
    ['Hawermout', 'Porridge Oats', 'Mieliepap'],
  );
});

test('a barcode: the product in the language, “Unnamed product” kept in English and shown in it, messages in it', async () => {
  activate('af', AF, { formats: null, device: NO_DEVICE });
  const asked = openFoodFacts((url) =>
    url.pathname.endsWith('/6001234567890')
      ? { body: { status: 1, product: { code: '6001234567890', nutriments: NUTRIMENTS } } }
      : { status: 500, body: null },
  );
  const found = await lookupBarcode('6001234567890');
  // A product with no name keeps the English, so the diary stores it as before Release C (design-worldwide 7.7), and
  // shows in the active language's words.
  assert.equal(found?.name, BEFORE.unnamed);
  assert.equal(foodName(found?.name ?? ''), AF_WORDS['shared.food.unnamed']);
  assert.equal(foodName('Hawermout'), 'Hawermout');
  assert.match(asked[0].searchParams.get('fields') ?? '', /product_name_af,product_name_en/);
  await assert.rejects(lookupBarcode('6001234567891'), (e: unknown) => {
    assert.ok(e instanceof FoodError);
    assert.equal(e.code, 'trouble');
    assert.equal(e.message, AF_WORDS['shared.food.error.trouble']);
    return true;
  });

  english();
  const before = openFoodFacts(() => ({ body: { status: 1, product: { code: '6001234567890', nutriments: NUTRIMENTS } } }));
  assert.equal((await lookupBarcode('6001234567890'))?.name, BEFORE.unnamed);
  assert.equal(foodName(BEFORE.unnamed), BEFORE.unnamed);
  assert.equal(before[0].searchParams.get('fields'), PRODUCT_FIELDS_BEFORE);
  await assert.rejects(lookupBarcode('12'), (e: unknown) => e instanceof FoodError && e.code === 'barcode' && e.message === BEFORE.barcode);
});
