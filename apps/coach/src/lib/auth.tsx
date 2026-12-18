import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuthLinks } from '@/lib/auth-links';
import { replaceReminders } from '@/lib/notify';
import { forgetCopies, keepCopy, readCopy } from '@/lib/profile-copy';
import { stopPush } from '@/lib/push';
import { onAccessRefused } from '@/lib/save-error';
import { couldNotReach, START_WAIT_MS } from '@/lib/start-rules';
import { forgetSavedLogin, savedLogin, supabase } from '@/lib/supabase';
import { HOME_ZONE } from '@/lib/zones';

// The shortest password an account takes (Supabase Auth's setting for the project).
export const MIN_PASSWORD = 8;

export type Profile = {
  id: string;
  role: 'trainer' | 'client';
  full_name: string | null;
  business_name: string | null;
  trial_ends_at: string | null;
  subscription_status: 'none' | 'active' | 'past_due' | 'cancelled' | 'expired';
  subscription_expires_at: string | null;
  is_admin: boolean;
  free_access: boolean;
  // The public profile clients see in the Voltrix app.
  avatar_url?: string | null;
  specialties?: string[];
  bio?: string | null;
  city?: string | null;
  years_experience?: number | null;
  // Rough location (about 1 km) so clients near the trainer can find them.
  latitude?: number | null;
  longitude?: number | null;
  // Theme, units and reminder time saved with the account.
  preferences?: Record<string, unknown> | null;
  // Where the trainer works (for phone numbers in WhatsApp links), the currency they charge in and
  // their usual price for one session in cents (null: none set yet).
  country: string;
  currency: string;
  session_price_cents: number | null;
  // The trainer's clock for booking hours, repeat bookings and "today" in money (an IANA name), whether
  // people can ask to train with them, and whether a no-show uses a pack session and is owed.
  time_zone: string;
  accepting_clients: boolean;
  charge_no_shows: boolean;
  // True when the database doesn't have this version's changes yet (the app waits on a calm screen).
  older_database?: boolean;
  // The newest version of the Terms the account accepted, and when (null: none yet; undefined: a
  // database without the Terms yet, so the acceptance kept on the phone counts until it can be sent).
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  // The account's language, when it was chosen and the formats chosen with it (design-worldwide §2.5). Undefined
  // with a database that has no language columns yet, and in the phone's copy: the phone keeps its own in
  // voltrix.language (i18n/provider.tsx adopts the account's newer choice and sends the phone's).
  locale?: string | null;
  locale_chosen_at?: string | null;
  formats?: Record<string, unknown> | null;
};

// Where the profile on screen comes from: 'fresh' is the server's since the app started (or the server said
// there is none), 'saved' is the phone's copy while the server can't be reached, 'loading' is none yet with the
// first try still going, 'failed' is none after that try failed, and 'none' is nobody signed in. Only a fresh
// profile sends a trainer to Set up or the paywall (lib/root-gates.ts).
export type ProfileStatus = 'none' | 'fresh' | 'saved' | 'loading' | 'failed';

type AuthState = {
  // True until the login and the trainer's profile (or the phone's copy of it) are known, 3 seconds at most.
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  profileStatus: ProfileStatus;
  // True after the trainer opens a reset-password link, until they set a new password.
  recovering: boolean;
  finishRecovery: () => void;
  // Loads the profile again after a change was saved; offline, what's shown stays.
  refreshProfile: () => Promise<void>;
  // Loads the profile again but keeps the one already shown when the phone is offline. Answers the
  // fresh profile, or null when it couldn't load.
  recheckProfile: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
  // Signs out every other phone and computer signed in to this account; this one stays signed in.
  signOutOthers: () => Promise<void>;
  // True until the trainer passes the Face ID or fingerprint lock (when it is turned on).
  locked: boolean;
  setLocked: (locked: boolean) => void;
};

const AuthContext = createContext<AuthState | null>(null);

const PROFILE_COLUMNS =
  'id, role, full_name, business_name, trial_ends_at, subscription_status, subscription_expires_at, is_admin, free_access, preferences, avatar_url, specialties, bio, city, years_experience, latitude, longitude';

const ROUND3_COLUMNS = `${PROFILE_COLUMNS}, country, currency, session_price_cents, time_zone, accepting_clients, charge_no_shows`;
// The phone's copy of the profile is kept with these columns, and one kept with others isn't used.
const COPY_COLUMNS = `${ROUND3_COLUMNS}, terms_version, terms_accepted_at`;
// The language columns (design-worldwide §2.5), read first. The phone's copy stays keyed by COPY_COLUMNS, without them,
// so every phone's copy keeps working after the update.
const LANGUAGE_COLUMNS = `${COPY_COLUMNS}, locale, locale_chosen_at, formats`;
// While the profile shown isn't the server's, it's asked for again this often (and each time the app comes back).
const RETRY_MS = 20000;

