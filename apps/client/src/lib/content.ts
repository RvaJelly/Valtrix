// Content shown by key (design-worldwide 7.7), the same file in Voltrix and Voltrix Coach: the 50 exercises of the
// built-in library, the 12 Voltrix templates and the 8 health questions. The database keeps their English, which
// never changes; the apps show each in the reader's language from the catalogue (i18n/en/content/), whose English
// is the database's English exactly (tests/content-seed.test.ts reads the migrations). Each function falls back to
// what the database sent when it meets content this build does not know.
//
// What gets copied stays what it is: once a trainer has copied a template, the program is their own text, and the
// texts templateTexts() gives are written once, in the trainer's language, by use_voltrix_template_v2.
import { inEnglish, languageOf, locale, t, type Args, type Key } from '@/i18n/runtime';
import { HEALTH_KEYS, type HealthKey } from '@/lib/health';

// The part of a key after a prefix, for each key that has it.
type After<K, P extends string> = K extends `${P}${infer S}` ? S : never;

// ---------- Exercises ----------

type ExerciseKey = After<Key, 'content.exercises.'>;

// The keys of the 50 exercises of the built-in library (exercises.key, set by
// supabase/migrations/20261203120000_release_c_content.sql), in the library's order.
const EXERCISE_KEYS: readonly ExerciseKey[] = [
  'barbellBenchPress', 'inclineDumbbellPress', 'dumbbellFly', 'pushUp', 'cableCrossover', 'chestPressMachine',
  'pullUp', 'latPulldown', 'barbellRow', 'oneArmDumbbellRow', 'seatedCableRow', 'deadlift', 'overheadPress',
  'seatedDumbbellShoulderPress', 'lateralRaise', 'facePull', 'rearDeltFly', 'barbellCurl',
  'dumbbellHammerCurl', 'tricepPushdown', 'overheadTricepExtension', 'benchDip', 'backSquat', 'frontSquat',
  'gobletSquat', 'legPress', 'walkingLunge', 'bulgarianSplitSquat', 'legExtension', 'lyingLegCurl',
  'standingCalfRaise', 'romanianDeadlift', 'hipThrust', 'gluteBridge', 'cableKickback', 'plank', 'sidePlank',
  'hangingLegRaise', 'cableCrunch', 'russianTwist', 'deadBug', 'kettlebellSwing', 'burpee', 'thruster',
  'farmersCarry', 'treadmillRun', 'rowingMachine', 'stationaryBike', 'jumpRope', 'mountainClimber',
];
const EXERCISES: ReadonlySet<string> = new Set<string>(EXERCISE_KEYS);

// An exercise row as the apps read it: the stored name, and the key when the row is one of the built-in library.
export type ExerciseRow = { name: string; key?: string | null };

// The name to show for an exercise: the library's own name in the reader's language for the 50 built-in exercises,
// and the stored name, as typed, for a trainer's own exercise (a trainer's "Barbell squat" has no key) or a key this
// build does not know. Lists of exercises sort by this name.
export function exerciseName(row: ExerciseRow): string {
  const key = row.key;
  if (typeof key === 'string' && EXERCISES.has(key)) return t(`content.exercises.${key as ExerciseKey}`);
  return row.name;
}

// The library's English names, as the database compares them (lower(name)), to their keys. English never changes
// while the app runs, so it is made once, on first use.
let byEnglishName: ReadonlyMap<string, ExerciseKey> | null = null;

// The name to show for an exercise of a Voltrix template as voltrix_templates.body names it: by the library's
// English name, with no key (use_voltrix_template() finds the library's row by that name, compared as lower(name)).
// The library's name in the reader's language, or the name as the template has it when this build does not know it.
// Only for a template's body: a trainer's own exercise may carry a library name and shows as typed (exerciseName).
export function templateExerciseName(name: string): string {
  if (!byEnglishName) {
    const names = new Map<string, ExerciseKey>();
    inEnglish(() => {
      for (const key of EXERCISE_KEYS) names.set(t(`content.exercises.${key}`).toLowerCase(), key);
    });
    byEnglishName = names;
  }
  const key = byEnglishName.get(name.toLowerCase());
  return key ? t(`content.exercises.${key}`) : name;
}

// ---------- Templates ----------

