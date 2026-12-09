/// <reference types="node" />
// The catalogue's content against the database's English (design-worldwide 7.7, PLAN V2). The seed migrations hold
// the English of the 50 built-in exercises, the 12 Voltrix templates and the 8 health questions; each catalogue text,
// as lib/content.ts shows it in English, must equal it exactly: the exercise names (and the keys the content migration
// gives them), every text templateTexts() writes for use_voltrix_template_v2, field by field and in the template's
// order, and the health questions by the database's key. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { BundleData } from '@/i18n/generated/core/index';
import { en } from '@/i18n/generated/en';
import { activate, inEnglish } from '@/i18n/runtime';
import {
  exerciseName,
  healthQuestion,
  templateExerciseName,
  templateTexts,
  type TemplateWorkoutTexts,
} from '@/lib/content';
import { HEALTH_KEYS } from '@/lib/health';

const ROOT = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');
const unquote = (sql: string) => sql.replace(/''/g, "'");
const catalogueKeys = (prefix: string) =>
  (en.keys as readonly string[]).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));

// ---------- What the migrations seed ----------

// The built-in library (20261007170000_exercises_and_workouts.sql): the rows with no trainer.
function seededExercises(): string[] {
  const sql = read('supabase/migrations/20261007170000_exercises_and_workouts.sql');
  const start = sql.indexOf('-- Built-in exercise library.');
  assert.notEqual(start, -1, 'the library insert');
  const insert = sql.slice(start, sql.indexOf(';', start));
  return [...insert.matchAll(/\(null, '((?:[^']|'')*)', '\w+', '\w+'\)/g)].map((m) => unquote(m[1]));
}

// The keys the content migration gives the library (20261203120000_release_c_content.sql).
function libraryKeys(): Record<string, string> {
  const sql = read('supabase/migrations/20261203120000_release_c_content.sql');
  const m = /library jsonb := '(\{[\s\S]*?\})';/.exec(sql);
  assert.ok(m, 'the library in the content migration');
  return JSON.parse(unquote(m[1])) as Record<string, string>;
}

type SeedExercise = { name: string; reps: string; notes?: string };
type SeedWorkout = { key: string; name: string; notes?: string; exercises: SeedExercise[] };
type SeedTemplate = { slug: string; kind: string; name: string; summary: string; workouts: SeedWorkout[] };

// The Voltrix templates (20261010120000_round2.sql, section 7).
function seededTemplates(): SeedTemplate[] {
  const sql = read('supabase/migrations/20261010120000_round2.sql');
  const row = /\('([a-z-]+)', '(program|workout)', '((?:[^']|'')*)',\s*'((?:[^']|'')*)',[^$]*?\$j\$([\s\S]*?)\$j\$/g;
  return [...sql.matchAll(row)].map((m) => ({
    slug: m[1],
    kind: m[2],
    name: unquote(m[3]),
    summary: unquote(m[4]),
    workouts: (JSON.parse(m[5]) as { workouts: SeedWorkout[] }).workouts,
  }));
}

// The health questions, version 1 (20261011120000_round3.sql health_questions).
function seededQuestions(): { key: string; position: number; question: string }[] {
  const sql = read('supabase/migrations/20261011120000_round3.sql');
  const start = sql.indexOf('create function public.health_questions(');
  assert.notEqual(start, -1, 'health_questions');
  const body = sql.slice(start, sql.indexOf('$$;', start));
  const row = /\((?:1::smallint|1), '(\w+)', (\d+)(?:::smallint)?, '((?:[^']|'')*)'\)/g;
  return [...body.matchAll(row)].map((m) => ({ key: m[1], position: Number(m[2]), question: unquote(m[3]) }));
}

// Reps the template keeps in English: only numbers, or a range of numbers.
const onlyNumbers = (reps: string) => /^\d+(–\d+)?$/.test(reps);

// ---------- Exercises ----------

test('the 50 built-in exercises: one key each, named as the database names them', () => {
  const seeded = seededExercises();
  const library = libraryKeys();
  assert.equal(seeded.length, 50);
  const keys = catalogueKeys('content.exercises.');
  assert.deepEqual(Object.keys(library).sort(), keys.sort(), 'the migration and the catalogue');
  assert.deepEqual(Object.values(library), seeded, 'every library row, in the seed order');
  for (const [key, name] of Object.entries(library)) {
    assert.equal(inEnglish(() => exerciseName({ name: 'stored', key })), name, key);
  }
});

// ---------- Templates ----------