async function fetchProfile(userId: string): Promise<Profile | null> {
  let { data, error } = await supabase.from('profiles').select(LANGUAGE_COLUMNS).eq('id', userId).maybeSingle();
  // A database without the language columns yet: today's columns, and today's chain below, exactly as before.
  if (error?.code === '42703') {
    ({ data, error } = await supabase.from('profiles').select(COPY_COLUMNS).eq('id', userId).maybeSingle());
  }
  // A database without the Terms columns yet: the rest loads as before, and the Terms acceptance kept
  // on the phone is sent once the database has them (lib/terms.tsx).
  if (error?.code === '42703') {
    ({ data, error } = await supabase.from('profiles').select(ROUND3_COLUMNS).eq('id', userId).maybeSingle());
  }
  // An older database without this version's columns yet (42703: no such column). The profile still
  // loads, so sign-in and set-up work, but the app waits on the update screen until the database
  // catches up, because most screens read the new columns.
  if (error?.code === '42703') {
    const older = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
    if (older.error) throw older.error;
    return older.data
      ? ({
          ...older.data,
          country: 'ZA',
          currency: 'ZAR',
          session_price_cents: null,
          time_zone: HOME_ZONE,
          accepting_clients: true,
          charge_no_shows: true,
          older_database: true,
        } as Profile)
      : null;
  }
  if (error) throw error;
  return data as Profile | null;
}