// The texts of a template to copy in the trainer's language: the p_texts of use_voltrix_template_v2. Each list is in
// the template's order (voltrix_templates.body). A field that is left out keeps its English: exercise names (the
// library's, shown by key), and reps that are only numbers ("10", "6–8").
export type TemplateExerciseTexts = { reps?: string; notes?: string };
export type TemplateWorkoutTexts = { name: string; notes?: string; exercises?: TemplateExerciseTexts[] };
export type TemplateTexts = { slug: string; name: string; summary: string; workouts: TemplateWorkoutTexts[] };

type Words = () => string;
type NoArgs = Exclude<Key, keyof Args>;
// [reps, notes] of one exercise, in the template's order; undefined keeps the English.
type ExerciseWords = [reps?: Words, notes?: Words];
type WorkoutWords = { name: Words; notes?: Words; exercises: ExerciseWords[] };
type TemplateWords = { name: NoArgs; summary: Words; workouts: WorkoutWords[] };

// The texts leave the app for the database, so they carry no isolation marks (t.plain).
const say = (key: NoArgs): Words => () => t.plain(key);
const seconds = (n: number): Words => () => t.plain('content.templates.reps.seconds', { seconds: n });
const minutes = (n: number): Words => () => t.plain('content.templates.reps.minutes', { minutes: n });
const meters = (n: number): Words => () => t.plain('content.templates.reps.meters', { meters: n });
const eachSide = (n: number): Words => () => t.plain('content.templates.reps.eachSide', { count: n });
const eachLeg = (n: number): Words => () => t.plain('content.templates.reps.eachLeg', { count: n });
const secondsEachSide = (n: number): Words => () => t.plain('content.templates.reps.secondsEachSide', { seconds: n });
const maxGoodForm = say('content.templates.reps.maxGoodForm');

// An exercise whose reps are only numbers and which has no notes.
const NUMBERS: ExerciseWords = [];
const numbers = (count: number): ExerciseWords[] => Array.from({ length: count }, () => NUMBERS);

