import { Platform } from 'react-native';

import { fmt, formatPrefs, inEnglish, locale, onLanguageChange, t, type Key } from '@/i18n/runtime';
import { longDate, relativeDay, unitText } from '@/lib/format';
import { formatNumber as numberText, trim } from '@/lib/units';

// Food facts and diary sums shared by Voltrix and Voltrix Coach (the same file is in both apps).
// Products come from Open Food Facts (openfoodfacts.org), a free food database with many
// South African products. Its data is open, and it asks apps to say where it came from.
//
// In the person's language and formats (design-worldwide 4.4, 4.10, 7.7): meal names and messages are keys, numbers
// and units come from fmt(), and searches ask for product names in the app language first and put the products of
// the format region first.

export type Macros = { kcal: number; protein: number | null; carbs: number | null; fat: number | null };
export type Unit = 'g' | 'ml' | 'serving';

export type Food = {
  barcode: string | null;
  name: string;
  brand: string | null;
  image: string | null;
  // Drinks are measured in ml.
  liquid: boolean;
  // Per 100 g (100 ml for drinks), when known.
  per100: Macros | null;
  // One serving: its size in g (ml) and what it holds, when known.
  serving: { size: number | null; label: string | null; macros: Macros | null } | null;
  // Open Food Facts, the person's own foods or their recent diary.
  source: 'off' | 'mine' | 'recent';
};

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

const MEAL_NAMES: Record<Meal, Key> = {
  breakfast: 'shared.food.meal.breakfast',
  lunch: 'shared.food.meal.lunch',
  dinner: 'shared.food.meal.dinner',
  snacks: 'shared.food.meal.snacks',
};

// The four meals in order; each label is read in the language on screen when it is used.
export const MEALS: readonly { readonly key: Meal; readonly label: string }[] = (Object.keys(MEAL_NAMES) as Meal[]).map(
  (key) => ({
    key,
    get label() {
      return t(MEAL_NAMES[key]);
    },
  }),
);

export function mealLabel(meal: string | undefined) {
  return t(MEAL_NAMES[isMeal(meal) ? meal : 'snacks']);
}

// A meal of a trainer's plan by its stored name (design-worldwide 7.7): a meal left unnamed is saved as the English
// "Meal 1", "Meal 2", and shows as the reader's own words for it; any other name shows as typed.
export function mealName(name: string) {
  const unnamed = /^Meal (\d+)$/.exec(name.trim());
  return unnamed ? t('shared.food.mealDefault', { n: Number(unnamed[1]) }) : name;
}

// A food by its stored name (design-worldwide 7.7): a product from Open Food Facts with no name is saved as the English
// "Unnamed product" (parseProduct below), and shows as the reader's own words for it; any other name shows as it is.
export function foodName(name: string) {
  return name === inEnglish(() => t('shared.food.unnamed')) ? t('shared.food.unnamed') : name;
}

export function isMeal(value: unknown): value is Meal {
  return MEALS.some((m) => m.key === value);
}

// The meal people are most likely having now (the hours are the same in every language).
export function mealForNow(date = new Date()): Meal {
  const hour = date.getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snacks';
}

// A food someone logged, with what the amount they ate adds up to.
export type DiaryEntry = {
  id: string;
  day: string;
  meal: Meal;
  name: string;
  brand: string | null;
  barcode?: string | null;
  amount: number;
  unit: Unit;
  kcal: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  created_at: string;
};

export type Totals = { kcal: number; protein: number; carbs: number; fat: number };

// A trainer's daily targets. Any of them can be left out.
export type Targets = { kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null };

export type PlanMeal = { name: string; food?: string };

// Numbers come back from the database as numbers or strings.
function toNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function cleanEntry(row: Record<string, unknown>): DiaryEntry {
  return {
    id: String(row.id),
    day: String(row.day),
    meal: isMeal(row.meal) ? row.meal : 'snacks',
    name: String(row.name ?? ''),
    brand: (row.brand as string | null) ?? null,
    barcode: (row.barcode as string | null) ?? null,
    amount: toNumber(row.amount) ?? 0,
    unit: row.unit === 'ml' || row.unit === 'serving' ? row.unit : 'g',
    kcal: toNumber(row.kcal) ?? 0,
    protein: toNumber(row.protein),
    carbs: toNumber(row.carbs),
    fat: toNumber(row.fat),
    created_at: String(row.created_at ?? ''),
  };
}

