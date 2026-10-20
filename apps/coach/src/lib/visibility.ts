import { useFocusEffect } from 'expo-router';
import { useCallback, useState, useSyncExternalStore } from 'react';

import { useAuth } from '@/lib/auth';
import { steadyNow } from '@/lib/fresh-rule';
import { supabase } from '@/lib/supabase';

// Who can find the trainer in Voltrix: ghost mode (only their own clients find them; off by default) and
// "Show my free and booked times" (their week, without who with; on by default). Both live on the
// trainer's profile and change only through set_trainer_visibility(). Settings shows the two switches and
// Home a quiet note while ghost mode is on, from the one copy here.

export type Visibility = { ghost: boolean; showWeek: boolean };

// An older database without the two switches: no such column (42703, PGRST204) or function (PGRST202,
// 42883). The switches and the note hide.
const OLDER = ['42703', 'PGRST204', 'PGRST202', '42883'];

// Whose switches these are, and their value (null: an older database).
type Known = { user: string; value: Visibility | null };

let known: Known | null = null;
// When `known` was last set (steadyNow).
let knownAt = 0;
const listeners = new Set<() => void>();

function publish(next: Known) {
  known = next;
  knownAt = steadyNow();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function read(data: unknown): Visibility {
  const d = (data ?? {}) as { ghost?: unknown; show_week?: unknown };
  return { ghost: d.ghost === true, showWeek: d.show_week !== false };
}

async function fetchVisibility(user: string): Promise<Visibility | null> {
  const { data, error } = await supabase.from('profiles').select('ghost, show_week').eq('id', user).maybeSingle();
  if (error) {
    if (OLDER.includes(error.code)) return null;
    throw error;
  }
  return data ? read(data) : null;
}

// Each change is numbered, so only the newest answer is shown.
let changes = 0;

// The signed-in trainer's switches: undefined until loaded (and while one can't be), null on an older
// database. Loaded again each time the screen using it comes into view, or with maxAge (seconds) only when
// what is known is older than that. `change` turns one on or off straight away and saves it; a failed save
// puts back what the database has and throws.
export function useVisibility(maxAge = 0) {
  const { session } = useAuth();
  const user = session?.user.id ?? null;
  const snapshot = useSyncExternalStore(
    subscribe,
    () => known,
    () => null,
  );
  const value = snapshot && snapshot.user === user ? snapshot.value : undefined;
  // The last load failed (what was known stays known); retry loads again.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      if (maxAge && known?.user === user && steadyNow() - knownAt < maxAge * 1000) return;
      const at = changes;
      let alive = true;
      fetchVisibility(user).then(
        (fresh) => {
          if (alive) setFailed(false);
          // Not over a change made meanwhile.
          if (at === changes) publish({ user, value: fresh });
        },
        () => {
          if (alive) setFailed(true);
        },
      );
      return () => {
        alive = false;
      };
      // attempt: Try again loads again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, maxAge, attempt]),
  );
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const change = useCallback(
    async (patch: Partial<Visibility>) => {
      if (!user) return;
      const mine = ++changes;
      const before = known?.user === user ? known.value : null;
      if (before) publish({ user, value: { ...before, ...patch } });
      try {
        const { data, error } = await supabase.rpc('set_trainer_visibility', {
          p_ghost: patch.ghost ?? null,
          p_show_week: patch.showWeek ?? null,
        });
        if (error) throw error;
        if (mine === changes) publish({ user, value: read(data) });
      } catch (e) {
        // Show what the database has now.
        const fresh = await fetchVisibility(user).catch(() => before);
        if (mine === changes) publish({ user, value: fresh });
        throw e;
      }
    },
    [user],
  );

  return { value, change, failed, retry };
}
