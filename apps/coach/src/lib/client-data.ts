import { useCallback, useEffect, useRef, useState } from 'react';

import { useChatEvents, type ProgressKind } from '@/lib/chat-live';
import { useStackFresh } from '@/lib/screen-fresh';

// Loads one part of a client's page (their workouts, progress or habits) and keeps it fresh: when the page shows
// (again after a screen on top of it), by the shared rule (lib/screen-fresh.ts: coming back to the app or the
// connection coming back loads when it is older than 30 seconds or news was missed), and a second after the client
// saves something of these kinds (a burst of news gives one reload). A reload never blanks what is on screen, and a
// failed one keeps it, so a reply being typed is never lost and the page doesn't jump. A newer load marks the older
// one dead, so an older answer never shows over a newer one.
export function useClientData<T>(
  clientId: string,
  load: (clientId: string) => Promise<T>,
  kinds: readonly ProgressKind[],
  // How a reload's answer joins what is on screen (for example older pages kept).
  merge?: (old: T | null, next: T) => T,
) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [news, setNews] = useState(0);
  const loads = useRef(0);

  const loadPart = useCallback(async () => {
    const id = ++loads.current;
    try {
      const next = await load(clientId);
      if (id !== loads.current) return true;
      setData((old) => (merge ? merge(old, next) : next));
      setFailed(false);
      return true;
    } catch {
      if (id === loads.current) setFailed(true);
      return false;
    }
  }, [clientId, load, merge]);

  const { reload: again, update } = useStackFresh(loadPart, { maxAge: 30, kinds: ['progress'], key: clientId });

  // Asked for something else (more workouts): it loads at once.
  const asked = useRef({ load, merge });
  useEffect(() => {
    if (asked.current.load === load && asked.current.merge === merge) return;
    asked.current = { load, merge };
    update();
  }, [load, merge, update]);

  // Reload once, a second after the last news of a burst.
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(update, 1000);
    return () => clearTimeout(timer);
  }, [news, update]);

  useChatEvents((event) => {
    if (event.type === 'progress' && event.client_id === clientId && kinds.includes(event.kind)) {
      setNews((n) => n + 1);
    }
  });

  return { data, setData, failed, again };
}
