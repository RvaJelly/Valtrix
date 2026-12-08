// The app language (design-worldwide §1.11, §1.12, §2.1, §2.4 to §2.8, §5.1, §5.2): reads `voltrix.language` and
// the chosen bundle before the splash hides, decides the start's language and direction, switches at runtime, keeps
// the account and this phone in step after sign-in, and says what Home offers. The rules themselves are in
// storage.ts; the platform's direction work is in direction.tsx; the messages and formatters are in runtime.ts.
//
// LanguageProvider sits under the Terms and over the settings (app/_layout.tsx): the settings' remount key carries
// the language, so a change redraws every screen and puts the open ones back, as a theme change does. Like the
// providers above the remount, it keeps codes, never translated text. The state lives in this module (one app, one
// language), and the provider draws it with useSyncExternalStore. The same file in both apps.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { getCalendars, getLocales } from 'expo-localization';
import { useNavigationContainerRef } from 'expo-router';
import { createContext, use, useEffect, useSyncExternalStore, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { useToast } from '@/components/toast';
import { loadScriptFonts } from '@/constants/fonts';
import { applyScript } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

import { DirectionRoot, needsReload, setDocumentLanguage, startCheck, switchDirection, urlSwitches } from './direction';
import { offlinePage } from './offline';
import {
  activate,
  applyFormats,
  configure,
  formatPrefs,
  languageOf,
  listed,
  listedCodes,
  loadLanguage,
  t,
  type Dir,
  type FormatPrefs,
  type Language,
} from './runtime';
import {
  LANGUAGE_KEY,
  NAV_KEY,
  chooseFormats,
  chooseLanguage,
  deviceFormatsOf,
  isChosen,
  keepLanguage,
  offerFor,
  phoneLanguage,
  readRecord,
  reconcile,
  shownLanguage,
  startRecord,
  suggestions,
  writeRecord,
  type AccountLanguage,
  type DeviceFormats,
  type Formats,
  type LanguageRecord,
  type SendLanguage,
} from './storage';

const web = Platform.OS === 'web';

// Reads a language's asset as text: on a phone the asset is copied to a file once and read from there (the legacy
// readAsStringAsync throws at SDK 57); on the web it is fetched from its hashed URL (§1.12).
async function readAsset(asset: number | string): Promise<string> {
  const a = typeof asset === 'string' ? null : Asset.fromModule(asset);
  if (web || !a) {
    const url = a ? a.uri : (asset as string);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`i18n: ${response.status} for ${url}`);
    return response.text();
  }
  await a.downloadAsync();
  if (!a.localUri) throw new Error('i18n: the asset has no local file');
  return new File(a.localUri).text();
}
configure({ read: readAsset });

// The device's languages, first first, and what it says about formats (§2.2, §4.1). Read once per start: a change
// of the phone's language shows at the next start (§2.7).
function readDevice(): { tags: string[]; formats: DeviceFormats } {
  try {
    const locales = getLocales();
    return { tags: locales.map((l) => l.languageTag).filter(Boolean), formats: deviceFormatsOf(locales, getCalendars()) };
  } catch {
    return { tags: [], formats: { region: null, hourCycle: null, firstDay: null } };
  }
}

export type App = 'coach' | 'client';

// 'gate': a row on the gate, shown without being chosen; 'choose': saved as the person's choice and sent.
export type How = 'gate' | 'choose';

type Phase = 'reading' | 'starting' | 'ready' | 'restart' | 'reloading';

type Snapshot = {
  phase: Phase;
  // What was saved, once read (undefined while reading).
  saved: { record: LanguageRecord | null } | undefined;
  record: LanguageRecord | null;
  locale: string;
  dir: Dir;
  prefs: FormatPrefs;
  // A language whose bundle could not be read, for the toast (LanguageNotice).
  failed: string | null;
  offer: string | null;
};

const device = readDevice();
let snap: Snapshot = {
  phase: 'reading',
  saved: undefined,
  record: null,
  locale: 'en',
  dir: 'ltr',
  prefs: formatPrefs(),
  failed: null,
  offer: null,
};
const subscribers = new Set<() => void>();

