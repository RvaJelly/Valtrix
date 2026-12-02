// The number parser of DESIGN 4.4: its examples, then the edges of its rules. Input goes through TextOps.plain first
// (the tests' stub maps the native digits the packs carry and full-width digits and punctuation to ASCII).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultDigits, pack, regions, requireCldr48, textOps, ZA } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { createFormatters, parseLocalNumber } = await import('../core/format/index.ts');

function parserOf(locale, region) {
  const p = pack(locale);
  const r = region ?? p.region;
  const prefs = { locale, region: r, hourCycle: 'h23', firstDay: 1, digits: defaultDigits(p, r), timeZone: 'UTC' };
  return createFormatters(p, regions, locale === 'en' && r === 'ZA' ? ZA : prefs, textOps).parseNumber;
}

test('the examples of DESIGN 4.4', () => {
  const cases = [
    ['en', 'ZA', '62,5', 62.5],
    ['en', 'ZA', '1 250.5', 1250.5],
    ['en', 'US', '1,250', 1250],
    ['de', 'DE', '1.250,5', 1250.5],
    ['de', 'DE', '1.250', 1250],
    ['de', 'DE', '62.5', 62.5],
    ['af', 'ZA', '1 250,5', 1250.5],
    ['af', 'ZA', '1,5', 1.5],
    ['ar', 'EG', '١٢٫٥', 12.5],
    ['fa', 'IR', '۱۲٫۵', 12.5],
    ['ja', 'JP', '１２．５', 12.5],
  ];
  for (const [locale, region, input, expected] of cases) assert.equal(parserOf(locale, region)(input), expected, `${locale}-${region} ${input}`);
});

test('a single "." or "," before exactly three digits is a group mark only when it is the locale\'s', () => {
  const za = parserOf('en', 'ZA'); // group: no-break space, decimal "." (house rules)
  assert.equal(za('1,250'), 1.25); // as today: "," is not the group mark, so a decimal mark
  assert.equal(za('1.250'), 1.25);
  const us = parserOf('en', 'US');
  assert.equal(us('1.250'), 1.25);
  assert.equal(us('1,25'), 1.25);
  const de = parserOf('de', 'DE');
  assert.equal(de('1,250'), 1.25);
  assert.equal(de('1,5'), 1.5);
});

test('several marks: the last of two kinds is the decimal mark; one kind repeated is grouping', () => {
  const us = parserOf('en', 'US');
  assert.equal(us('1,250,000'), 1250000);
  assert.equal(us('1,250,000.75'), 1250000.75);
  assert.equal(us('1.250.000,75'), 1250000.75);
  assert.equal(us('1,25,000'), null); // a group after the first must have three digits
  assert.equal(us('1.2.3'), null);
  assert.equal(us('1,250.5.5'), null);
  const de = parserOf('de', 'DE');
  assert.equal(de('1.250.000'), 1250000);
  assert.equal(de('1.250.000,5'), 1250000.5);
});

test('the locale\'s own group mark separates the groups of its pattern (Indian grouping)', () => {
  for (const [locale, region] of [['hi', 'IN'], ['en', 'IN'], ['ta', 'IN'], ['bn', 'BD']]) {
    const parse = parserOf(locale, region);
    const at = `${locale}-${region}`;
    assert.equal(parse('1,25,000'), 125000, at);
    assert.equal(parse('1,00,000'), 100000, at); // MAX_PRICE, as hi-IN writes it
    assert.equal(parse('12,34,567'), 1234567, at);
    assert.equal(parse('12,34,567.5'), 1234567.5, at);
    assert.equal(parse('1,250,000'), 1250000, at); // groups of three still read
    assert.equal(parse('12,345'), 12345, at);
    assert.equal(parse('123,45,678'), null, at); // the first group is longer than the secondary size
    assert.equal(parse('1,25,00'), null, at); // the last group must have the primary size
    assert.equal(parse('1.25.000'), null, at); // "." is not the group mark here: groups of three only
  }
  // A locale grouped in threes keeps the three-digit rule, and so does a mark that is not the locale's.
  assert.equal(parserOf('en', 'US')('1,25,000'), null);
  assert.equal(parserOf('de', 'DE')('1.25.000'), null);
  assert.equal(parseLocalNumber('1,25,000', '.', ','), null);
  assert.equal(parseLocalNumber('1,25,000', '.', ',', '.', ',', { primary: 3, secondary: 2 }), 125000);
  assert.equal(parseLocalNumber('1.25.000', ',', '.', '.', ',', { primary: 3, secondary: 2 }), 125000);
});

