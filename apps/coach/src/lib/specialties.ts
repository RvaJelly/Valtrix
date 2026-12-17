import { t, type Key } from '@/i18n/runtime';

// Specialties a trainer can pick for their profile in the Voltrix app, saved in profiles.specialties as the English
// words below, which never change: clients' apps and older builds read them (design-worldwide 7.7). Each is shown by
// its key in the reader's language (i18n/en/content/specialties.json, whose `stored` is the saved value); a value this
// build doesn't know (one saved by a newer build, or typed elsewhere) shows as it was saved.
const SPECIALTY_KEYS = {
  'Weight loss': 'content.specialties.weightLoss',
  Strength: 'content.specialties.strength',
  'Muscle gain': 'content.specialties.muscleGain',
  Bodybuilding: 'content.specialties.bodybuilding',
  HIIT: 'content.specialties.hiit',
  'Cardio and endurance': 'content.specialties.cardioAndEndurance',
  Running: 'content.specialties.running',
  Mobility: 'content.specialties.mobility',
  'Injury rehab': 'content.specialties.injuryRehab',
  'Sports performance': 'content.specialties.sportsPerformance',
  Nutrition: 'content.specialties.nutrition',
  'Pre and postnatal': 'content.specialties.preAndPostnatal',
  Seniors: 'content.specialties.seniors',
  Boxing: 'content.specialties.boxing',
  CrossFit: 'content.specialties.crossFit',
  Yoga: 'content.specialties.yoga',
  Pilates: 'content.specialties.pilates',
  'Online coaching': 'content.specialties.onlineCoaching',
} as const satisfies Record<string, Key>;

export type Specialty = keyof typeof SPECIALTY_KEYS;

// The values a trainer can pick, in the order they show.
export const SPECIALTIES = Object.keys(SPECIALTY_KEYS) as Specialty[];

export const MAX_SPECIALTIES = 6;

// A saved specialty in the reader's language, or as it was saved when this build doesn't know it.
export function specialtyName(stored: string): string {
  return Object.hasOwn(SPECIALTY_KEYS, stored) ? t(SPECIALTY_KEYS[stored as Specialty]) : stored;
}

// The key of a saved specialty, for a test id ('weightLoss'), or null when this build doesn't know it.
export function specialtyCode(stored: string): string | null {
  return Object.hasOwn(SPECIALTY_KEYS, stored) ? SPECIALTY_KEYS[stored as Specialty].split('.').pop()! : null;
}