// The 12 templates by slug (voltrix_templates.slug, the catalogue's `stored`), workout by workout and exercise by
// exercise as supabase/migrations/20261010120000_round2.sql seeds them.
const TEMPLATES: Readonly<Record<string, TemplateWords>> = {
  foundations: {
    name: 'content.templates.foundations.name',
    summary: say('content.templates.foundations.summary'),
    workouts: [
      {
        name: say('content.templates.foundations.workout.a'),
        notes: say('content.templates.foundations.note.workouts'),
        exercises: [
          [undefined, say('content.templates.foundations.note.gobletSquat')],
          NUMBERS,
          [undefined, say('content.templates.foundations.note.latPulldown')],
          NUMBERS,
          [seconds(30)],
        ],
      },
      {
        name: say('content.templates.foundations.workout.b'),
        notes: say('content.templates.foundations.note.workouts'),
        exercises: [...numbers(4), [eachSide(8)]],
      },
      {
        name: say('content.templates.foundations.workout.c'),
        notes: say('content.templates.foundations.note.workouts'),
        exercises: [
          [undefined, say('content.templates.foundations.note.romanianDeadlift')],
          NUMBERS,
          [eachSide(10)],
          [eachLeg(10)],
          [secondsEachSide(20)],
        ],
      },
    ],
  },
  'strength-base': {
    name: 'content.templates.strengthBase.name',
    summary: () => t.plain('content.templates.strengthBase.summary', { from: 5, to: 8 }),
    workouts: [
      { name: say('content.templates.strengthBase.workout.a'), exercises: numbers(5) },
      {
        name: say('content.templates.strengthBase.workout.b'),
        exercises: [
          NUMBERS,
          NUMBERS,
          [undefined, say('content.templates.strengthBase.note.pullUp')],
          [eachLeg(8)],
          [seconds(45)],
        ],
      },
      { name: say('content.templates.strengthBase.workout.c'), exercises: [...numbers(4), [meters(30)]] },
      {
        name: say('content.templates.strengthBase.workout.aHeavy'),
        notes: () => t.plain('content.templates.strengthBase.note.heavy', { from: 1, to: 4 }),
        exercises: numbers(5),
      },
      {
        name: say('content.templates.strengthBase.workout.bHeavy'),
        notes: () => t.plain('content.templates.strengthBase.note.heavy', { from: 1, to: 4 }),
        exercises: [...numbers(3), [eachLeg(6)], [secondsEachSide(30)]],
      },
      {
        name: say('content.templates.strengthBase.workout.cHeavy'),
        notes: () => t.plain('content.templates.strengthBase.note.heavy', { from: 1, to: 4 }),
        exercises: [NUMBERS, NUMBERS, [eachSide(8)], NUMBERS, [meters(30)]],
      },
    ],
  },
  'upper-lower': {
    name: 'content.templates.upperLower.name',
    summary: say('content.templates.upperLower.summary'),
    workouts: [
      { name: say('content.templates.upperLower.workout.upperA'), exercises: numbers(6) },
      { name: say('content.templates.upperLower.workout.lowerA'), exercises: numbers(5) },
      { name: say('content.templates.upperLower.workout.upperB'), exercises: numbers(6) },
      { name: say('content.templates.upperLower.workout.lowerB'), exercises: [NUMBERS, [eachLeg(8)], ...numbers(3)] },
    ],
  },
  'lean-and-fit': {
    name: 'content.templates.leanAndFit.name',
    summary: say('content.templates.leanAndFit.summary'),
    workouts: [
      {
        name: say('content.templates.leanAndFit.workout.circuitA'),
        notes: () => t.plain('content.templates.leanAndFit.note.circuits', { seconds: 90 }),
        exercises: [
          NUMBERS,
          [undefined, say('content.templates.leanAndFit.note.pushUp')],
          NUMBERS,
          NUMBERS,
          [seconds(30)],
        ],
      },
      {
        name: say('content.templates.leanAndFit.workout.circuitB'),
        notes: () => t.plain('content.templates.leanAndFit.note.circuits', { seconds: 90 }),
        exercises: [[eachLeg(10)], ...numbers(4)],
      },
      {
        name: say('content.templates.leanAndFit.workout.circuitC'),
        notes: () => t.plain('content.templates.leanAndFit.note.circuits', { seconds: 90 }),
        exercises: [NUMBERS, NUMBERS, [eachSide(12)], NUMBERS, [meters(250)]],
      },
      {
        name: say('content.templates.leanAndFit.workout.easyCardio'),
        notes: say('content.templates.leanAndFit.note.cardio'),
        exercises: [[minutes(30)]],
      },
    ],
  },
  'glutes-and-legs': {
    name: 'content.templates.glutesAndLegs.name',
    summary: say('content.templates.glutesAndLegs.summary'),
    workouts: [
      {
        name: () => t.plain('content.templates.glutesAndLegs.workout.legs', { n: 1 }),
        exercises: [
          [undefined, say('content.templates.glutesAndLegs.note.hipThrust')],
          NUMBERS,
          [eachLeg(10)],
          [eachLeg(12)],
          NUMBERS,
        ],
      },
      { name: say('content.templates.glutesAndLegs.workout.upper'), exercises: [...numbers(5), [eachSide(8)]] },
      {
        name: () => t.plain('content.templates.glutesAndLegs.workout.legs', { n: 2 }),
        exercises: [NUMBERS, [eachLeg(8)], NUMBERS, NUMBERS, [secondsEachSide(30)]],
      },
    ],
  },
  'home-strength': {
    name: 'content.templates.homeStrength.name',
    summary: say('content.templates.homeStrength.summary'),
    workouts: [
      {
        name: say('content.templates.homeStrength.workout.a'),
        exercises: [
          NUMBERS,
          NUMBERS,
          [eachSide(10), say('content.templates.homeStrength.note.oneArmDumbbellRow')],
          NUMBERS,
          [seconds(30)],
        ],
      },
      {
        name: say('content.templates.homeStrength.workout.b'),
        exercises: [
          [eachLeg(10)],
          [undefined, say('content.templates.homeStrength.note.seatedDumbbellShoulderPress')],
          [undefined, say('content.templates.homeStrength.note.romanianDeadlift')],
          NUMBERS,
          [eachSide(8)],
        ],
      },
      {
        name: say('content.templates.homeStrength.workout.c'),
        exercises: [
          [eachLeg(8), say('content.templates.homeStrength.note.bulgarianSplitSquat')],
          [undefined, say('content.templates.homeStrength.note.benchDip')],
          NUMBERS,
          NUMBERS,
          [secondsEachSide(20)],
        ],
      },
    ],
  },
  // A workout template's one workout is named as the template.
  'first-session': {
    name: 'content.templates.firstSession.name',
    summary: say('content.templates.firstSession.summary'),
    workouts: [
      {
        name: say('content.templates.firstSession.name'),
        notes: say('content.templates.firstSession.note.workout'),
        exercises: [NUMBERS, [maxGoodForm], NUMBERS, NUMBERS, [eachSide(8)], [seconds(20)]],
      },
    ],
  },
  'full-body-express': {
    name: 'content.templates.fullBodyExpress.name',
    summary: say('content.templates.fullBodyExpress.summary'),
    workouts: [{ name: say('content.templates.fullBodyExpress.name'), exercises: [...numbers(4), [seconds(30)]] }],
  },
  push: {
    name: 'content.templates.push.name',
    summary: say('content.templates.push.summary'),
    workouts: [{ name: say('content.templates.push.name'), exercises: numbers(6) }],
  },
  pull: {
    name: 'content.templates.pull.name',
    summary: say('content.templates.pull.summary'),
    workouts: [{ name: say('content.templates.pull.name'), exercises: numbers(6) }],
  },
  legs: {
    name: 'content.templates.legs.name',
    summary: say('content.templates.legs.summary'),
    workouts: [{ name: say('content.templates.legs.name'), exercises: numbers(6) }],
  },
  'core-and-conditioning': {
    name: 'content.templates.coreAndConditioning.name',
    summary: say('content.templates.coreAndConditioning.summary'),
    workouts: [
      {
        name: say('content.templates.coreAndConditioning.name'),
        exercises: [
          [minutes(5), say('content.templates.coreAndConditioning.note.rowingMachine')],
          ...numbers(3),
          [minutes(1)],
          [meters(30)],
        ],
      },
    ],
  },
};