test('the 12 templates: every text templateTexts() writes is the database’s English, in its place', () => {
  const seeded = seededTemplates();
  assert.equal(seeded.length, 12);
  let fields = 0;
  for (const tpl of seeded) {
    const texts = inEnglish(() => templateTexts(tpl.slug));
    assert.ok(texts, tpl.slug);
    assert.equal(texts.slug, tpl.slug);
    assert.equal(texts.name, tpl.name, `${tpl.slug} name`);
    assert.equal(texts.summary, tpl.summary, `${tpl.slug} summary`);
    fields += 2;
    assert.equal(texts.workouts.length, tpl.workouts.length, `${tpl.slug} workouts`);
    tpl.workouts.forEach((w, i) => {
      const where = `${tpl.slug} workout ${w.key}`;
      const got: TemplateWorkoutTexts = texts.workouts[i];
      assert.equal(got.name, w.name, `${where} name`);
      assert.equal(got.notes, w.notes, `${where} notes`);
      fields += w.notes ? 2 : 1;
      if (tpl.kind === 'workout') assert.equal(w.name, tpl.name, `${where}: named as its template`);
      if (!got.exercises) {
        for (const e of w.exercises) assert.ok(onlyNumbers(e.reps) && !e.notes, `${where}: ${e.name} has words`);
        return;
      }
      assert.equal(got.exercises.length, w.exercises.length, `${where} exercises`);
      w.exercises.forEach((e, j) => {
        const shown = got.exercises![j];
        assert.deepEqual(Object.keys(shown).filter((k) => k !== 'reps' && k !== 'notes'), [], `${where} ${e.name}`);
        assert.equal(shown.reps, onlyNumbers(e.reps) ? undefined : e.reps, `${where} ${e.name} reps`);
        assert.equal(shown.notes, e.notes, `${where} ${e.name} notes`);
        fields += (shown.reps ? 1 : 0) + (shown.notes ? 1 : 0);
      });
    });
  }
  // 12 names and 12 summaries, 29 workout names, 11 workout notes, and 48 reps and notes of exercises.
  assert.equal(fields, 112);
});

test('every exercise a template names is one of the library’s, shown by its key', () => {
  const library = libraryKeys();
  const keyOf = new Map(Object.entries(library).map(([key, name]) => [name.toLowerCase(), key]));
  let names = 0;
  for (const tpl of seededTemplates()) {
    for (const w of tpl.workouts) {
      for (const e of w.exercises) {
        // use_voltrix_template() finds the row by lower(name), among the rows with no trainer.
        const key = keyOf.get(e.name.toLowerCase());
        assert.ok(key, `${tpl.slug} ${w.key}: ${e.name} is in the library`);
        assert.equal(inEnglish(() => templateExerciseName(e.name)), library[key], `${tpl.slug} ${w.key}: ${e.name}`);
        assert.equal(templateExerciseName(e.name), exerciseName({ name: 'stored', key }), e.name);
        names++;
      }
    }
  }
  assert.equal(names, 149);
});

test('the templates’ catalogue: each slug its own, and every text used', () => {
  type Entry = { text: string; stored?: string };
  const catalogue = JSON.parse(read('i18n/en/content/templates.json')) as Record<string, Entry>;
  const names = Object.entries(catalogue).filter(([key]) => key.endsWith('.name'));
  assert.deepEqual(
    names.map(([, entry]) => entry.stored),
    seededTemplates().map((tpl) => tpl.slug),
  );
  for (const [key, entry] of names) {
    assert.equal(inEnglish(() => templateTexts(entry.stored ?? '')?.name), entry.text, key);
  }
  const source = readFileSync(new URL('../src/lib/content.ts', import.meta.url), 'utf8');
  for (const key of catalogueKeys('content.templates.')) {
    assert.ok(source.includes(`'content.templates.${key}'`), `content.templates.${key} is used`);
  }
  assert.equal(templateTexts('a-template-from-later'), null);
});

// ---------- Health questions ----------

test('the 8 health questions: by the database’s key, in its English', () => {
  const seeded = seededQuestions();
  assert.equal(seeded.length, 8);
  assert.deepEqual(
    seeded.map((q) => q.key),
    Object.keys(HEALTH_KEYS),
  );
  const catalogue = JSON.parse(read('i18n/en/content/health.json')) as Record<string, { stored?: string }>;
  assert.deepEqual(
    Object.fromEntries(Object.entries(catalogue).map(([key, entry]) => [entry.stored ?? key, `content.health.${key}`])),
    HEALTH_KEYS,
  );
  for (const q of seeded) {
    assert.deepEqual(healthQuestion(q.key, q.question), { text: q.question, english: false }, q.key);
    assert.deepEqual(inEnglish(() => healthQuestion(q.key, q.question)), {
      text: q.question,
      english: false,
    });
  }
  // The catalogue's words show only when their English is the question the server sent (healthQuestion), so the
  // English of each catalogue entry, as lib/content.ts words it, is the question seeded under the entry's key (stored
  // ?? key). With every English message in brackets active (English is native), healthQuestion() gives the entry's
  // words in brackets when their English is the question it is given, and that question as it is when not.
  const entries = new Map(Object.keys(catalogue).map((key) => [catalogue[key].stored ?? key, key]));
  const bracketed: BundleData = {
    v: 1,
    locale: 'en',
    dir: 'ltr',
    hash: en.hash,
    messages: en.messages.map((m) => (typeof m === 'string' ? `[${m}]` : ['[', ...m, ']'])),
    format: en.format,
  };
  const device = { region: null, hourCycle: null, firstDay: null };
  activate('en', bracketed, { formats: null, device });
  try {
    for (const q of seeded) {
      assert.equal(
        healthQuestion(q.key, q.question).text,
        `[${q.question}]`,
        `the English of content.health.${entries.get(q.key)} is the seeded ${q.key} question`,
      );
    }
  } finally {
    activate('en', en, { formats: null, device });
  }
});