// Settles once start() has made the first language active, so its words are the person's. For code outside
// LanguageProvider that may speak before the provider has started: useAuthLinks (lib/auth-links.ts) runs in
// AuthProvider, which wraps it (app/_layout.tsx), and a link that opens the app raises its dialog at once.
let firstActive: () => void = () => {};
const active = new Promise<void>((resolve) => {
  firstActive = resolve;
});
export const languageActive = (): Promise<void> => active;

function update(changes: Partial<Snapshot>) {
  snap = { ...snap, ...changes };
  subscribers.forEach((s) => s());
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

const getSnapshot = () => snap;

function save(record: LanguageRecord): Promise<void> {
  return AsyncStorage.setItem(LANGUAGE_KEY, writeRecord(record)).catch(() => {});
}

// What is on screen after a language or formats change. An offer of the language now on screen is answered (§2.8:
// Home offers a language that is not the app language), as when the app adopts the account's newer choice.
function shown(code: string, dir: Dir, record: LanguageRecord | null) {
  update({ locale: code, dir, prefs: formatPrefs(), record, offer: snap.offer === code ? null : snap.offer });
  setDocumentLanguage(code, dir);
  offlinePage(code, dir);
}

let reading = false;
function readSaved() {
  if (reading) return;
  reading = true;
  AsyncStorage.getItem(LANGUAGE_KEY)
    .then((raw) => update({ saved: { record: readRecord(raw) } }))
    .catch(() => update({ saved: { record: null } }));
}

// The gate still shows the start's own pick, its first suggestion: nothing was saved before this start, no ?locale=
// switch shows another language, and no row was picked since. Only then may the client app's gate select an
// invite's language in its place (preselect).
let untouched = false;

// The start (§1.12, §2.6): a saved language (English while this build does not list it), else English for a
// signed-in person (the account's comes later, with reconcile), else the gate's first suggestion. The direction is
// checked before the splash hides.
async function start(signedIn: boolean) {
  if (snap.phase !== 'reading' || snap.saved === undefined) return;
  update({ phase: 'starting' });
  const codes = listedCodes();
  const { record: first, save: mustSave } = startRecord({
    saved: snap.saved.record,
    signedIn,
    device: device.tags,
    listed: codes,
  });
  const switches = urlSwitches();
  const override = switches.locale && codes.some((l) => l.code === switches.locale) ? switches.locale : null;
  // Test builds' ?locale= shows a language for this page load only; on the gate it is the one selected.
  const record = override && !isChosen(first) ? { ...first, locale: override } : first;
  untouched = snap.saved.record === null && !isChosen(record) && !override;
  let code = override ?? shownLanguage(record, codes);
  let bundle = await loadLanguage(code);
  let failed: string | null = null;
  if (!bundle) {
    // Stays in English and says so; the next start tries again (§1.11).
    failed = code === 'en' ? null : code;
    code = 'en';
    bundle = (await loadLanguage('en'))!;
  }
  await showScript(code);
  activate(code, bundle, { formats: record.formats, device: device.formats, keyMap: switches.keys });
  firstActive();
  if (mustSave) await save(record);
  update({ failed, offer: offerFor(record, device.tags, codes, code, web) });
  shown(code, bundle.dir, record);
  const check = await startCheck(bundle.dir);
  update({ phase: check === 'ok' ? 'ready' : check });
}

// The language's type (design-worldwide §6.2, §6.3): its fonts load first (a font that fails or takes more than 3
// seconds draws in the system font), then Type and Fonts are rebuilt for its script, before it shows.
async function showScript(code: string) {
  await loadScriptFonts(code);
  applyScript(code);
}

type Navigation = ReturnType<typeof useNavigationContainerRef>;

// Shows a record's language: reads its bundle, saves the record, and on a phone whose direction must change, keeps
// the open screens and reloads (§2.6). false: the bundle could not be read; the app stays as it was.
async function apply(next: LanguageRecord, navigation: Navigation | null): Promise<boolean> {
  const bundle = await loadLanguage(next.locale);
  if (!bundle) {
    update({ failed: next.locale });
    return false;
  }
  await save(next);
  if (needsReload(bundle.dir)) {
    if (navigation?.isReady()) {
      await AsyncStorage.setItem(NAV_KEY, JSON.stringify(navigation.getRootState())).catch(() => {});
    }
    update({ phase: 'reloading', record: next });
    if (!(await switchDirection(bundle.dir))) {
      // The restart screen, in the new language, which is already saved (§2.6).
      await showScript(next.locale);
      activate(next.locale, bundle, { formats: next.formats, device: device.formats });
      shown(next.locale, bundle.dir, next);
      update({ phase: 'restart' });
    }
    return true;
  }
  await showScript(next.locale);
  activate(next.locale, bundle, { formats: next.formats, device: device.formats });
  shown(next.locale, bundle.dir, next);
  return true;
}

async function setLanguage(code: string, how: How, navigation: Navigation | null): Promise<boolean> {
  const base = snap.record;
  if (!base) return false;
  untouched = false;
  const next = chooseLanguage(base, code, how, new Date(), phoneLanguage(device.tags, listedCodes()));
  const done = await apply(next, navigation);
  if (done && how === 'choose') update({ offer: null });
  return done;
}

// The client app's gate: a trainer's invite names a language (§2.2, inviteLanguage), selected in place of the
// start's first suggestion. At most once a run, and only while the gate still shows the start's own pick, so a row the
// person picked, a language saved on the gate before a reload and a ?locale= switch all stay. A language whose bundle
// fails is not tried again (the toast says so once).
function preselect(code: string) {
  const base = snap.record;
  if (!untouched || snap.phase !== 'ready' || !base || isChosen(base)) return;
  untouched = false;
  if (code !== snap.locale) apply(chooseLanguage(base, code, 'gate', new Date(), null), null);
}

function setFormats(formats: Partial<Formats> | null) {
  if (!snap.record) return;
  const next = chooseFormats(snap.record, formats, new Date());
  save(next);
  applyFormats(next.formats, device.formats);
  update({ record: next, prefs: formatPrefs() });
}

function keep(code: string) {
  if (!snap.record) return;
  const next = keepLanguage(snap.record, code);
  save(next);
  update({ record: next, offer: null });
}

// What the account holds as far as this phone knows: the last answer of set_my_language, which can be newer than
// the profile on screen. Cleared with the person.
let answer: { person: string; account: AccountLanguage } | null = null;
let sending: string | null = null;
let adopting: string | null = null;

function newer(person: string, profile: AccountLanguage): AccountLanguage {
  if (!answer || answer.person !== person) return profile;
  if (profile.locale === undefined || profile.locale_chosen_at === undefined) return profile;
  const a = Date.parse(String(profile.locale_chosen_at ?? ''));
  const b = Date.parse(String(answer.account.locale_chosen_at ?? ''));
  return Number.isFinite(b) && (!Number.isFinite(a) || b > a) ? answer.account : profile;
}

function send(person: string, choice: SendLanguage) {
  const id = `${person}|${choice.p_locale}|${choice.p_chosen_at}|${JSON.stringify(choice.p_formats)}`;
  if (sending === id) return;
  sending = id;
  const retry = () => {
    if (sending === id) sending = null;
  };
  supabase.rpc('set_my_language', choice).then(({ data, error }) => {
    // Not sent (offline, or a database without the function yet): tried again with the next profile.
    if (error || !data || typeof data !== 'object') return retry();
    answer = { person, account: data as AccountLanguage };
  }, retry);
}

// After sign-in, and each time the server's profile arrives: the newer choice wins (§2.5).
function reconcileWith(person: string, profile: AccountLanguage, navigation: Navigation | null) {
  const record = snap.record;
  if (snap.phase !== 'ready' || !record) return;
  const result = reconcile(record, newer(person, profile), listedCodes());
  if (result.send) send(person, result.send);
  if (result.record === record) return;
  if (result.adopted) {
    const id = `${person}|${result.record.locale}|${result.record.chosenAt}`;
    if (adopting === id) return;
    adopting = id;
    apply(result.record, navigation).finally(() => {
      if (adopting === id) adopting = null;
    });
    return;
  }
  save(result.record);
  applyFormats(result.record.formats, device.formats);
  update({ record: result.record, prefs: formatPrefs() });
}

export type I18nState = {
  app: App;
  // The language and direction on screen.
  locale: string;
  dir: Dir;
  language: Language;
  // The formats chosen on this device (null: automatic) and the format locale they resolve to (§4.1).
  formats: Formats | null;
  prefs: FormatPrefs;
  // The language is read and the direction agrees: the splash may hide.
  ready: boolean;
  // The direction could not be changed by a reload: the restart screen shows (§2.6).
  restart: boolean;
  // A language is saved on this phone, so the gate stays closed (§2.1).
  chosen: boolean;
  // The languages matched from the device's, for the picker's Suggested (§2.2).
  suggested: readonly string[];
  // The device's languages, first first.
  deviceLanguages: readonly string[];
  // The language Home offers, if any (§2.8).
  offer: string | null;
  // Changes with every change of language or formats: part of the settings' remount key.
  key: string;
  // Makes a language the app language: at once, or through a reload when the direction changes on a phone.
  // false: its bundle could not be read, and the app stays as it was (a toast says so).
  setLanguage: (code: string, how?: How) => Promise<boolean>;
  // The client app's gate: selects an invite's language in place of the first suggestion, once, while nothing else
  // was picked or saved.
  preselect: (code: string) => void;
  // Units and formats: each field null is automatic; null for all of them.
  setFormats: (formats: Partial<Formats> | null) => void;
  // "Keep" on the offer card: that language was offered.
  keepLanguage: (code: string) => void;
};

const I18nContext = createContext<I18nState | null>(null);

export function LanguageProvider({ app, children }: PropsWithChildren<{ app: App }>) {
  const { loading: authLoading, session, profile, profileStatus } = useAuth();
  const navigation = useNavigationContainerRef();
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const signedIn = !!session;

  useEffect(() => {
    readSaved();
  }, []);

  // Without a saved record the login decides between English and the gate, so the start waits for it (3 seconds
  // at most).
  const canStart = state.saved !== undefined && (state.saved.record !== null || !authLoading);
  useEffect(() => {
    if (canStart) start(signedIn);
  }, [canStart, signedIn]);

  const person = signedIn && profileStatus === 'fresh' && profile ? profile.id : null;
  useEffect(() => {
    if (person && profile && state.phase === 'ready') reconcileWith(person, profile as AccountLanguage, navigation);
  }, [person, profile, state.phase, state.record, navigation]);

  const prefs = state.prefs;
  const value: I18nState = {
    app,
    locale: state.locale,
    dir: state.dir,
    language: languageOf(state.locale) ?? listed()[0],
    formats: state.record?.formats ?? null,
    prefs,
    ready: state.phase === 'ready' || state.phase === 'restart',
    restart: state.phase === 'restart',
    chosen: isChosen(state.record),
    suggested: suggestions(device.tags, listedCodes()),
    deviceLanguages: device.tags,
    // Never the language on screen.
    offer: signedIn && state.offer !== state.locale ? state.offer : null,
    key: `${state.locale}-${prefs.region}-${prefs.hourCycle}-${prefs.firstDay}-${prefs.digits}`,
    setLanguage: (code, how = 'choose') => setLanguage(code, how, navigation),
    preselect,
    setFormats,
    keepLanguage: keep,
  };

  return (
    <I18nContext value={value}>
      <DirectionRoot dir={state.dir} lang={state.locale}>
        {children}
      </DirectionRoot>
    </I18nContext>
  );
}

export function useI18n(): I18nState {
  const value = use(I18nContext);
  if (!value) throw new Error('useI18n must be used inside LanguageProvider');
  return value;
}

// The toast of §1.11, in English, naming the language by its own name: "Couldn’t load isiZulu. Showing English."
// Drawn inside the ToastProvider (app/_layout.tsx).
export function LanguageNotice() {
  const { failed } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const toast = useToast();
  useEffect(() => {
    if (!failed) return;
    update({ failed: null });
    toast(t('language.start.failed', { language: languageOf(failed)?.own ?? failed }));
  }, [failed, toast]);
  return null;
}
