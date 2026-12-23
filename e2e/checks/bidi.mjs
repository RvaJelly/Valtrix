// The ar-XB check (DESIGN 11): in ar-XB the literal words of every message are wrapped in RIGHT-TO-LEFT OVERRIDE
// (U+202E) ... POP DIRECTIONAL FORMATTING (U+202C), and every argument is isolated (FSI U+2068 or LRI U+2066 ... PDI
// U+2069). A fixture value (a name, a caption, a message someone typed) found in a text node that holds U+202E must
// sit inside such an isolate; otherwise the override turns it around ("Sipho" reads "ohpiS"). Each value found
// outside one fails, by screen.

export const RLO = '‮';
const PDF = '‬';
const OPENERS = new Set(['⁦', '⁧', '⁨']);
const PDI = '⁩';

// The columns whose values people type: names, captions, notes, messages.
const TYPED = new Set([
  'first_name',
  'last_name',
  'full_name',
  'business_name',
  'name',
  'title',
  'body',
  'caption',
  'goal',
  'note',
  'notes',
  'location',
  'city',
  'bio',
  'wins',
  'struggles',
  'summary',
  'description',
  'instructions',
  'details',
  'signed_name',
  'emergency_name',
  'client_note',
  'trainer_name',
  'author_name',
]);

// Tables of seeded content that the apps show by key, not as typed: voltrix_templates.name is the key of a Voltrix
// template (DESIGN 7.7), and its translated workout names (content.templates.*) contain it as their own words.
const SEEDED = new Set(['voltrix_templates', 'public.voltrix_templates']);

// The apps' names. Messages name the apps in their own words ("add you in Voltrix Coach", "Trainers on Voltrix"),
// which i18n/tools/pseudo.mjs wraps in the override run with the rest of the message; a fixture that stores one as
// typed text (the owner's business is Voltrix) cannot be told from those words, so the check does not look for it.
const NAMES = new Set(['Voltrix', 'Voltrix Coach']);

// The values a sweep looks for, from the fixtures' tables: typed text of two or more characters with a letter.
export function fixtureValues(tables) {
  const values = new Set();
  const add = (value) => {
    const v = value.trim();
    if (v.length >= 2 && /\p{L}/u.test(v) && !NAMES.has(v)) values.add(v);
  };
  for (const [table, rows] of Object.entries(tables ?? {})) {
    if (SEEDED.has(table)) continue;
    for (const row of rows) {
      for (const [col, value] of Object.entries(row)) {
        if (col === 'raw_user_meta_data' && value && typeof value === 'object') {
          if (typeof value.full_name === 'string') add(value.full_name);
          continue;
        }
        if (TYPED.has(col) && typeof value === 'string') add(value);
      }
    }
  }
  // Longest first, so "Sipho Ndlovu" is judged before "Sipho".
  return [...values].sort((a, b) => b.length - a.length);
}

// Whether every character of text[start, end) is inside an isolate.
function isolated(text, start, end) {
  let depth = 0;
  for (let i = 0; i < end; i += 1) {
    const ch = text[i];
    if (i >= start && depth === 0) return false;
    if (OPENERS.has(ch)) depth += 1;
    else if (ch === PDI && depth > 0) depth -= 1;
  }
  return true;
}

// Checks one string (a text node's text). Returns the values found outside an isolate.
export function unisolated(text, values) {
  if (!text.includes(RLO)) return [];
  const bad = [];
  const covered = new Array(text.length).fill(false);
  for (const value of values) {
    let at = text.indexOf(value);
    while (at >= 0) {
      const end = at + value.length;
      if (!covered.slice(at, end).some(Boolean)) {
        for (let i = at; i < end; i += 1) covered[i] = true;
        // A value that is exactly one override run is a message's own words that a fixture also stores (a notice's
        // title as the database writes it, "🎬 Reel" for a shared reel): i18n/tools/pseudo.mjs wraps the literal
        // words of a message in one RLO ... PDF run and keeps every argument outside it, isolated
        // (pseudo.mjs:107-112,137-138). A value inside a longer run, or right after a run's PDF, is still an argument
        // outside an isolate.
        const ownWords = text[at - 1] === RLO && text[end] === PDF;
        if (!ownWords && !isolated(text, at, end)) bad.push(value);
      }
      at = text.indexOf(value, at + 1);
    }
  }
  return [...new Set(bad)];
}

// Every visible text node of the page that holds U+202E, with the values in it that are not isolated.
export async function bidiCheck(page, values) {
  const texts = await page.evaluate((rlo) => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.includes(rlo)) continue;
      const el = n.parentElement;
      if (el && !el.checkVisibility()) continue;
      out.push(n.textContent);
    }
    // Labels nobody sees are text too.
    for (const el of document.querySelectorAll('[aria-label]')) {
      const label = el.getAttribute('aria-label');
      if (label.includes(rlo)) out.push(label);
    }
    return out;
  }, RLO);
  const out = [];
  for (const text of texts) {
    for (const value of unisolated(text, values)) {
      out.push({ check: 'bidi', element: value, detail: text.replace(/[⁦-⁩‪-‮‏]/g, (c) => `<U+${c.charCodeAt(0).toString(16).toUpperCase()}>`).slice(0, 200) });
    }
  }
  return out;
}
