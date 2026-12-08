/// <reference types="node" />
// lib/content.ts in another language (design-worldwide 7.7, PLAN V2): the built-in exercises by key and a trainer's
// own by the name they typed; a template's texts in the language, in the shape use_voltrix_template_v2 reads; and the
// health questions in the server's English, marked as English, until the language's health texts are native, which a
// pseudo-locale's never are. The test language is the English bundle with every message in brackets. The same file
// in both apps.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { BundleData } from '@/i18n/generated/core/index';
import { en } from '@/i18n/generated/en';
import { activate, inEnglish, languageOf, locale } from '@/i18n/runtime';
import { exerciseName, healthLocale, healthQuestion, templateExerciseName, templateTexts } from '@/lib/content';

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const PSEUDO = 'en-XA';

// Every English message in brackets.
const bracketed: BundleData = {
  v: 1,
  locale: PSEUDO,
  dir: 'ltr',
  hash: en.hash,
  messages: en.messages.map((m) => (typeof m === 'string' ? `[${m}]` : ['[', ...m, ']'])),
  format: en.format,
};

function inPseudo<T>(run: () => T): T {
  activate(PSEUDO, bracketed, { formats: null, device: NO_DEVICE });
  try {
    return run();
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
}

const SLUGS = [
  'foundations',
  'strength-base',
  'upper-lower',
  'lean-and-fit',
  'glutes-and-legs',
  'home-strength',
  'first-session',
  'full-body-express',
  'push',
  'pull',
  'legs',
  'core-and-conditioning',
];
const HEART = 'Has a doctor ever told you that you have a heart condition or high blood pressure?';

test('exercises: the library by key, everything else by its stored name', () => {
  inPseudo(() => {
    assert.equal(locale(), PSEUDO);
    assert.equal(exerciseName({ name: 'Barbell Bench Press', key: 'barbellBenchPress' }), '[Barbell Bench Press]');
    assert.equal(exerciseName({ name: "Farmer's Carry", key: 'farmersCarry' }), "[Farmer's Carry]");
    // A trainer's own exercise has no key, whatever it is called.
    assert.equal(exerciseName({ name: 'Barbell squat', key: null }), 'Barbell squat');
    assert.equal(exerciseName({ name: 'Back Squat' }), 'Back Squat');
    // A key from a later library, or one that is no key at all, shows the stored name.
    assert.equal(exerciseName({ name: 'Zercher Squat', key: 'zercherSquat' }), 'Zercher Squat');
    assert.equal(exerciseName({ name: 'Plank', key: '' }), 'Plank');
    assert.equal(exerciseName({ name: 'Plank', key: 'toString' }), 'Plank');
    // inEnglish() shows the database's English.
    assert.equal(inEnglish(() => exerciseName({ name: 'stored', key: 'jumpRope' })), 'Jump Rope');
  });
});

test('a template’s exercises: the library’s by their English name, as the database matches them', () => {
  inPseudo(() => {
    assert.equal(templateExerciseName('Goblet Squat'), '[Goblet Squat]');
    // The database compares lower(name), so the template's case does not matter.
    assert.equal(templateExerciseName("farmer's carry"), "[Farmer's Carry]");
    assert.equal(templateExerciseName('PUSH-UP'), '[Push-Up]');
    // A name the library does not have (a later template's, or none) shows as the template has it.
    assert.equal(templateExerciseName('Zercher Squat'), 'Zercher Squat');
    assert.equal(templateExerciseName('Goblet Squat '), 'Goblet Squat ');
    assert.equal(templateExerciseName(''), '');
    assert.equal(templateExerciseName('toString'), 'toString');
    assert.equal(inEnglish(() => templateExerciseName('lat pulldown')), 'Lat Pulldown');
  });
  // In English, the library's own names.
  assert.equal(templateExerciseName('Rowing Machine'), 'Rowing Machine');
});

test('a program template’s texts in the language, field by field, in the template’s order', () => {
  const texts = inPseudo(() => templateTexts('strength-base'));
  assert.deepEqual(texts, {
    slug: 'strength-base',
    name: '[Strength Base]',
    summary: '[Squat, bench, deadlift and press three days a week. Weeks 5 to 8 go heavier with fewer reps.]',
    workouts: [
      { name: '[Strength Base A]' },
      {
        name: '[Strength Base B]',
        exercises: [
          {},
          {},
          { notes: '[Use a band or the assisted machine if needed.]' },
          { reps: '[8 each leg]' },
          { reps: '[45 s]' },
        ],
      },
      { name: '[Strength Base C]', exercises: [{}, {}, {}, {}, { reps: '[30 m]' }] },
      { name: '[Strength Base A, heavy]', notes: '[Heavier than weeks 1 to 4. Keep every rep clean.]' },
      {
        name: '[Strength Base B, heavy]',
        notes: '[Heavier than weeks 1 to 4. Keep every rep clean.]',
        exercises: [{}, {}, {}, { reps: '[6 each leg]' }, { reps: '[30 s each side]' }],
      },
      {
        name: '[Strength Base C, heavy]',
        notes: '[Heavier than weeks 1 to 4. Keep every rep clean.]',
        exercises: [{}, {}, { reps: '[8 each side]' }, {}, { reps: '[30 m]' }],
      },
    ],
  });
});

test('a workout template’s one workout is named as the template; the texts carry no marks and fit', () => {
  const texts = inPseudo(() => templateTexts('first-session'));
  assert.deepEqual(texts, {
    slug: 'first-session',
    name: '[First Session]',
    summary: '[A gentle first workout to see how a new client moves before you plan their program.]',
    workouts: [
      {
        name: '[First Session]',
        notes: '[Watch the form on every exercise and note what to work on.]',
        exercises: [{}, { reps: '[Max, good form]' }, {}, {}, { reps: '[8 each side]' }, { reps: '[20 s]' }],
      },
    ],
  });
  for (const slug of SLUGS) {
    const json = JSON.stringify(inPseudo(() => templateTexts(slug)));
    // The texts leave the app: no isolation marks; and use_voltrix_template_v2 takes up to 64 KB.
    assert.doesNotMatch(json, /[\u2066-\u2069\u200e\u200f]/, slug);
    assert.ok(new TextEncoder().encode(json).length < 65536, slug);
  }
  // A template this build does not know is copied in English.
  assert.equal(inPseudo(() => templateTexts('a-template-from-later')), null);
  assert.equal(templateTexts('toString'), null);
});

test('health questions: the server’s English, marked, until the language is native', () => {
  assert.equal(languageOf('en')?.healthNative, true);
  assert.notEqual(languageOf(PSEUDO)?.healthNative, true);
  inPseudo(() => {
    // The pseudo-locale's catalogue has the question, but its health texts are not native.
    assert.deepEqual(healthQuestion('heart', HEART), { text: HEART, english: true });
    assert.deepEqual(healthQuestion('chest_pain', 'As the server sent it.'), {
      text: 'As the server sent it.',
      english: true,
    });
    assert.deepEqual(healthQuestion('a_later_question', 'A later question?'), {
      text: 'A later question?',
      english: true,
    });
    // In English, the catalogue's words, which are the question the server sent.
    const dizzy = 'In the last 12 months, have you fainted, or lost your balance because you felt dizzy?';
    assert.deepEqual(inEnglish(() => healthQuestion('dizzy', dizzy)), { text: dizzy, english: false });
  });
  // English is native: the catalogue's words, and a key this build does not know in the server's English.
  const pregnant = 'Are you pregnant, or have you given birth in the last 6 months?';
  assert.deepEqual(healthQuestion('pregnant', pregnant), { text: pregnant, english: false });
  // A question the server words differently from the catalogue (a later version) shows as the server sent it.
  assert.deepEqual(healthQuestion('heart', 'Has a doctor said your heart is fine?'), {
    text: 'Has a doctor said your heart is fine?',
    english: false,
  });
  assert.deepEqual(healthQuestion('a_later_question', 'A later question?'), {
    text: 'A later question?',
    english: false,
  });
  assert.deepEqual(healthQuestion('toString', 'Words?'), { text: 'Words?', english: false });
});

test('the language a signed health form keeps: the app’s once native, else English', () => {
  assert.equal(healthLocale(), 'en');
  // The pseudo-locale's questions show in English, so the form keeps 'en'.
  assert.equal(inPseudo(() => healthLocale()), 'en');
});
