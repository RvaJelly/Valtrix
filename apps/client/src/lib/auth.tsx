import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuthLinks } from '@/lib/auth-links';
import { replaceReminders } from '@/lib/notify';
import { stopPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  role: 'trainer' | 'client';
  full_name: string | null;
  avatar_url?: string | null;
  // The Voltrix owner's account (set by hand in the database): the Owner centre shows in Settings.
  is_admin?: boolean;
  // Theme, units and reminder time saved with the account.
  preferences?: Record<string, unknown> | null;
  // The newest version of the Terms the account accepted, and when (null: none yet; undefined: a
  // database without the Terms yet, so the acceptance kept on the phone counts until it can be sent).
  terms_version?: string | null;
  terms_accepted_at?: string | null;
};

type AuthState = {
  // True until the stored session and the client's profile have been loaded.
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  // True after the client opens a reset-password link, until they set a new password.
  recovering: boolean;
  finishRecovery: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  // Signs out every other phone and computer signed in to this account; this one stays signed in.
  signOutOthers: () => Promise<void>;
  // True until the client passes the Face ID or fingerprint lock (when it is turned on).
  locked: boolean;
  setLocked: (locked: boolean) => void;
};

const AuthContext = createContext<AuthState | null>(null);

const PROFILE_COLUMNS = 'id, role, full_name, avatar_url, preferences, is_admin';

async function fetchProfile(userId: string): Promise<Profile | null> {
  let { data, error } = await supabase
    .from('profiles')
    .select(`${PROFILE_COLUMNS}, terms_version, terms_accepted_at`)
    .eq('id', userId)
    .maybeSingle();
  // A database without the Terms columns yet: the rest loads as before, and the Terms acceptance kept
  // on the phone is sent once the database has them (lib/terms.tsx).
  if (error?.code === '42703') {
    ({ data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle());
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
    if (!next) {
      loadedUserId.current = null;
      setProfile(null);
      return;
    }
    try {
      const loaded = await fetchProfile(next.user.id);
      loadedUserId.current = loaded?.id ?? null;
      setProfile(loaded);
    } catch {
      // On a bad connection keep what we already know about this person.
      setProfile((current) => (current?.id === next.user.id ? current : null));
    }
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
      }
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(next);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadProfile]);

  const refreshProfile = useCallback(() => loadProfile(session), [loadProfile, session]);

  // If the profile couldn't load (no signal when the app opened), try again when the app comes back.
  useEffect(() => {
    if (!session || profile) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadProfile(session);
    });
    return () => sub.remove();
  }, [session, profile, loadProfile]);

  const finishRecovery = useCallback(() => setRecovering(false), []);

  const signOut = useCallback(async () => {
    // This phone stops getting the client's notifications (while still signed in, so the
    // database can be told), and stops reminding them about sessions.
    await stopPush().catch(() => {});
    await replaceReminders([]).catch(() => {});
    // Only this app signs out: the same login may also be open in Voltrix Coach.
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