test('spaces, no-break spaces, U+066C and the locale\'s group mark between groups are ignored', () => {
  const za = parserOf('en', 'ZA');
  assert.equal(za('1\u00a0250.5'), 1250.5);
  assert.equal(za('1\u202f250'), 1250);
  assert.equal(za(' 62.5 '), 62.5);
  const ar = parserOf('ar', 'EG');
  assert.equal(ar('١٬٢٥٠٫٥'), 1250.5);
  assert.equal(ar('\u200f١٢٫٥'), 12.5); // a right-to-left mark around the number
  const ch = parserOf('de', 'CH'); // de-CH groups with "'"
  assert.equal(ch("1'250.5"), 1250.5);
  const fr = parserOf('fr', 'FR'); // U+202F between groups, "," as decimal mark
  assert.equal(fr('1\u202f250,5'), 1250.5);
  assert.equal(fr('1 250,5'), 1250.5);
});

test('signs, and what is not a number', () => {
  const za = parserOf('en', 'ZA');
  assert.equal(za('-12.5'), -12.5);
  assert.equal(za('−12.5'), -12.5); // U+2212
  assert.equal(za('+3'), 3);
  assert.equal(za('.5'), 0.5);
  assert.equal(za('7.'), 7);
  for (const bad of ['', ' ', 'abc', '12a', '1-2', '--1', '١٢x', '.', ',']) assert.equal(za(bad), null, JSON.stringify(bad));
});

test('the parser reads what the formatters write, in every region of en, de, ar, fa, hi, bn and others', () => {
  const locales = ['en', 'de', 'ar', 'fa', 'af', 'fr', 'pt-BR', 'es-419', 'hi', 'bn', 'ta', 'mr', 'ne', 'ur', 'my', 'th'];
  let checked = 0;
  for (const locale of locales) {
    const p = pack(locale);
    // Each region's default digits, and every native digit system the pack carries (hanidec is not Nd).
    const natives = Object.keys(p.digitChars ?? {}).filter((d) => d !== 'hanidec');
    for (const region of [p.region, ...Object.keys(p.overlays ?? {})]) {
      for (const digits of new Set([defaultDigits(p, region), 'latn', ...natives])) {
        const prefs = locale === 'en' && region === 'ZA' && digits === 'latn' ? ZA : { locale, region, hourCycle: 'h23', firstDay: 1, digits, timeZone: 'UTC' };
        const f = createFormatters(p, regions, prefs, textOps);
        for (const n of [0, 1.5, 62.5, 1250.5, 1234567.891, -12.25, 1000, 10000, 0.001, 100000, 125000, 1234567, 12345678]) {
          assert.equal(f.parseNumber(f.number(n)), n, `${locale}-${region} ${digits} ${f.number(n)}`);
        }
        checked++;
      }
    }
  }
  assert.ok(checked > 200, `only ${checked} locale, region and digit combinations`);
});

test('parseLocalNumber takes the marks it is given', () => {
  assert.equal(parseLocalNumber('1.250', ',', '.'), 1250);
  assert.equal(parseLocalNumber('1.250', '.', ','), 1.25);
  assert.equal(parseLocalNumber("1'250,5", ',', "'"), 1250.5);
  assert.equal(parseLocalNumber('12٫5', '٫', '٬'), 12.5);
});