export function totalsOf(entries: Pick<DiaryEntry, 'kcal' | 'protein' | 'carbs' | 'fat'>[]): Totals {
  return entries.reduce<Totals>(
    (t, e) => ({
      kcal: t.kcal + e.kcal,
      protein: t.protein + (e.protein ?? 0),
      carbs: t.carbs + (e.carbs ?? 0),
      fat: t.fat + (e.fat ?? 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

// Protein and carbs have 4 kcal a gram, fat 9.
export function kcalFromMacros(protein: number | null, carbs: number | null, fat: number | null) {
  return (protein ?? 0) * 4 + (carbs ?? 0) * 4 + (fat ?? 0) * 9;
}

// ---------- Amounts ----------

function scale(m: Macros, factor: number): Macros {
  const times = (v: number | null) => (v === null ? null : v * factor);
  return { kcal: m.kcal * factor, protein: times(m.protein), carbs: times(m.carbs), fat: times(m.fat) };
}

export function baseUnit(food: Food): Unit {
  return food.liquid ? 'ml' : 'g';
}

// What one serving holds, from the label or worked out from its size.
export function perServing(food: Food): Macros | null {
  if (food.serving?.macros) return food.serving.macros;
  if (food.serving?.size && food.per100) return scale(food.per100, food.serving.size / 100);
  return null;
}

export function unitsFor(food: Food): Unit[] {
  const units: Unit[] = [];
  if (food.per100) units.push(baseUnit(food));
  if (perServing(food)) units.push('serving');
  return units;
}

export function hasNutrition(food: Food) {
  return unitsFor(food).length > 0;
}

// What an amount of a food adds up to.
export function nutrientsFor(food: Food, amount: number, unit: Unit): Macros | null {
  if (!(amount > 0)) return null;
  if (unit === 'serving') {
    const one = perServing(food);
    return one ? scale(one, amount) : null;
  }
  return food.per100 ? scale(food.per100, amount / 100) : null;
}

// The amount a food starts at: one serving when there is one, otherwise 100 g.
export function startingAmount(food: Food): { amount: number; unit: Unit } {
  if (perServing(food)) return { amount: 1, unit: 'serving' };
  return { amount: 100, unit: baseUnit(food) };
}

// A food rebuilt from a diary entry, so it can be added again or its amount changed.
export function foodFromEntry(
  e: Pick<DiaryEntry, 'name' | 'brand' | 'barcode' | 'amount' | 'unit' | 'kcal' | 'protein' | 'carbs' | 'fat'>,
): Food {
  const per = (v: number | null, factor: number) => (v === null ? null : v * factor);
  const factor = e.unit === 'serving' ? 1 / e.amount : 100 / e.amount;
  const macros: Macros = {
    kcal: e.kcal * factor,
    protein: per(e.protein, factor),
    carbs: per(e.carbs, factor),
    fat: per(e.fat, factor),
  };
  return {
    barcode: e.barcode ?? null,
    name: e.name,
    brand: e.brand,
    image: null,
    liquid: e.unit === 'ml',
    per100: e.unit === 'serving' ? null : macros,
    serving: e.unit === 'serving' ? { size: null, label: null, macros } : null,
    source: 'recent',
  };
}

// ---------- Words and numbers ----------
// In the format locale's digits, grouping and unit patterns (design-worldwide 4.4). In English, region ZA, as before:
// "1 250", "1 250 kcal", "4.5 g", with no-break spaces.

// A whole number: 1250 -> "1 250".
export function formatNumber(n: number) {
  return numberText(n);
}

export function formatKcal(n: number) {
  return unitText(Math.round(n), 'kilocalorie');
}

// Grams of protein, carbs or fat: one decimal for small amounts.
export function formatGrams(n: number | null) {
  if (n === null) return '–';
  return unitText(n, 'gram', 'short', n < 10 ? 1 : 0);
}

// Rounded to at most two decimals, as amounts are kept.
function tidy(n: number) {
  return Math.round(n * 100) / 100;
}

// Grams and millilitres with the format locale's unit patterns ("150 g", "250 ml"); servings are a plural.
function measure(amount: number, unit: Exclude<Unit, 'serving'>) {
  return unitText(tidy(amount), unit === 'ml' ? 'milliliter' : 'gram');
}

export function formatAmount(amount: number, unit: Unit) {
  return unit === 'serving' ? t('shared.food.servings', { amount: tidy(amount) }) : measure(amount, unit);
}

// The food sheet's lines of figures under a food's name: per 100 g (100 ml for a drink) and per serving, each one
// whole message. Each figure keeps its name and unit on one line ("Fat 7.6 g"), so a narrow sheet wraps at the dots,
// never inside a figure.
export function factsLines(food: Food): string[] {
  const keep = (figure: string) => figure.replace(/ /g, '\u00A0');
  const figures = (n: Macros) => ({
    kcal: Math.round(n.kcal),
    protein: keep(formatGrams(n.protein)),
    carbs: keep(formatGrams(n.carbs)),
    fat: keep(formatGrams(n.fat)),
  });
  const unit = baseUnit(food) === 'ml' ? 'ml' : 'g';
  const lines: string[] = [];
  if (food.per100) {
    lines.push(t('shared.food.sheet.factsPer100', { amount: keep(measure(100, unit)), ...figures(food.per100) }));
  }
  const serving = perServing(food);
  if (serving) {
    // The serving's size as the app writes grams or millilitres, or as the pack gives it, in its own words.
    const portion = food.serving?.size ? keep(measure(food.serving.size, unit)) : food.serving?.label;
    lines.push(
      portion
        ? t('shared.food.sheet.factsServingOf', { count: 1, size: portion, ...figures(serving) })
        : t('shared.food.sheet.factsServing', { count: 1, ...figures(serving) }),
    );
  }
  return lines;
}

// An amount as a text field holds it: at most two decimals, no grouping, in the format locale's digits and decimal
// mark, so lib/units.ts parseNumber reads it back.
export function amountInput(n: number) {
  return trim(n, 2);
}

// ---------- Days ----------
// The diary uses the day on the phone ("2026-10-08"), so late dinners land on the right day.

export function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function fromDayKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDay(key: string, days: number) {
  const date = fromDayKey(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

export function isDayKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// "Today", "Yesterday", "Tomorrow", or the day in full ("Wednesday 8 October"), in the language on screen.
export function dayTitle(key: string, today = new Date()) {
  return relativeDay(key, today) ?? longDate(fromDayKey(key), today);
}

// ---------- Open Food Facts ----------

const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/';
const LEGACY_SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
// With product_name_<language> for the app language (design-worldwide 4.10).
const productFields = (lang: string) =>
  `code,product_name,${langField(lang)}product_name_en,generic_name,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,quantity,image_front_small_url`;
const searchFields = (lang: string) =>
  `code,product_name,${langField(lang)}brands,nutriments,serving_size,serving_quantity,quantity,image_front_small_url,countries`;
const langField = (lang: string) => (lang === 'en' ? '' : `product_name_${lang},`);
// Open Food Facts asks apps to say who they are. Browsers don't allow setting this.
const HEADERS: Record<string, string> =
  Platform.OS === 'web' ? {} : { 'User-Agent': 'Voltrix/1.0 (fitness app)' }; // i18n-ignore: an HTTP header for Open Food Facts, never shown

// The language Open Food Facts is asked for: the app language's own code ("af", "pt"), lower case.
function foodLanguage(): string {
  const lang = locale().split('-')[0].toLowerCase();
  return /^[a-z]{2,3}$/.test(lang) ? lang : 'en';
}

// "Food facts from Open Food Facts" in the language on screen, read when it is drawn.
export function foodCredit() {
  return t('shared.food.credit');
}

// The same words as a value, for the screens that show it so today (coach nutrition/check.tsx, client
// nutrition/search.tsx) until they call foodCredit(). It is read when this module loads and again at every change of
// language, so it is always the active language's: a language made active before the import is read here, one made
// active after it tells the listener. It stays filled at load because a start in English tells no listener.
export let FOOD_CREDIT = '';
function readCredit() {
  FOOD_CREDIT = foodCredit();
}
readCredit();
onLanguageChange(readCredit);

// What went wrong looking food up: `code` for code to compare, `message` to show as it is (in the language on screen
// when it happened).
export type FoodProblem = 'offline' | 'slow' | 'busy' | 'trouble' | 'barcode';
const PROBLEMS: Record<Exclude<FoodProblem, 'barcode'>, Key> = {
  offline: 'shared.food.error.offline',
  slow: 'shared.food.error.slow',
  busy: 'shared.food.error.busy',
  trouble: 'shared.food.error.trouble',
};
// A barcode holds 6 to 14 digits (isBarcode).
const BARCODE_DIGITS = { min: 6, max: 14 };

export class FoodError extends Error {
  readonly code: FoodProblem;
  constructor(code: FoodProblem, message: string) {
    super(message);
    this.code = code;
  }
}

function problem(code: FoodProblem): FoodError {
  return new FoodError(code, code === 'barcode' ? t('shared.food.error.barcode', BARCODE_DIGITS) : t(PROBLEMS[code]));
}

async function getJson(url: string, timeoutMs: number): Promise<{ status: number; body: unknown }> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw problem('offline');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (res.status === 429 || res.status === 503) throw problem('busy');
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  } catch (e) {
    if (e instanceof FoodError) throw e;
    throw problem(controller.signal.aborted ? 'slow' : 'offline');
  } finally {
    clearTimeout(timer);
  }
}

export function isBarcode(code: string) {
  return /^\d{6,14}$/.test(code);
}

// Product names can come as text or as text per language: the app language first, then English.
function text(value: unknown, lang = 'en'): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (Array.isArray(value)) {
    const parts = value.map((v) => text(v, lang)).filter(Boolean);
    return parts.length ? parts.join(', ') : null;
  }
  if (value && typeof value === 'object') {
    const byLang = value as Record<string, unknown>;
    return text(byLang[lang], lang) ?? text(byLang.en) ?? text(byLang.main) ?? text(Object.values(byLang)[0]);
  }
  return null;
}

type Nutriments = Record<string, unknown>;

// Energy in kcal; South African labels often only give kJ.
function energy(n: Nutriments, per: '100g' | 'serving') {
  const kcal = toNumber(n[`energy-kcal_${per}`]);
  if (kcal !== null) return kcal;
  const kj = toNumber(n[`energy-kj_${per}`]) ?? toNumber(n[`energy_${per}`]);
  return kj === null ? null : kj / 4.184;
}

function macrosFrom(n: Nutriments, per: '100g' | 'serving'): Macros | null {
  const kcal = energy(n, per);
  if (kcal === null || kcal < 0) return null;
  return {
    kcal,
    protein: toNumber(n[`proteins_${per}`]),
    carbs: toNumber(n[`carbohydrates_${per}`]),
    fat: toNumber(n[`fat_${per}`]),
  };
}

const LIQUID = /\d\s*(ml|cl|l)\b/i;

// "Bokomo, Weet-Bix" -> "Bokomo". Search gives brands as tags ("xx:white-star"), so
// those are turned back into words ("White Star").
function brandName(brands: string | null) {
  const first = brands?.split(',')[0].trim();
  if (!first) return null;
  const tag = first.match(/^(?:[a-z]{2}:)?([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (!tag) return first;
  return tag[1]
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

// A product's name: in the app language, then as the product gives it, then in English (design-worldwide 4.10). In
// English, as before: as the product gives it, then in English.
function nameOf(p: Record<string, unknown>, lang: string): string | null {
  const own = lang === 'en' ? null : text(p[`product_name_${lang}`], lang);
  return own ?? text(p.product_name, lang) ?? text(p.product_name_en) ?? text(p.generic_name, lang);
}

function parseProduct(p: Record<string, unknown>, code: string | null, lang: string): Food | null {
  const name = nameOf(p, lang);
  const barcode = text(p.code) ?? code;
  if (!name && !barcode) return null;
  const n = (p.nutriments ?? {}) as Nutriments;
  const servingSize = toNumber(p.serving_quantity);
  const servingLabel = text(p.serving_size);
  const servingMacros = macrosFrom(n, 'serving');
  return {
    barcode: barcode && isBarcode(barcode) ? barcode : null,
    name: name ?? inEnglish(() => t('shared.food.unnamed')),
    brand: brandName(text(p.brands)),
    image: text(p.image_front_small_url),
    liquid: p.serving_quantity_unit === 'ml' || LIQUID.test(servingLabel ?? '') || LIQUID.test(text(p.quantity) ?? ''),
    per100: macrosFrom(n, '100g'),
    serving:
      servingSize || servingMacros
        ? { size: servingSize && servingSize > 0 ? servingSize : null, label: servingLabel, macros: servingMacros }
        : null,
    source: 'off',
  };
}

// Looks a barcode up. Null when Open Food Facts doesn't know it.
export async function lookupBarcode(code: string): Promise<Food | null> {
  if (!isBarcode(code)) throw problem('barcode');
  const lang = foodLanguage();
  const { status, body } = await getJson(`${PRODUCT_URL}${code}?fields=${productFields(lang)}`, 12000);
  const data = (body ?? {}) as { status?: number; product?: Record<string, unknown> };
  if (status === 404 || data.status === 0) return null;
  if (status >= 400 || !data.product) throw problem('trouble');
  return parseProduct(data.product, code, lang);
}

// Search results leave out serving sizes and pictures, so a product from a search is
// opened from its own page. If that page can't be reached, the search result still
// works when it has calories.
export async function fullProduct(item: Food): Promise<Food> {
  if (item.source !== 'off' || !item.barcode) return item;
  try {
    const full = await lookupBarcode(item.barcode);
    return full && (hasNutrition(full) || !hasNutrition(item)) ? full : item;
  } catch (e) {
    if (hasNutrition(item)) return item;
    throw e;
  }
}

// Lucene characters in what people type would confuse the search.
function searchTerms(query: string) {
  return query
    .replace(/[+\-!(){}[\]^"~*?:\\/&|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

// Lower-case letters with accents, by code point, and the plain letters Open Food Facts writes for them: a fixed table
// rather than String.prototype.normalize, which some Hermes builds lack. The English region names use å, ç, é, í, ô, ã
// and ü ("Åland Islands", "Curaçao", "Réunion", "São Tomé & Príncipe", "Côte d’Ivoire", "Türkiye"); the rest of
// Latin-1 and Latin Extended-A is here so that a newer CLDR needs no change.
const PLAIN_LETTERS: readonly (readonly [string, ...number[]])[] = [
  ['a', 0xe0, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0x101, 0x103, 0x105],
  ['ae', 0xe6],
  ['c', 0xe7, 0x107, 0x109, 0x10b, 0x10d],
  ['d', 0xf0, 0x10f, 0x111],
  ['e', 0xe8, 0xe9, 0xea, 0xeb, 0x113, 0x115, 0x117, 0x119, 0x11b],
  ['g', 0x11d, 0x11f, 0x121, 0x123],
  ['h', 0x125, 0x127],
  ['i', 0xec, 0xed, 0xee, 0xef, 0x129, 0x12b, 0x12d, 0x12f, 0x131],
  ['j', 0x135],
  ['k', 0x137],
  ['l', 0x13a, 0x13c, 0x13e, 0x140, 0x142],
  ['n', 0xf1, 0x144, 0x146, 0x148],
  ['o', 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf8, 0x14d, 0x14f, 0x151],
  ['oe', 0x153],
  ['r', 0x155, 0x157, 0x159],
  ['s', 0x15b, 0x15d, 0x15f, 0x161, 0x219],
  ['ss', 0xdf],
  ['t', 0x163, 0x165, 0x167, 0x21b],
  ['th', 0xfe],
  ['u', 0xf9, 0xfa, 0xfb, 0xfc, 0x169, 0x16b, 0x16d, 0x16f, 0x171, 0x173],
  ['w', 0x175],
  ['y', 0xfd, 0xff, 0x177],
  ['z', 0x17a, 0x17c, 0x17e],
];
const PLAIN = new Map(
  PLAIN_LETTERS.flatMap(([plain, ...points]) => points.map((point) => [String.fromCharCode(point), plain] as const)),
);

// The format region as Open Food Facts tags countries (design-worldwide 4.10): its English name in lower case, accents
// removed and every other character a hyphen ("ZA" gives "south-africa", "GB" "united-kingdom", "CI"
// "cote-d-ivoire").
export function countrySlug(region: string): string {
  const name = inEnglish(() => fmt().regionName(region)).toLowerCase();
  return [...name.replace(/[\u0300-\u036f]/g, '')]
    .map((letter) => PLAIN.get(letter) ?? letter)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Search-a-licious's filter for products sold in that country.
function countryFilter(slug: string) {
  return `countries:"en:${slug}"`;
}

// Whether a product's countries name that country, written with hyphens, underscores or spaces (the slug holds only
// letters, digits and hyphens).
function countryPattern(slug: string): RegExp {
  return new RegExp(slug.split('-').join('[-_ ]?'), 'i');
}

async function searchalicious(q: string, size: number, lang: string) {
  const langs = lang === 'en' ? 'en' : `${lang},en`;
  const url = `${SEARCH_URL}?q=${encodeURIComponent(q)}&page_size=${size}&langs=${langs}&fields=${searchFields(lang)}`;
  const { status, body } = await getJson(url, 15000);
  const hits = (body as { hits?: unknown })?.hits;
  if (status >= 400 || !Array.isArray(hits)) throw problem('trouble');
  return hits as Record<string, unknown>[];
}

async function legacySearch(terms: string, lang: string) {
  const url = `${LEGACY_SEARCH_URL}?search_terms=${encodeURIComponent(terms)}&search_simple=1&action=process&json=1&page_size=24&fields=${productFields(lang)},countries_tags`;
  const { status, body } = await getJson(url, 15000);
  const products = (body as { products?: unknown })?.products;
  if (status >= 400 || !Array.isArray(products)) throw problem('trouble');
  return products as Record<string, unknown>[];
}

// Searches products by name: ones with calories first, the format region's products (South African ones for region
// ZA) before the rest of the world, names in the app language where Open Food Facts has them.
export async function searchFoods(query: string): Promise<Food[]> {
  const terms = searchTerms(query);
  if (!terms) return [];
  const lang = foodLanguage();
  const slug = countrySlug(formatPrefs().region);
  const inRegion = countryPattern(slug);
  const [local, world] = await Promise.allSettled([
    searchalicious(`${terms} ${countryFilter(slug)}`, 20, lang),
    searchalicious(terms, 30, lang),
  ]);
  let rows: { hit: Record<string, unknown>; local: boolean }[] = [];
  if (local.status === 'fulfilled') rows.push(...local.value.map((hit) => ({ hit, local: true })));
  if (world.status === 'fulfilled') {
    rows.push(...world.value.map((hit) => ({ hit, local: inRegion.test(JSON.stringify(hit.countries ?? '')) })));
  }
  if (local.status === 'rejected' && world.status === 'rejected') {
    // A slow connection would only keep people waiting longer for the older search.
    const slow = [local.reason, world.reason].find((e) => e instanceof FoodError && e.code === 'slow');
    if (slow) throw slow;
    // The newer search is down: try the older one before giving up.
    try {
      rows = (await legacySearch(terms, lang)).map((hit) => ({
        hit,
        local: inRegion.test(JSON.stringify(hit.countries_tags ?? '')),
      }));
    } catch {
      throw world.reason;
    }
  }
  const seen = new Set<string>();
  const foods: { food: Food; rank: number }[] = [];
  rows.forEach(({ hit, local: isLocal }, i) => {
    const food = parseProduct(hit, null, lang);
    if (!food || !nameOf(hit, lang)) return;
    const key = food.barcode ?? `${food.name}|${food.brand}`;
    if (seen.has(key)) return;
    seen.add(key);
    foods.push({ food, rank: (hasNutrition(food) ? 0 : 2) + (isLocal ? 0 : 1) + i / 1000 });
  });
  return foods.sort((a, b) => a.rank - b.rank).map((f) => f.food);
}
