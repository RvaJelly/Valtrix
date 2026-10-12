import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuthLinks } from '@/lib/auth-links';
import { replaceReminders } from '@/lib/notify';
import { stopPush } from '@/lib/push';
import { onAccessRefused } from '@/lib/save-error';
import { supabase } from '@/lib/supabase';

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
};

type AuthState = {
  // True until the stored session and the trainer's profile have been loaded.
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  // True after the trainer opens a reset-password link, until they set a new password.
  recovering: boolean;
  finishRecovery: () => void;
  refreshProfile: () => Promise<void>;
  // Loads the profile again but keeps the one already loaded when the phone is offline. Answers the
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

async function fetchProfile(userId: string): Promise<Profile | null> {
  let { data, error } = await supabase
    .from('profiles')
    .select(`${ROUND3_COLUMNS}, terms_version, terms_accepted_at`)
    .eq('id', userId)
    .maybeSingle();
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
          time_zone: 'Africa/Johannesburg',
          accepting_clients: true,
          charge_no_shows: true,
          older_database: true,
        } as Profile)
      : null;
  }
  if (error) throw error;
  return data as Profile | null;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [locked, setLocked] = useState(true);
  const loadedUserId = useRef<string | null>(null);
  // A sign-up or password link from an email, opening the app on a phone.
  useAuthLinks(setRecovering);

  const loadProfile = useCallback(async (next: Session | null) => {
    let refused = false;
    const loaded = next
      ? await fetchProfile(next.user.id).catch((error: { code?: string; details?: string }) => {
          // The database's gate turned the read away (suspended, signed out, maintenance, an old build):
          // that isn't "no profile yet", so this isn't sent to set-up. The hold screen shows first, and
          // the profile loads again once the account is allowed back (lib/account-status.tsx).
          refused = error?.code === 'P0001' && /voltrix_/.test(error?.details ?? '');
          return null;
        })
      : null;
    if (refused && next) {
      setProfile((current) => (current?.id === next.user.id ? current : null));
      return;
    }
    loadedUserId.current = loaded?.id ?? null;
    setProfile(loaded);
  }, []);

  // Loads the signed-in trainer's profile again, so a trial or plan that ended, or free
  // access switched on or off, takes them to the Subscribe screen or back into the app.
  // Offline, the profile already loaded stays.
  const recheckProfile = useCallback(async () => {
    const userId = loadedUserId.current;
    if (!userId) return null;
    const fresh = await fetchProfile(userId).catch(() => null);
    // Not if they signed out meanwhile.
    if (!fresh || loadedUserId.current !== fresh.id) return null;
    setProfile(fresh);
    return fresh;
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      // SIGNED_IN also fires when a web tab regains focus; only reload for a new user.
      if ((event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') && next && next.user.id !== loadedUserId.current) {
        setLoading(true);
        // They just signed in with their password, so there is no need to lock.
        setLocked(false);
        // Supabase advises against awaiting other calls inside this callback.
        setTimeout(async () => {
          await loadProfile(next);
          setLoading(false);
        }, 0);
      } else if (event === 'SIGNED_OUT') {
        loadedUserId.current = null;
        setProfile(null);
        setRecovering(false);
      } else if (event === 'TOKEN_REFRESHED') {
        // The login is renewed about once an hour while the app is open.
        setTimeout(recheckProfile, 0);
      }
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(next);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadProfile, recheckProfile]);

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
    const stopListening = onAccessRefused(recheckProfile);
    return () => {
      appState.remove();
      stopListening();
    };
  }, [recheckProfile]);

  const refreshProfile = useCallback(() => loadProfile(session), [loadProfile, session]);

  const finishRecovery = useCallback(() => setRecovering(false), []);

  const signOut = useCallback(async () => {
    // This phone stops getting the trainer's notifications (while still signed in, so the
    // database can be told), and stops reminding them about sessions.
    await stopPush().catch(() => {});
    await replaceReminders([]).catch(() => {});
    // Only this app signs out: the same login may also be open in the Voltrix app.
    // ROUND 4 CALL SITE (push): stopPush() goes here, before signing out, so this phone stops getting the
    // account's notifications. The hold screen's Sign out comes through here too.
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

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
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
