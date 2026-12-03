// The app language on this phone and on the account (design-worldwide §2.4, §2.5, §2.7, §2.8, §4.1): the
// `voltrix.language` record, and the rules that decide, at each start and after each sign-in, which language and
// formats the app uses, what it sends to the account and what Home offers.
//
// Pure: no `@/`, React Native or Expo imports, so Node tests it (tests/language-storage.test.ts). The provider
// (provider.tsx) reads and writes AsyncStorage and the account and calls these functions. The same file in both apps.
import { matchLocale } from './generated/core/locale';
import type { FormatPrefs, Weekday } from './generated/core/types';

// AsyncStorage keys. `voltrix.language` is separate from `valtrix.settings`: old builds never read or write it, and an
// old build's clean() would drop unknown keys from the settings (§2.4).
export const LANGUAGE_KEY = 'voltrix.language';
// The open screens, kept across the reload that changes the direction on a phone (§2.6 step 4).
export const NAV_KEY = 'voltrix.navAfterReload';
// The direction the last reload was for, so a start that still finds the other one shows the restart screen
// instead of reloading again (§2.6 step 2).
export const RELOAD_KEY = 'voltrix.directionReload';

// The time of a language the app picked by itself for a person who used Voltrix before this update: any real
// choice, on this phone or another, is newer (§2.8).
export const EPOCH = '1970-01-01T00:00:00.000Z';

export type HourCycle = 'h12' | 'h23';

// The formats the person chose on this phone; each field null is automatic (§4.1). `kept` marks today's look kept
// for a person who used Voltrix before this update (§2.8); any change in Units and formats removes it.
export type Formats = {
  region: string | null;
  hourCycle: HourCycle | null;
  firstDay: Weekday | null;
  digits: string | null;
  kept?: true;
};

// Today's look: region ZA, 24-hour, weeks from Monday (§2.8).
export const KEPT: Readonly<Formats> = Object.freeze({ region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: null, kept: true });

export type LanguageRecord = {
  v: 1;
  // The app language.
  locale: string;
  // When the person last chose a language (the picker, Settings, the offer card, or the account's newer choice
  // adopted here). EPOCH: picked by the app for a person who used Voltrix before. null: the language the gate shows
  // before the person presses Continue, so a reload for the direction keeps it, but no choice yet (§2.1).
  chosenAt: string | null;
  // null while no formats were ever chosen on this phone (everything automatic).
  formats: Formats | null;
  // The phone's first language at the last start.
  systemLocale: string | null;
  // The language last offered on Home, so each language is offered once (§2.8).
  offered: string | null;
};

// A language this build lists on this platform (generated/languages.ts).
export type Listed = { code: string; dir: 'ltr' | 'rtl'; pseudo: boolean };

// The account's language columns. A field is undefined when the database has no such column yet (42703 fell back
// to today's columns) or the profile is the phone's copy; then nothing is adopted or sent.
export type AccountLanguage = {
  locale?: string | null;
  locale_chosen_at?: string | null;
  formats?: unknown;
};

// What set_my_language gets (§2.5).
export type SendLanguage = { p_locale: string; p_formats: Formats | null; p_chosen_at: string };

const REGION = /^([A-Z]{2}|\d{3})$/;
const DIGITS = /^[a-z]{4,8}$/;
// The tag shape the database accepts (§2.5).
const TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/;

const isWeekday = (x: unknown): x is Weekday => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= 7;

// Keeps only valid fields of a formats object (from the phone or the account); null when it is not an object.
export function cleanFormats(x: unknown): Formats | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const out: Formats = {
    region: typeof o.region === 'string' && REGION.test(o.region) ? o.region : null,
    hourCycle: o.hourCycle === 'h12' || o.hourCycle === 'h23' ? o.hourCycle : null,
    firstDay: isWeekday(o.firstDay) ? o.firstDay : null,
    digits: typeof o.digits === 'string' && DIGITS.test(o.digits) ? o.digits : null,
  };
  if (o.kept === true) out.kept = true;
  return out;
}

const isTime = (x: unknown): x is string => typeof x === 'string' && Number.isFinite(Date.parse(x));

// A saved language code: a tag's shape, as the pre-paint script in public/index.html reads it.
const SAVED = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

