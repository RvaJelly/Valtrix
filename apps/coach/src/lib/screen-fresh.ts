import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { useFreshScreen, type Fresh, type FreshOptions } from '@/lib/app-active';

// When Voltrix Coach's screens load again, on top of the shared rule (lib/app-active.ts: on showing, on coming back
// to the app and on reconnecting, only when the data is older than its limit or something was missed):
//
// - What the trainer changes by hand always shows. A screen opened on top (booking a session, adding a client, a
//   client's page) can change what any screen under it shows, so once one has covered them, the tabs and the
//   screens under it load again when they show (as they did every time before). A change made in a tab's own
//   sheet (answering a request on the Calendar, restoring a client) does the same for the other tabs.
// - Tabs: switching between them loads only what is older than its limit. News for a tab that doesn't show waits
//   until it shows (whileHidden 'later').
// - Screens above the tabs: unchanged on showing; coming back to the app or the live connection coming back loads
//   only by the rule.

// The tabs' stale(), so a change can mark the others.
const tabs = new Set<() => void>();

function markTabs(except?: () => void) {
  for (const stale of tabs) if (stale !== except) stale();
}

// For the tabs layout: another screen covered the tabs (or the app left them), so the trainer may change anything
// they show. Each tab loads again the next time it shows.
export function useTabsCovered() {
  useFocusEffect(useCallback(() => () => markTabs(), []));
}

export type TabFresh = Fresh & {
  // The trainer changed something in this tab: it loads now, and the other tabs the next time they show.
  changed: () => Promise<boolean>;
  // The trainer changed something here that only the other tabs show (they load the next time they show).
  changedElsewhere: () => void;
};

// For a tab.
export function useTabFresh(load: () => unknown, options: FreshOptions = {}): TabFresh {
  const fresh = useFreshScreen(load, { whileHidden: 'later', ...options });
  const { stale, reload } = fresh;
  useEffect(() => {
    tabs.add(stale);
    return () => {
      tabs.delete(stale);
    };
  }, [stale]);
  const changed = useCallback(() => {
    markTabs(stale);
    return reload();
  }, [stale, reload]);
  const changedElsewhere = useCallback(() => markTabs(stale), [stale]);
  return { ...fresh, changed, changedElsewhere };
}

// For a screen above the tabs: it loads each time it shows again after a screen on top of it (where the trainer may
// have changed what it shows), as before; coming back to the app and reconnecting follow the rule.
export function useStackFresh(load: () => unknown, options: FreshOptions = {}): Fresh {
  const fresh = useFreshScreen(load, { whileHidden: 'later', ...options });
  const { stale } = fresh;
  useFocusEffect(useCallback(() => () => stale(), [stale]));
  return fresh;
}
