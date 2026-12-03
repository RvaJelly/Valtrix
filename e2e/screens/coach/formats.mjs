// Settings › Units and formats, the time zone sheet and the on-device format checks of Voltrix Coach (PLAN F5;
// design-worldwide 2.3, 2.8, 4.1, 4.7, 12.2). Each state that makes a choice checks that the example line at the top
// followed it, and the kept states check the "Kept as before this update" line (e2e/fixtures/shared-formats.mjs).
import { people } from '../../fixtures/base.mjs';
import { automaticSaved, checksPass, click, fill, follows, keptLine } from '../../fixtures/shared-formats.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';

const thandi = people.thandi;
// A choice on the page is sent to the account with set_my_language (design-worldwide 2.5), which the language fixture
// answers.
const units = { route: '(app)/settings/units.tsx', path: '/settings/units', as: thandi, fixtures: ['shared-language'] };
const booking = { route: '(app)/settings/booking.tsx', path: '/settings/booking', as: thandi };

export default [
  // Every format Automatic, chosen on this phone: the browser's region (en-ZA in the harness), no kept line.
  { name: 'formats', ...units, storage: automaticSaved, act: (page) => keptLine(page, false) },
  // Someone who used Voltrix before this update: nothing saved on this phone and no choice on the account, so today's
  // look is kept as their own choice (2.8) and the page says so.
  { name: 'formats-kept', ...units, act: (page) => keptLine(page, true) },
  // Any choice ends the kept look: the line goes.
  {
    name: 'formats-kept-changed',
    ...units,
    act: async (page) => {
      await keptLine(page, true);
      await follows(page, 'the 12-hour clock', () => click(page, 'formats-time-h12'));
      await keptLine(page, false);
    },
  },
  // The region list, open, then searched by name, then searching for nothing.
  { name: 'formats-region', ...units, storage: automaticSaved, act: (page) => click(page, 'formats-region') },
  {
    name: 'formats-region-search',
    ...units,
    storage: automaticSaved,
    act: async (page) => {
      await click(page, 'formats-region');
      await fill(page, 'formats-region-search', 'ger');
    },
  },
  {
    name: 'formats-region-none',
    ...units,
    storage: automaticSaved,
    act: async (page) => {
      await click(page, 'formats-region');
      await fill(page, 'formats-region-search', 'zzz');
    },
  },
  // Germany chosen: English with German dates and numbers.
  {
    name: 'formats-region-chosen',
    ...units,
    storage: automaticSaved,
    act: (page) =>
      follows(page, 'the region', async () => {
        await click(page, 'formats-region');
        await fill(page, 'formats-region-search', 'ger');
        await click(page, 'formats-region-DE');
      }),
  },
  // The clock, the first day of the week (Saturday, then Monday, so each choice moves the date) and the weight unit.
  { name: 'formats-h12', ...units, storage: automaticSaved, act: (page) => follows(page, 'the 12-hour clock', () => click(page, 'formats-time-h12')) },
  {
    name: 'formats-first-day',
    ...units,
    storage: automaticSaved,
    act: async (page) => {
      await follows(page, 'Saturday', () => click(page, 'formats-firstDay-6'));
      await follows(page, 'Monday', () => click(page, 'formats-firstDay-1'));
    },
  },
  { name: 'formats-pounds', ...units, storage: automaticSaved, act: (page) => follows(page, 'pounds', () => click(page, 'units-weights-lb')) },
  // The trainer's time zone sheet on Booking settings, and its search by city.
  { name: 'formats-zone-sheet', ...booking, act: (page) => click(page, 'booking-zone') },
  {
    name: 'formats-zone-search',
    ...booking,
    act: async (page) => {
      await click(page, 'booking-zone');
      await fill(page, 'zone-search', 'kolk');
    },
  },
  // The on-device checks of a test build (src/app/i18n-check.tsx), signed out.
  { name: 'formats-i18n-check', route: 'i18n-check.tsx', path: '/i18n-check', as: null, storage: languageSaved('en'), act: checksPass },
];