// The record as saved, or null when there is none or it cannot be read. The saved language stays as it is, even when
// this build does not list it (a hidden or removed language, or a pseudo-locale saved by a test build): the start
// shows English for it (shownLanguage), and the choice comes back once the language is listed again.
export function readRecord(raw: string | null | undefined): LanguageRecord | null {
  if (!raw) return null;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof o !== 'object' || o === null) return null;
  const r = o as Record<string, unknown>;
  if (r.v !== 1 || typeof r.locale !== 'string') return null;
  return {
    v: 1,
    locale: r.locale.length <= 35 && SAVED.test(r.locale) ? r.locale : 'en',
    chosenAt: isTime(r.chosenAt) ? new Date(r.chosenAt).toISOString() : null,
    formats: cleanFormats(r.formats),
    systemLocale: typeof r.systemLocale === 'string' ? r.systemLocale : null,
    offered: typeof r.offered === 'string' ? r.offered : null,
  };
}

export function writeRecord(r: LanguageRecord): string {
  return JSON.stringify(r);
}

// The language a record shows in this build: its own when this build lists it, else English (§1.11). The record
// keeps its own, so nothing is lost while a language is hidden.
export function shownLanguage(r: LanguageRecord, listed: readonly Listed[]): string {
  return listed.some((l) => l.code === r.locale) ? r.locale : 'en';
}

// A choice is saved: the gate stays closed (§2.1).
export function isChosen(r: LanguageRecord | null): boolean {
  return !!r && r.chosenAt !== null;
}

const pseudoCode = (code: string, listed: readonly Listed[]) => listed.find((l) => l.code === code)?.pseudo === true;

// Languages a person may choose from the account or the phone: listed here and not a pseudo-locale.
function publicCodes(listed: readonly Listed[]): string[] {
  return listed.filter((l) => !l.pseudo).map((l) => l.code);
}

// The picker's Suggested (§2.2): the invite's language first (client app), then up to three languages matched from
// the device's languages, in order (exact tag first, then language plus script, then language alone). A pseudo-locale
// is matched only by its exact tag (a test phone or browser set to en-XA), and never from another tag.
export function suggestions(device: readonly string[], listed: readonly Listed[], invite?: string | null): string[] {
  const out: string[] = [];
  const codes = publicCodes(listed);
  const invited = inviteLanguage(invite, listed);
  if (invited) out.push(invited);
  const fromDevice: string[] = [];
  for (const tag of device) {
    if (fromDevice.length >= 3) break;
    const m = pseudoCode(tag, listed) ? tag : matchLocale(tag, codes);
    if (m !== null && fromDevice.indexOf(m) < 0) fromDevice.push(m);
  }
  for (const code of fromDevice) if (out.indexOf(code) < 0) out.push(code);
  return out;
}

// The language of a trainer's invite (`PendingInvite.lang`, client app) matched to one this build lists, never a
// pseudo-locale; null when the invite names none or this build does not list it (§2.2).
export function inviteLanguage(invite: string | null | undefined, listed: readonly Listed[]): string | null {
  return invite ? matchLocale(invite, publicCodes(listed)) : null;
}

export type StartInput = {
  saved: LanguageRecord | null;
  // Someone is signed in on this phone at start.
  signedIn: boolean;
  // The device's languages, first first (getLocales(), or navigator.languages on the web).
  device: readonly string[];
  listed: readonly Listed[];
};

// The record at a start (§2.4, §2.8):
// - a saved record stays as it is; only systemLocale follows the phone. A changed phone language is never adopted,
//   only offered on Home (offerFor);
// - a signed-in person with nothing saved used Voltrix before this update: English (the account's language is adopted
//   when the profile arrives, reconcile), chosen at the epoch so any real choice wins, and today's look kept;
// - signed out with nothing saved: the gate, showing its first suggestion until the person presses Continue.
// `save` says whether the record must be written.
export function startRecord(input: StartInput): { record: LanguageRecord; save: boolean } {
  const first = input.device[0] ?? null;
  if (input.saved) {
    const save = first !== null && first !== input.saved.systemLocale;
    return { record: save ? { ...input.saved, systemLocale: first } : input.saved, save };
  }
  if (input.signedIn) {
    return {
      record: { v: 1, locale: 'en', chosenAt: EPOCH, formats: { ...KEPT }, systemLocale: first, offered: null },
      save: true,
    };
  }
  const locale = suggestions(input.device, input.listed)[0] ?? 'en';
  return { record: { v: 1, locale, chosenAt: null, formats: null, systemLocale: first, offered: null }, save: false };
}

