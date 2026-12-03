// The account's language (design-worldwide 2.5), for both apps: `set_my_language` as the migration
// 20261203100000_release_c_language.sql defines it (F3), and what a phone keeps in `voltrix.language` (2.4) for
// states that start with a language already chosen. The profiles' `locale`, `locale_chosen_at` and `formats` start
// empty, as for everyone who used Voltrix before Release C; the function fills them.
import { Refusal } from '../fake/server.mjs';
import { ts } from './base/functions.mjs';

export const name = 'shared-language';

// The shape the database checks, and nothing else (DESIGN 2.5, 15.4): a build that adds a language is never refused.
const TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/;

export const rpc = {
  // Keeps the newest choice: nothing changes when p_chosen_at is not after the stored locale_chosen_at; p_chosen_at
  // is clamped to the database's clock; a null p_formats leaves the stored formats. Returns what is stored.
  set_my_language({ p_locale = null, p_formats = null, p_chosen_at = null } = {}, ctx) {
    if (!ctx.uid) ctx.fail(401, { code: '42501', message: 'permission denied for function set_my_language' });
    if (typeof p_locale !== 'string' || p_locale.length > 16 || !TAG.test(p_locale)) {
      try {
        ctx.refuse('errors.server.language.invalid', { hint: true });
      } catch (e) {
        if (e instanceof Refusal) throw e;
        // i18n/en/errors/server.json comes with F3; until then the refusal carries the key alone, with the hint and
        // details the migration's raise sends (DESIGN 7.9, 15.4).
        ctx.fail(400, { code: '22023', message: 'errors.server.language.invalid', details: '{}', hint: 'vt:errors.server.language.invalid' });
      }
    }
    if (p_formats !== null && (typeof p_formats !== 'object' || Array.isArray(p_formats))) {
      ctx.fail(400, { code: '22023', message: 'formats must be an object' });
    }
    const row = ctx.db.rows('profiles').find((p) => p.id === ctx.uid);
    if (!row) ctx.fail(400, { code: 'P0002', message: 'no profile' });
    const now = ctx.now.getTime();
    const asked = p_chosen_at === null ? now : Date.parse(p_chosen_at);
    if (!Number.isFinite(asked)) ctx.fail(400, { code: '22007', message: `invalid input syntax for type timestamp with time zone: "${p_chosen_at}"` });
    const at = Math.min(asked, now);
    const stored = row.locale_chosen_at ? Date.parse(row.locale_chosen_at) : null;
    if (stored === null || at > stored) {
      row.locale = p_locale;
      row.locale_chosen_at = ts(at);
      if (p_formats !== null) row.formats = p_formats;
    }
    return { locale: row.locale ?? null, locale_chosen_at: row.locale_chosen_at ?? null, formats: row.formats ?? null };
  },
};

// What a phone keeps after a language was chosen on it (src/i18n/storage.ts LanguageRecord): a state passes it as
// `storage`, so it starts past the language gate.
export function languageSaved(locale = 'en', { chosenAt = '2026-11-15T18:00:00.000Z', formats = null, systemLocale = 'en-ZA', offered = null } = {}) {
  return {
    'voltrix.language': JSON.stringify({ v: 1, locale, chosenAt, formats, systemLocale, offered }),
  };
}
