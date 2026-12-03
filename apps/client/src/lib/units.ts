// Units and numbers on screen. Weights are kept in kg and lengths in cm, water in ml and sleep
// in minutes; the app shows them in the person's own units (Settings) and converts only what
// they type. A number the person didn't touch is saved as the kg (or cm) it came from.
//
// Numbers and unit words come from the format locale (design-worldwide 4.4): its digits, decimal mark and grouping,
// and CLDR's short unit patterns. In English with region ZA they read as before, byte for byte: '62.5 kg', '8 250'
// with a no-break space between thousands and before the unit (tests/format-golden.test.ts).

import type { UnitId } from '@/i18n/generated/core/types';
import { fmt, t } from '@/i18n/runtime';
import { numberMarks } from '@/lib/format';

export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';

export const LB_PER_KG = 2.20462;
export const CM_PER_IN = 2.54;
export const ML_PER_FL_OZ = 29.5735;

function round(value: number, decimals: number) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// A number already rounded, as a unit pattern shows it.
function unitOf(value: number, unit: UnitId): string {
  return fmt().unit(Object.is(value, -0) ? 0 : value, unit);
}

// Text in place of the number of a unit pattern ('2:30' → '2:30 min'): the pattern as CLDR gives it for a count.
function aroundUnit(text: string, unit: UnitId): string {
  const f = fmt();
  return f.unit(7, unit).replace(f.number(7), text);
}

// "62,5" or " 62.5 " → 62.5; '' or not a number or below 0 → null. Reads the format locale's marks and digits too
// (design-worldwide 4.4): "1 250.5", German "1.250,5", Arabic "١٢٫٥", full-width "１２．５".
export function parseNumber(text: string): number | null {
  // A sign is not part of a typed amount: "-5" and "+5" are not numbers here, as before.
  if (/^[\s\u200e\u200f\u061c]*[+\-−]/.test(text)) return null;
  const value = fmt().parseNumber(text);
  if (value === null || !Number.isFinite(value) || value < 0 || Object.is(value, -0)) return null;
  return value;
}

// Rounds to at most `decimals` and drops trailing zeros, with no grouping (for text inputs):
// trim(62.50) → '62.5'. In the format locale's decimal mark and digits, so parseNumber reads it back.
export function trim(value: number, decimals = 2): string {
  const rounded = round(value, decimals);
  const ascii = String(Object.is(rounded, -0) ? 0 : rounded);
  // Numbers too big or too small to write out, and NaN, stay as JavaScript writes them.
  if (!/^-?\d+(\.\d+)?$/.test(ascii)) return ascii;
  return fmt().digits(ascii.replace('.', numberMarks().decimal));
}

// Like trim, with thousands grouped by a non-breaking space: formatNumber(8250) → '8 250',
// formatNumber(2.25, 1) → '2.3'.
export function formatNumber(value: number, decimals = 0): string {
  const rounded = round(value, decimals);
  if (!Number.isFinite(rounded)) return String(rounded);
  return fmt().number(Object.is(rounded, -0) ? 0 : rounded, 'decimal', { max: decimals });
}

export function toKg(value: number, unit: WeightUnit): number {
  return round(unit === 'lb' ? value / LB_PER_KG : value, 3);
}

export function fromKg(kg: number, unit: WeightUnit): number {
  return round(unit === 'lb' ? kg * LB_PER_KG : kg, 2);
}

export function toCm(value: number, unit: LengthUnit): number {
  return round(unit === 'in' ? value * CM_PER_IN : value, 2);
}

export function fromCm(cm: number, unit: LengthUnit): number {
  return round(unit === 'in' ? cm / CM_PER_IN : cm, 2);
}

// '62.5 kg', '137.5 lb', '1 250 kg'; null → '–'. withUnit false → '62.5'.
export function formatWeight(kg: number | null, unit: WeightUnit, withUnit = true): string {
  if (kg === null || !Number.isFinite(kg)) return '–';
  const value = fromKg(kg, unit);
  return withUnit ? unitOf(value, unit === 'lb' ? 'pound' : 'kilogram') : formatNumber(value, 2);
}

// An estimated one-rep max, rounded to 0.5 kg or to 1 lb: '80 kg', '77.5 kg', '176 lb'.
export function formatEstimate(kg: number, unit: WeightUnit): string {
  if (unit === 'lb') return unitOf(Math.round(kg * LB_PER_KG), 'pound');
  return unitOf(Math.round(kg * 2) / 2, 'kilogram');
}

// '82.5 cm', '32.5 in'; null → '–'.
export function formatLength(cm: number | null, unit: LengthUnit, withUnit = true): string {
  if (cm === null || !Number.isFinite(cm)) return '–';
  const value = fromCm(cm, unit);
  return withUnit ? unitOf(value, unit === 'in' ? 'inch' : 'centimeter') : formatNumber(value, 2);
}