// The language matched from the phone's first language, if this build lists it.
export function phoneLanguage(device: readonly string[], listed: readonly Listed[]): string | null {
  return device.length ? matchLocale(device[0], publicCodes(listed)) : null;
}

// How a language becomes the app language:
// - 'gate': a row on the gate; shown at once, saved as no choice yet, so the gate stays until Continue;
// - 'choose': Continue on the gate, a row on the Language page, Switch on the offer card. Chosen now, and the
//   phone's own language counts as offered, since the person has just seen the list (or the card) with it.
export function chooseLanguage(
  r: LanguageRecord,
  locale: string,
  how: 'gate' | 'choose',
  now: Date,
  phone: string | null,
): LanguageRecord {
  if (how === 'gate') return { ...r, locale };
  return { ...r, locale, chosenAt: now.toISOString(), offered: phone ?? r.offered };
}

// "Keep English" on the offer card: that language was offered.
export function keepLanguage(r: LanguageRecord, offered: string): LanguageRecord {
  return { ...r, offered };
}

// A change in Units and formats. It is a choice too, so it travels with the language and wins over older ones; the
// kept mark goes.
export function chooseFormats(r: LanguageRecord, formats: Partial<Formats> | null, now: Date): LanguageRecord {
  const next = formats === null ? null : cleanFormats({ ...(r.formats ?? {}), ...formats, kept: false });
  return { ...r, formats: next, chosenAt: now.toISOString() };
}

const timeOf = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

// After sign-in, and each time the server's profile arrives (§2.5):
// - the newer choice wins. The account's is adopted (its language, and its formats when it has any); the phone's is
//   sent with set_my_language. A choice made at the epoch is never sent: the server already gives such a person
//   today's look, and their first real choice carries it;
// - a phone with no formats takes the account's when it has any; when the account never had a language choice
//   either (it predates this update), both get today's look, kept;
// - an unknown, hidden or pseudo language from the account is ignored; pseudo-locales, and languages this build does
//   not list, are never sent;
// - with no language columns (an older database, or the phone's copy of the profile) nothing changes.
export function reconcile(
  r: LanguageRecord,
  account: AccountLanguage | null | undefined,
  listed: readonly Listed[],
): { record: LanguageRecord; send: SendLanguage | null; adopted: boolean } {
  if (!account || account.locale === undefined || account.locale_chosen_at === undefined) {
    return { record: r, send: null, adopted: false };
  }
  const phoneAt = timeOf(r.chosenAt);
  const accountAt = timeOf(account.locale_chosen_at);
  const accountFormats = cleanFormats(account.formats);
  const accountLocale =
    typeof account.locale === 'string' && publicCodes(listed).indexOf(account.locale) >= 0 ? account.locale : null;

  if (accountAt !== null && accountLocale !== null && (phoneAt === null || accountAt > phoneAt)) {
    const record: LanguageRecord = {
      ...r,
      locale: accountLocale,
      chosenAt: new Date(accountAt).toISOString(),
      formats: accountFormats ?? r.formats,
    };
    return { record, send: null, adopted: true };
  }

  let record = r;
  if (record.formats === null && accountFormats) record = { ...record, formats: accountFormats };
  else if (record.formats === null && accountAt === null) record = { ...record, formats: { ...KEPT } };

  const epoch = timeOf(EPOCH) as number;
  // Only a language this build lists, never a pseudo-locale: a hidden one stays on the phone until it is listed again.
  const sendable =
    phoneAt !== null &&
    phoneAt > epoch &&
    (accountAt === null || phoneAt > accountAt) &&
    publicCodes(listed).indexOf(record.locale) >= 0 &&
    TAG.test(record.locale) &&
    record.locale.length <= 16;
  const send: SendLanguage | null = sendable
    ? { p_locale: record.locale, p_formats: record.formats, p_chosen_at: record.chosenAt as string }
    : null;
  return { record, send, adopted: false };
}