// A template's texts in the app's language, for p_texts and for the template's screens; null for a template this
// build does not know, which is then copied and shown in the English the database sent.
export function templateTexts(slug: string): TemplateTexts | null {
  if (!Object.prototype.hasOwnProperty.call(TEMPLATES, slug)) return null;
  const template = TEMPLATES[slug];
  return {
    slug,
    name: t.plain(template.name),
    summary: template.summary(),
    workouts: template.workouts.map((w) => {
      const workout: TemplateWorkoutTexts = { name: w.name() };
      if (w.notes) workout.notes = w.notes();
      // Exercises go in only when one of them has words, each in its place.
      if (w.exercises.some(([reps, notes]) => reps || notes)) {
        workout.exercises = w.exercises.map(([reps, notes]) => {
          const exercise: TemplateExerciseTexts = {};
          if (reps) exercise.reps = reps();
          if (notes) exercise.notes = notes();
          return exercise;
        });
      }
      return workout;
    }),
  };
}

// ---------- Health questions ----------

// The words of each health question, version 1 (supabase/migrations/20261011120000_round3.sql health_questions).
const HEALTH: Readonly<Record<HealthKey, Words>> = {
  'content.health.heart': () => t('content.health.heart'),
  'content.health.chestPain': () => t('content.health.chestPain'),
  'content.health.dizzy': () => t('content.health.dizzy', { months: 12 }),
  'content.health.condition': () => t('content.health.condition'),
  'content.health.medicine': () => t('content.health.medicine'),
  'content.health.joints': () => t('content.health.joints'),
  'content.health.supervised': () => t('content.health.supervised'),
  'content.health.pregnant': () => t('content.health.pregnant', { months: 6 }),
};

// A health question as the form shows it. english: the words are English in a language that is not, so the screen
// shows them with langProps('en') under the line that says why.
export type HealthText = { text: string; english: boolean };

// Whether the app's language shows the health questions in its own words: once a native speaker has checked them
// (healthNative, design-worldwide 13.6). English does; a pseudo-locale or a language this build does not list does
// not.
function healthNative(): boolean {
  return languageOf(locale())?.healthNative === true;
}

// The question the database keys `key` (health_questions), in the app's language once the language's health texts
// are native and the catalogue's English is the very question the server sent (`fallback`, the question as the
// database sent it); else the server's English: until the language is native, for a key this build does not know, and
// for a question the server words differently from this build (a later version), which shows as sent, in English too.
// The client signs what this shows.
export function healthQuestion(key: string, fallback: string): HealthText {
  const native = healthNative();
  const catalogue = Object.prototype.hasOwnProperty.call(HEALTH_KEYS, key) ? HEALTH_KEYS[key] : undefined;
  if (native && catalogue && inEnglish(() => HEALTH[catalogue]()) === fallback) {
    return { text: HEALTH[catalogue](), english: false };
  }
  return { text: fallback, english: locale() !== 'en' };
}

// The language the health questions show in, which the signed form keeps (save_health_form_v2's p_locale,
// health_forms.locale, design-worldwide 8.3): the app's language once its health texts are native, and 'en' while
// they show in English (a pseudo-locale's never are native).
export function healthLocale(): string {
  return healthNative() ? locale() : 'en';
}