// For a TextInput: '' for null, else the weight in the person's unit.
export function weightInput(kg: number | null, unit: WeightUnit): string {
  return kg === null ? '' : trim(fromKg(kg, unit));
}

// Water goes with the weight units: ml for kg, whole fl oz for lb.
export function waterValue(ml: number, unit: WeightUnit): number {
  return unit === 'lb' ? Math.round(ml / ML_PER_FL_OZ) : Math.round(ml);
}

export function waterUnit(unit: WeightUnit): 'ml' | 'oz' {
  return unit === 'lb' ? 'oz' : 'ml';
}

// A typed water amount (ml, or fl oz for lb) in whole ml.
export function waterToMl(value: number, unit: WeightUnit): number {
  return Math.round(unit === 'lb' ? value * ML_PER_FL_OZ : value);
}

// Short labels and averages: '750 ml' below 1 000 ml, else '2.1 L'; for lb, '25 oz'.
export function formatWater(ml: number, unit: WeightUnit): string {
  if (unit === 'lb') return unitOf(round(ml / ML_PER_FL_OZ, 0), 'fluid-ounce');
  return ml < 1000 ? unitOf(round(ml, 0), 'milliliter') : unitOf(round(ml / 1000, 1), 'liter');
}

// One quick add of water in ml: a glass of 250 ml, or 8 fl oz.
export function waterStep(unit: WeightUnit): number {
  return unit === 'lb' ? 237 : 250;
}

// '7 h 30 min', '8 h', '45 min'; null → 'Not logged'.
export function formatSleep(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return t('format.app.sleep.notLogged');
  return fmt().duration(Math.max(0, Math.round(minutes)) * 60);
}

export function formatSteps(steps: number): string {
  return formatNumber(steps);
}

// A limit in the person's units, rounded inwards so both ends are allowed:
// rangeLabel(44.09, 881.85, 1, 'lb') → '44.1–881.8 lb', rangeLabel(500, 100000, 0, '') → '500–100 000'.
export function rangeLabel(min: number, max: number, decimals: number, unit: string): string {
  const factor = 10 ** decimals;
  // The small nudge keeps floating point noise (78.69999…) from rounding the wrong way.
  const low = Math.ceil(min * factor - 1e-9) / factor;
  const high = Math.floor(max * factor + 1e-9) / factor;
  return `${formatNumber(low, decimals)}–${formatNumber(high, decimals)}${unit ? `\u00a0${unit}` : ''}`;
}

// Minutes and seconds, '2:05' or '61:05', in the format locale's digits and its time separator (fmt().timer's, which
// writes '0:00' for zero). Not fmt().timer itself: from an hour it writes '1:01:05', and a rest is counted in minutes.
function minutesAndSeconds(minutes: number, seconds: number): string {
  const f = fmt();
  const zero = f.digits('0');
  const mark = f.timer(0).slice(zero.length, -2 * zero.length);
  return `${f.digits(String(minutes))}${mark}${f.digits(String(seconds).padStart(2, '0'))}`;
}

// "45 s", "90 s", "2 min", "2:30 min", "61:05 min": short enough for a small box on any phone.
export function restLabel(seconds: number): string {
  if (seconds < 120) return unitOf(seconds, 'second');
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? aroundUnit(minutesAndSeconds(minutes, rest), 'minute') : unitOf(minutes, 'minute');
}

// Trainers write weights as free text ("40", "20-25", "light band"), with plain
// numbers in kg or lb. Those get the unit they were written in, plus about how much
// that is in the client's unit when the two differ.
export function weightLabel(
  weight: string,
  trainerUnits: WeightUnit,
  myUnits: WeightUnit,
): { value: string; also?: string } {
  const text = weight.trim();
  const numbers = /^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?$/.exec(text);
  if (!numbers) return { value: weight };
  // The trainer's own text, as they wrote it: digits and a dash, with nothing to isolate (t.plain).
  const value = t.plain('format.app.weight.written', { weight: text, unit: trainerUnits });
  if (trainerUnits === myUnits) return { value };
  const convert = (n: string) => {
    const amount = Number(n.replace(',', '.'));
    // Whole pounds, or kilograms to the nearest half.
    return myUnits === 'lb' ? Math.round(amount * LB_PER_KG) : Math.round((amount / LB_PER_KG) * 2) / 2;
  };
  const low = convert(numbers[1]);
  const also = numbers[2]
    ? t('format.app.weight.aboutRange', { low, high: convert(numbers[2]), unit: myUnits })
    : t('format.app.weight.about', { amount: low, unit: myUnits });
  return { value, also };
}