// What Home offers (§2.7, §2.8): the phone's first language, when this build lists it, it is not the app language
// and it was not offered last. The web offers once at most. Nothing before a choice (the gate), and nothing while a
// pseudo-locale shows.
export function offerFor(
  r: LanguageRecord | null,
  device: readonly string[],
  listed: readonly Listed[],
  shown: string,
  web: boolean,
): string | null {
  if (!r || r.chosenAt === null || pseudoCode(shown, listed)) return null;
  const m = phoneLanguage(device, listed);
  if (!m || m === shown || m === r.offered) return null;
  if (web && r.offered !== null) return null;
  return m;
}

// What the device says about formats (§4.1).
export type DeviceFormats = { region: string | null; hourCycle: HourCycle | null; firstDay: Weekday | null };

// expo-localization's getLocales() and getCalendars(), read into DeviceFormats. firstWeekday counts 1 as Sunday.
export function deviceFormatsOf(
  locales: readonly { regionCode?: string | null }[],
  calendars: readonly { uses24hourClock?: boolean | null; firstWeekday?: number | null }[],
): DeviceFormats {
  const withRegion = locales.find((l) => typeof l.regionCode === 'string' && REGION.test(l.regionCode));
  const cal = calendars[0];
  const clock = cal?.uses24hourClock;
  const first = cal?.firstWeekday;
  return {
    region: withRegion?.regionCode ?? null,
    hourCycle: clock === true ? 'h23' : clock === false ? 'h12' : null,
    firstDay: isWeekday(first) ? ((first === 1 ? 7 : first - 1) as Weekday) : null,
  };
}

type RegionData = { firstDay?: number; hourCycle?: string };

function regionData(regions: unknown, region: string): RegionData | null {
  const table = (regions as { regions?: Record<string, unknown> } | null)?.regions;
  const entry = table?.[region];
  return typeof entry === 'object' && entry !== null ? (entry as RegionData) : null;
}

// The default numbering system of a format pack for a region: the region's overlay chain, else the pack's own.
function packDigits(pack: Record<string, unknown> | null | undefined, region: string): string {
  if (!pack) return 'latn';
  const overlays = (typeof pack.overlays === 'object' && pack.overlays !== null ? pack.overlays : {}) as Record<
    string,
    unknown
  >;
  const seen = new Set<string>();
  for (let at: unknown = region; typeof at === 'string' && !seen.has(at); ) {
    seen.add(at);
    const o = overlays[at];
    if (typeof o !== 'object' || o === null) break;
    const d = (o as Record<string, unknown>).digits;
    if (typeof d === 'string' && DIGITS.test(d)) return d;
    at = (o as Record<string, unknown>)['^'];
  }
  return typeof pack.digits === 'string' && DIGITS.test(pack.digits) ? pack.digits : 'latn';
}

// The format locale on this device (§4.1):
// - region: the chosen one, else the device's, else the language's likely region (the pack's `region`);
// - hour cycle: the chosen one, else the device's, else the region's (24-hour for ZA);
// - first day: the chosen one, else Monday for ZA (the device only repeats CLDR's Sunday), else the device's, else
//   the region's;
// - digits: the chosen ones, else the format locale's default.
export function resolvePrefs(
  locale: string,
  formats: Formats | null,
  device: DeviceFormats,
  pack: Record<string, unknown> | null | undefined,
  regions: unknown,
): FormatPrefs {
  const likely = typeof pack?.region === 'string' && REGION.test(pack.region) ? pack.region : 'ZA';
  const region = formats?.region ?? device.region ?? likely;
  const data = regionData(regions, region);
  const za = region === 'ZA';
  const regionCycle: HourCycle = za ? 'h23' : data?.hourCycle === 'h12' ? 'h12' : 'h23';
  const hourCycle = formats?.hourCycle ?? device.hourCycle ?? regionCycle;
  const day = data?.firstDay;
  const regionDay: Weekday = isWeekday(day) ? day : 1;
  const firstDay = formats?.firstDay ?? (za ? 1 : (device.firstDay ?? regionDay));
  const digits = formats?.digits ?? packDigits(pack, region);
  return { locale, region, hourCycle, firstDay, digits };
}
