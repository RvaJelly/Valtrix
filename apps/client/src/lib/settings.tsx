import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, DefaultTheme, LocaleProvider, ThemeProvider, useNavigationContainerRef } from 'expo-router';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { Appearance, useColorScheme, type ColorSchemeName } from 'react-native';

import { ACCENTS, applyTheme, Colors, type AccentName, type Scheme } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { DEFAULT_REMINDER, REMINDER_OPTIONS } from '@/lib/reminders';
import { supabase } from '@/lib/supabase';

export type Settings = {
  // 'system' follows the phone's light or dark mode.
  appearance: 'dark' | 'light' | 'system';
  accent: AccentName;
  units: 'kg' | 'lb';
  // Body measurements in centimetres or inches.
  lengths: 'cm' | 'in';
  // Minutes before a booked session to send a reminder. 0 turns reminders off.
  reminder: number;
  // Ask for Face ID or a fingerprint when the app opens. Kept on this phone only,
  // so a new phone has to turn it on again.
  biometric: boolean;
};

const DEFAULTS: Settings = {
  appearance: 'light',
  accent: 'orange',
  units: 'kg',
  lengths: 'cm',
  reminder: DEFAULT_REMINDER,
  biometric: false,
};
// Keeps the old brand name so phones don't lose their saved settings.
const STORAGE_KEY = 'valtrix.settings';
// Version 2 made the white theme the default. A theme saved before that is not
// reused; everything else saved is kept.
const THEME_VERSION = 2;

// The settings saved with the account, so they come back on a new phone.
type Synced = Pick<Settings, 'appearance' | 'accent' | 'units' | 'lengths' | 'reminder'> & { v: number };

// Keep only valid values from stored or synced settings.
function clean(saved: Record<string, unknown> | null | undefined): Partial<Settings> {
  const out: Partial<Settings> = {};
  if (!saved) return out;
  if (saved.appearance === 'dark' || saved.appearance === 'light' || saved.appearance === 'system')
    out.appearance = saved.appearance;
  if (typeof saved.accent === 'string' && saved.accent in ACCENTS) out.accent = saved.accent as AccentName;
  if (saved.units === 'kg' || saved.units === 'lb') out.units = saved.units;
  if (saved.lengths === 'cm' || saved.lengths === 'in') out.lengths = saved.lengths;
  if (String(saved.reminder) in REMINDER_OPTIONS) out.reminder = Number(saved.reminder);
  if (typeof saved.biometric === 'boolean') out.biometric = saved.biometric;
  return out;
}

function synced(settings: Settings): Synced {
  return {
    appearance: settings.appearance,
    accent: settings.accent,
    units: settings.units,
    lengths: settings.lengths,
    reminder: settings.reminder,
    v: THEME_VERSION,
  };
}

// JSON with every object's keys in order, so the same settings always read the same.
function canonical(value: unknown): string {
  return JSON.stringify(value ?? null, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
      : v,
  );
}

type SettingsState = {
  settings: Settings;
  ready: boolean;
  update: (changes: Partial<Settings>) => void;
};

const SettingsContext = createContext<SettingsState | null>(null);

function schemeFor(settings: Settings, phoneScheme: ColorSchemeName | null | undefined): Scheme {
  if (settings.appearance === 'system') return phoneScheme === 'light' ? 'light' : 'dark';
  return settings.appearance;
}