// The profile as the phone's copy keeps it: without the language columns.
function withoutLanguage(profile: Profile): Profile {
  const { locale: _locale, locale_chosen_at: _chosenAt, formats: _formats, ...rest } = profile;
  return rest;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// The login and the profile on weak or no signal. The app opens with the login saved on the phone, after 3
// seconds at most, even while supabase-js is still renewing it (an hour after the last use) or can't reach the
// server to renew it; the renewal finishes behind. Only the server saying the login is gone signs the trainer out
// (supabase-js then removes it and sends SIGNED_OUT). The profile waits 3 seconds too, then the phone's copy of
// it shows until the server's arrives; with no copy, a calm screen waits for the connection (app/connecting.tsx).
export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('none');
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [locked, setLocked] = useState(true);
  // The person shown: undefined while the app starts, null when signed out.
  const shown = useRef<string | null | undefined>(undefined);
  // Goes up at each sign-in and sign-out, so an answer for an earlier one is dropped.
  const turn = useRef(0);
  const status = useRef<ProfileStatus>('none');
  const running = useRef<{ turn: number; task: Promise<Profile | null | undefined> } | null>(null);
  // Counts the asks for the profile, and the latest one answered, so an older answer never replaces a newer one.
  const asked = useRef(0);
  const answered = useRef(0);
  // A sign-up or password link from an email, opening the app on a phone.
  useAuthLinks(setRecovering);

  const setStatus = useCallback((next: ProfileStatus) => {
    status.current = next;
    setProfileStatus(next);
  }, []);

  // Asks the server for the profile of the person shown. Answers the profile, null when the server has none, or
  // undefined when it couldn't be reached; then what's shown stays. That includes the database's gate turning
  // the read away (suspended, signed out, maintenance, an old build): that isn't "no profile yet", so it never
  // sends anyone to Set up. The hold screen shows first, and the profile loads again once the account is
  // allowed back (lib/account-status.tsx). An ask made while one is running shares its answer, unless something
  // was just saved or refused (`again`): then a new ask starts, so the answer includes the change.
  const loadFresh = useCallback(
    (userId: string, mine: number, again = false) => {
      if (!again && running.current?.turn === mine) return running.current.task;
      const nth = ++asked.current;
      const task = fetchProfile(userId).then(
        (loaded) => {
          if (turn.current !== mine || nth < answered.current) return undefined;
          answered.current = nth;
          setProfile(loaded);
          setStatus('fresh');
          if (loaded) keepCopy(withoutLanguage(loaded), COPY_COLUMNS);
          else forgetCopies();
          return loaded;
        },
        () => {
          if (turn.current === mine && nth === asked.current && status.current === 'loading') setStatus('failed');
          return undefined;
        },
      );
      running.current = { turn: mine, task };
      task.finally(() => {
        if (running.current?.task === task) running.current = null;
      });
      return task;
    },
    [setStatus],
  );

  const ask = useCallback(
    async (again: boolean) => {
      const userId = shown.current;
      if (!userId) return null;
      return (await loadFresh(userId, turn.current, again)) ?? null;
    },
    [loadFresh],
  );

  // Loads the signed-in trainer's profile again, so a trial or plan that ended, or free
  // access switched on or off, takes them to the Subscribe screen or back into the app.
  // Offline, the profile already shown stays.
  const recheckProfile = useCallback(() => ask(false), [ask]);

  // The same after a change was saved, or the database turned something away for lack of a plan: it asks again
  // even while an ask is running.
  const refreshProfile = useCallback(async () => {
    await ask(true);
  }, [ask]);

  // Shows this person: their profile from the server if it comes within the start-up wait (counted from
  // `since`), else the phone's copy of it until the server's comes.
  const open = useCallback(
    async (next: Session, since: number) => {
      const mine = ++turn.current;
      shown.current = next.user.id;
      setSession(next);
      setProfile(null);
      setStatus('loading');
      setLoading(true);
      const fresh = loadFresh(next.user.id, mine);
      const copy = readCopy<Profile>(next.user.id, COPY_COLUMNS);
      await Promise.race([fresh, wait(since + START_WAIT_MS - Date.now())]);
      const saved = status.current === 'fresh' ? null : await copy;
      if (turn.current !== mine) return;
      // Unless the server's profile came while the copy was read.
      if (saved && status.current !== 'fresh') {
        setProfile(saved);
        setStatus('saved');
      }
      setLoading(false);
    },
    [loadFresh, setStatus],
  );

  const signedOut = useCallback(() => {
    turn.current += 1;
    shown.current = null;
    setSession(null);
    setProfile(null);
    setStatus('none');
    setLoading(false);
    forgetCopies();
  }, [setStatus]);

  useEffect(() => {
    let live = true;
    const since = Date.now();
    const answer = supabase.auth.getSession().then(
      ({ data, error }) => ({ session: data.session, error, thrown: false }),
      (error: unknown) => ({ session: null, error, thrown: true }),
    );
    (async () => {
      const first = await Promise.race([answer, wait(START_WAIT_MS).then(() => 'late' as const)]);
      if (!live || shown.current !== undefined) return;
      // No answer yet, or "no session" because the server couldn't be reached: the login saved on the phone.
      const late = first === 'late';
      const keep = late || (!first.session && (first.thrown || couldNotReach(first.error)));
      const next = !late && first.session ? first.session : keep ? await savedLogin() : null;
      if (!live || shown.current !== undefined) return;
      if (next) open(next, since);
      else signedOut();
      if (!late) return;
      const opened = turn.current;
      const later = await answer;
      if (!live || turn.current !== opened) return;
      if (later.session && later.session.user.id === shown.current) setSession(later.session);
      else if (later.session && !shown.current) open(later.session, Date.now());
      // The server ended the login (supabase-js removed it and sends SIGNED_OUT as well).
      else if (!later.session && !(await savedLogin()) && live && turn.current === opened) signedOut();
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      // The start above reads the same answer, and treats "couldn't reach the server" as signed in.
      if (event === 'INITIAL_SESSION') return;
      if (event === 'SIGNED_OUT') {
        setRecovering(false);
        signedOut();
        return;
      }
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      // While the app starts, the start reads the login itself.
      if (!next || shown.current === undefined) return;
      if (next.user.id !== shown.current) {
        // Someone signed in (SIGNED_IN also fires when a web tab regains focus, for the same person).
        if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') {
          // They just signed in with their password, so there is no need to lock.
          setLocked(false);
          // Supabase advises against awaiting other calls inside this callback.
          setTimeout(() => open(next, Date.now()), 0);
        }
        return;
      }
      setSession(next);
      // The login is renewed about once an hour while the app is open, and a renewed login can reach the
      // server when the profile shown isn't the server's.
      if (event === 'TOKEN_REFRESHED' || status.current !== 'fresh') setTimeout(recheckProfile, 0);
    });
    return () => {
      live = false;
      listener.subscription.unsubscribe();
    };
  }, [open, signedOut, recheckProfile]);

  // Check again each time the app comes back to the front, and when the database turned
  // something new away for lack of a plan.
  useEffect(() => {
    let last = 0;
    const appState = AppState.addEventListener('change', (state) => {
      // iPhones can say 'active' twice in a row (after Face ID, for example).
      if (state !== 'active' || Date.now() - last < 2000) return;
      last = Date.now();
      recheckProfile();
    });
    const stopListening = onAccessRefused(refreshProfile);
    return () => {
      appState.remove();
      stopListening();
    };
  }, [recheckProfile, refreshProfile]);

  // While the profile shown isn't the server's (no signal when the app opened), ask again now and then.
  const signedIn = !!session;
  useEffect(() => {
    if (!signedIn || profileStatus === 'fresh' || profileStatus === 'none') return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') recheckProfile();
    }, RETRY_MS);
    return () => clearInterval(timer);
  }, [signedIn, profileStatus, recheckProfile]);

  const finishRecovery = useCallback(() => setRecovering(false), []);

  const signOut = useCallback(async () => {
    // This phone stops getting the trainer's notifications (while still signed in, so the
    // database can be told), and stops reminding them about sessions. The hold screen's Sign out comes
    // through here too.
    await stopPush().catch(() => {});
    await replaceReminders([]).catch(() => {});
    // Only this app signs out: the same login may also be open in the Voltrix app.
    const { error } = await supabase.auth.signOut({ scope: 'local' }).catch((thrown: unknown) => ({ error: thrown }));
    // supabase-js keeps a login it couldn't renew (no signal) when asked to sign out: the phone forgets it here.
    if (error && (await savedLogin())) {
      await forgetSavedLogin();
      signedOut();
    }
    await forgetCopies();
  }, [signedOut]);

  const signOutOthers = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'others' });
    if (error) throw error;
  }, []);

  return (
    <AuthContext
      value={{
        loading,
        session,
        profile,
        profileStatus,
        recovering,
        finishRecovery,
        refreshProfile,
        recheckProfile,
        signOut,
        signOutOthers,
        locked,
        setLocked,
      }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const value = use(AuthContext);
  // i18n-ignore: a developer's mistake, never shown to anyone
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
