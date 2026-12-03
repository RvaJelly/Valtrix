// The language gate, the Language page and the account's language columns of Voltrix (design-worldwide 2.1 to
// 2.5, PLAN F4). The gate shows on any signed-out start with no language saved on the phone, with the browser's
// language (en-ZA in the harness, so English) selected.
import { people } from '../../fixtures/base.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';
import { missingColumns } from '../../lib/hooks.mjs';

const sipho = people.sipho;

// A database from before Release C: selecting locale, locale_chosen_at or formats answers 42703.
export const noLanguageColumns = missingColumns('profiles', ['locale', 'locale_chosen_at', 'formats']);

export default [
  // The gate (src/app/language.tsx): the first screen with no language saved, before Welcome.
  { name: 'language', route: 'language.tsx', path: '/', as: null },
  // Its search, finding nothing.
  {
    name: 'language-none',
    route: 'language.tsx',
    path: '/',
    as: null,
    act: async (page) => {
      // The gate's only field (a build without the gate, as english --base opens, has nothing to search).
      if (await page.locator('[data-testid="language-continue"]').count()) await page.locator('input').first().fill('zzz');
    },
  },
  // A trainer's invite naming a language (/i/<code>?l=af): its language comes first in Suggested when this build
  // lists it (design-worldwide 2.2).
  { name: 'language-invite', route: 'language.tsx', path: '/i/K7QM2XJ9?l=af', as: null },
  // Welcome once a language is saved on this phone: the gate stays closed.
  { name: 'welcome-language-saved', route: '(auth)/index.tsx', path: '/', as: null, storage: languageSaved('en') },
  // Settings › Language (src/app/(app)/settings/language.tsx).
  { name: 'language-settings', route: '(app)/settings/language.tsx', path: '/settings/language', as: sipho, fixtures: ['shared-language'] },
  // A database without the language columns, after a language was chosen on the gate: the profile read falls back
  // to today's columns, Terms included (no Terms screen), Home opens as before and nothing is sent (2.5, 15.4).
  {
    name: 'home-no-language-columns',
    route: '(app)/(tabs)/index.tsx',
    path: '/',
    as: sipho,
    hooks: noLanguageColumns,
    storage: languageSaved('en'),
  },
];
