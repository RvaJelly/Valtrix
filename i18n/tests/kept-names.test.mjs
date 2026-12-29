// Kept names and path signs in the warnings of `check.mjs --locale` (DESIGN 13.3, PLAN M5f): a glossary term inside a
// longer kept name is not the term, and a › the English holds too is no quotation mark.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { punctuationProblems } from '../tools/lib/checks.mjs';
import { missingTerms } from '../tools/lib/glossary.mjs';
import { computeTextTables } from '../tools/lib/text-tables.mjs';

const TABLES = computeTextTables();

const terms = (list, word) => new Map(list.map(([id, w, ...forms]) => [id, { id, [word]: w, forms }]));
const ENGLISH = {
  terms: terms(
    [
      ['connected', 'connected', 'connect', 'connects'],
      ['calendar', 'calendar', 'calendars'],
      ['squat', 'squat'],
      ['story', 'story', 'stories'],
      ['member', 'Voltrix member'],
      ['doctorsOk', 'doctor’s OK'],
      ['oneRepMax', 'one-rep max'],
      ['app', 'app'],
    ],
    'word',
  ),
  names: ['Voltrix', 'Google Calendar', 'WhatsApp'],
};
const GLOSSARY = {
  terms: terms(
    [
      ['connected', 'gekoppel', 'koppel'],
      ['calendar', 'calendario'],
      ['squat', 'squat'],
      ['story', 'i-story'],
      ['member', 'Voltrix-lid'],
      ['doctorsOk', 'dokter se OK'],
      ['oneRepMax', '1RM'],
      ['app', 'app'],
    ],
    'term',
  ),
  same: ['Health Connect', 'Goblet Squat', 'squats', 'story', 'OK', '1RM'],
};
const missing = (en, tr, glossary = GLOSSARY) => missingTerms(en, tr, ENGLISH, glossary, 'af', TABLES).map((m) => m.id);

test('a term inside a kept name of the English does not count', () => {
  assert.deepEqual(missing('Open Health Connect', 'Maak Health Connect oop'), []);
  assert.deepEqual(missing('Open HEALTH\u00a0connect', 'Maak Health Connect oop'), [], 'case and a no-break space');
  assert.deepEqual(missing('Add to Google Calendar', 'Voeg by Google Calendar'), [], 'the names of en.json too');
  assert.deepEqual(missing('Goblet Squat', 'Goblet Squat'), []);
  // The same word outside the name still counts, and so does a phrase that only starts like the name.
  assert.deepEqual(missing('Connect Health Connect', 'Maak Health Connect oop'), ['connected']);
  assert.deepEqual(missing('Connect Health Connect', 'Koppel Health Connect'), []);
  assert.deepEqual(missing('Health connects us', 'Gesondheid bind ons'), ['connected']);
  assert.deepEqual(missing('Open Health Connect', 'Maak oop', { ...GLOSSARY, same: [] }), ['connected'], 'not kept, so it counts');
});

test('a kept name in the translation is not mistaken for the term', () => {
  // "calendar" is the stem of "calendario", and "app" stands in "WhatsApp".
  assert.deepEqual(missing('Your calendar, not Google Calendar', 'Google Calendar'), ['calendar']);
  assert.deepEqual(missing('Your calendar, not Google Calendar', 'Tu calendario, no Google\u00a0Calendar'), []);
  assert.deepEqual(missing('Open the app', 'Maak WhatsApp oop'), ['app']);
  assert.deepEqual(missing('Do a squat', 'Doen Goblet Squat'), ['squat']);
});

test('a kept word that is the term, or part of a longer term, hides nothing', () => {
  assert.deepEqual(missing('Your story', 'Jou verhaal'), ['story']);
  assert.deepEqual(missing('Your stories', 'I-story yakho'), []);
  assert.deepEqual(missing('Do a squat', 'Doen squats'), []);
  assert.deepEqual(missing('One-rep max', 'I-1RM'), []);
  assert.deepEqual(missing('A Voltrix member', 'Iemand'), ['member']);
  assert.deepEqual(missing('A Voltrix member', '’n Voltrix-lid'), []);
  assert.deepEqual(missing('The doctor’s OK', 'Die brief'), ['doctorsOk']);
  assert.deepEqual(missing('The doctor’s OK', 'Die dokter se OK'), []);
});

test('glossaries with no kept names are read as before', () => {
  const bare = (en, tr) => missingTerms(en, tr, { terms: ENGLISH.terms }, { terms: GLOSSARY.terms }, 'af', TABLES).map((m) => m.id);
  assert.deepEqual(bare('Connect now', 'Begin nou'), ['connected']);
  assert.deepEqual(bare('Connect now', 'Koppel nou'), []);
});

test('a path sign of the English is no quotation mark; one it lacks is', () => {
  const problems = (en, tr, quotes = '“”') => punctuationProblems(en, tr, en, tr, { quotes: [...quotes] });
  assert.deepEqual(problems('Settings › Notifications', 'Instellings › Kennisgewings'), []);
  assert.deepEqual(problems('Notifications ‹ Settings', 'Kennisgewings ‹ Instellings'), []);
  assert.match(problems('Open Settings', 'Maak ‹Instellings› oop').join('\n'), /^quotation marks ‹ ›: this language quotes with “ … ”$/);
  assert.match(problems('Settings › Units', '‹Instellings› › Eenhede').join('\n'), /^quotation marks ‹: /, 'only the sign the English has');
  // The path sign does not stand for the quotation marks of the English, and other marks count as before.
  assert.match(problems('“Go” in Settings › Units', 'Gaan in Instellings › Eenhede').join('\n'), /has no quotation marks$/);
  assert.match(problems('Settings › Units', '«Instellings» › Eenhede').join('\n'), /^quotation marks « »: /);
  assert.deepEqual(problems('“Go” in Settings › Units', '‹Gaan› in Instellings › Eenhede', '‹›'), []);
});