// Settings are kept on this device and, apart from the fingerprint lock, with the
// account. Changing the theme redraws every screen, and the open screens are put
// back so the client stays where they were.
export function SettingsProvider({ children }: PropsWithChildren) {
  const { profile, profileStatus } = useAuth();
  const language = useI18n();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const phoneScheme = useColorScheme();
  const scheme = schemeFor(settings, phoneScheme);
  // A change of language or formats redraws every screen too, the same way (design-worldwide §2.6).
  const themeKey = `${scheme}-${settings.accent}-${language.key}`;
  const navigation = useNavigationContainerRef();
  // The screens are drawn once the settings and the language are read (app/_layout.tsx waits for `ready`).
  const live = ready && language.ready;
  // The theme the screens are drawn with, whether they were drawn yet, and the screens that were open when it changed.
  const [applied, setApplied] = useState<{
    key: string;
    live: boolean;
    navState: ReturnType<typeof navigation.getRootState> | null;
  }>({
    key: themeKey,
    live: false,
    navState: null,
  });
  // The account whose saved settings have been brought onto this phone, and what it held then.
  const [syncedFor, setSyncedFor] = useState<{ id: string; held: string } | null>(null);
  // What the account holds as far as this phone knows (what it held then, or what was sent since), for one sync.
  const sent = useRef<{ sync: object; json: string | null } | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const saved = clean(parsed);
        if (parsed?.v !== THEME_VERSION) delete saved.appearance;
        const next: Settings = { ...DEFAULTS, ...saved };
        // Saved before lengths had a setting: inches go with pounds.
        if (!saved.lengths) next.lengths = next.units === 'lb' ? 'in' : 'cm';
        // Apply the saved theme before any screen is drawn, so there is nothing to redraw or put back.
        const nextScheme = schemeFor(next, Appearance.getColorScheme());
        applyTheme(nextScheme, next.accent);
        setSettings(next);
        setApplied({ key: `${nextScheme}-${next.accent}`, live: false, navState: null });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Signed out or a different person signed in: their saved settings have to be fetched first.
  if (syncedFor !== null && profile?.id !== syncedFor.id) setSyncedFor(null);

  // After sign-in, take the settings saved with the account. A trainer using
  // Voltrix keeps these settings on the phone, so their Voltrix Coach settings stay as they are.
  // Only from the server's profile: the phone's copy of it (lib/auth.tsx) may be older than this phone's settings.
  if (ready && profileStatus === 'fresh' && profile?.role === 'client' && syncedFor?.id !== profile.id) {
    setSyncedFor({ id: profile.id, held: canonical(profile.preferences) });
    const fromAccount = clean(profile.preferences);
    delete fromAccount.biometric;
    if (profile.preferences?.v !== THEME_VERSION) delete fromAccount.appearance;
    // An account saved before lengths had a setting: inches go with pounds.
    if (fromAccount.units && !fromAccount.lengths) fromAccount.lengths = fromAccount.units === 'lb' ? 'in' : 'cm';
    if (Object.keys(fromAccount).length) setSettings({ ...settings, ...fromAccount });
  }

  // Keep this phone's copy and the account's copy up to date. An account with
  // nothing saved yet gets this phone's settings. The account's copy is only written when it would change.
  const stored = JSON.stringify({ ...settings, v: THEME_VERSION });
  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, stored).catch(() => {});
  }, [ready, stored]);

  const profileId = profile?.id;
  const forAccount = canonical(synced(settings));
  useEffect(() => {
    if (!profileId || syncedFor?.id !== profileId) return;
    if (sent.current?.sync !== syncedFor) sent.current = { sync: syncedFor, json: syncedFor.held };
    const holds = sent.current;
    if (holds.json === forAccount) return;
    holds.json = forAccount;
    // Not saved: unknown, so the next change is written whatever it is.
    const failed = () => {
      if (holds.json === forAccount) holds.json = null;
    };
    supabase
      .from('profiles')
      .update({ preferences: JSON.parse(forAccount) })
      .eq('id', profileId)
      .then(({ error }) => {
        if (error) failed();
      }, failed);
  }, [profileId, syncedFor, forAccount]);

  // Swap the palette before the redraw, remembering which screens were open. A change before the first screen is
  // drawn (the language read at the start) has no screens to put back: the address opened stays (design-worldwide
  // §2.6).
  if (themeKey !== applied.key) {
    applyTheme(scheme, settings.accent);
    setApplied({ key: themeKey, live, navState: applied.live && navigation.isReady() ? navigation.getRootState() : null });
  } else if (live !== applied.live) {
    setApplied({ ...applied, live });
  }

  useLayoutEffect(() => {
    if (applied.navState && navigation.isReady()) navigation.resetRoot(applied.navState);
  }, [applied, navigation]);

  const update = useCallback((changes: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...changes }));
  }, []);

  const base = scheme === 'light' ? DefaultTheme : DarkTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: Colors.accentText,
      background: Colors.background,
      card: Colors.background,
      text: Colors.text,
      border: Colors.border,
    },
  };

  return (
    // Ready once the language is read too, so the first screen is drawn in it (design-worldwide §1.12).
    <SettingsContext value={{ settings, ready: ready && language.ready, update }}>
      <ThemeProvider value={navTheme}>
        {/* React Navigation's direction: the header's back arrow and the sidebar follow the language (§5.2). */}
        <LocaleProvider direction={language.dir}>
          {/* The key redraws every screen with the new palette, language or formats. */}
          <ThemeKeyed key={applied.key}>{children}</ThemeKeyed>
        </LocaleProvider>
      </ThemeProvider>
    </SettingsContext>
  );
}

function ThemeKeyed({ children }: PropsWithChildren) {
  return children;
}

export function useSettings() {
  const value = use(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside SettingsProvider'); // i18n-ignore: a mistake in the code, for developers
  return value;
}
