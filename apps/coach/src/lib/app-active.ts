import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useChat, useChatEvents } from '@/lib/chat-live';
import { AWAY_MS, FreshRule, missedAll, steadyNow } from '@/lib/fresh-rule';

// When a screen or a provider loads its data again (the same file in Voltrix and Voltrix Coach). The rule itself is
// in lib/fresh-rule.ts:
//
// - It loads when the screen comes into view, when the app comes back to the front (or, on the web, the window is
//   clicked on again) while it shows, and when the live connection comes back, but only when its data is older than
//   maxAge seconds, or live updates are down (then every chance loads, as before).
// - Missed news: when the live connection comes back with news that was sent meanwhile (chat-live's 'reconnected'
//   event), it loads unless a load that started after that news already succeeded. Hidden screens load too, unless
//   whileHidden is 'later' (then the next time they show).
// - reload() always loads now: pull to refresh, Try again, a live update. update() loads now when the screen shows,
//   else the next time it shows.
//
// To adopt it, a screen drops its own focus, AppState and 'reconnected' loads (they would load twice). load answers
// false, or throws, when it failed, so the next chance tries again; anything else counts as loaded.

export type FreshOptions = {
  // Seconds a load stays fresh. Default 30.
  maxAge?: number;
  // Only news of these kinds of inbox message makes it load (null: any, the default). Leave a kind out only when
  // nothing it says can change this data.
  kinds?: readonly string[] | null;
  // Whose data it is. null: nothing to load (signed out). A new key means a new account: the data counts as gone
  // and loads at once.
  key?: string | null;
  // Screens only: what missed news does to a screen that doesn't show. 'now' (default): it loads; 'later': it loads
  // the next time it shows.
  whileHidden?: 'now' | 'later';
};

export type Fresh = {
  // Loads now. Answers whether the load succeeded.
  reload: () => Promise<boolean>;
  // Something changed: loads now when it shows, else the next time it shows.
  update: () => void;
  // Something changed: loads the next time it shows (or the app comes back).
  stale: () => void;
};

type Load = () => unknown;

function useFreshCore(load: Load, options: FreshOptions, screen: boolean) {
  const { maxAge = 30, kinds = null, key, whileHidden = 'now' } = options;
  const enabled = key !== null;
  const [rule] = useState(() => new FreshRule(maxAge, kinds));
  const latest = useRef(load);
  const { live } = useChat();
  const liveNow = useRef(live);
  // Providers always count as showing; screens while focused.
  const shown = useRef(!screen);
  const on = useRef(enabled);

  useLayoutEffect(() => {
    latest.current = load;
    liveNow.current = live;
    on.current = enabled;
    rule.configure(maxAge, kinds);
  });

  const reload = useCallback(async () => {
    const startedAt = rule.started(steadyNow());
    let ok = false;
    try {
      ok = (await latest.current()) !== false;
    } catch {
      ok = false;
    }
    rule.finished(startedAt, ok);
    return ok;
  }, [rule]);

  // A chance to load: it loads only when the rule says so. trustLive false: the live connection may be gone
  // without anyone knowing yet.
  const chance = useCallback(
    (trustLive = true) => {
      if (on.current && shown.current && rule.due(steadyNow(), liveNow.current && trustLive)) reload();
    },
    [rule, reload],
  );

  const stale = useCallback(() => rule.stale(steadyNow()), [rule]);
  const update = useCallback(() => {
    if (!on.current) return;
    if (shown.current) reload();
    else rule.stale(steadyNow());
  }, [rule, reload]);

  // A new account (or the first one): its data loads at once (a screen, when it shows).
  useEffect(() => {
    rule.reset(steadyNow());
    if (enabled && shown.current) reload();
  }, [rule, reload, key, enabled]);

  // The app comes back to the front (and for screens on the web, the window is clicked on again). Back after
  // AWAY_MS or more, live updates count as down.
  useEffect(() => {
    let leftAt: number | null = null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt ??= steadyNow();
      if (state !== 'active') return;
      const away = leftAt === null ? 0 : steadyNow() - leftAt;
      leftAt = null;
      chance(away < AWAY_MS);
    });
    const onFocus = () => chance();
    const web = screen && Platform.OS === 'web' && typeof window !== 'undefined';
    if (web) window.addEventListener('focus', onFocus);
    return () => {
      sub.remove();
      if (web) window.removeEventListener('focus', onFocus);
    };
  }, [chance, screen]);

  // The live connection came back (or connected) with nothing missed: only data older than maxAge loads.
  useEffect(() => {
    if (live) chance();
  }, [live, chance]);

  // News that was missed while the live connection was down.
  useChatEvents((event) => {
    if (event.type !== 'reconnected' || !on.current) return;
    const due = rule.missed(event.missed ?? missedAll(steadyNow()));
    if (due && (shown.current || whileHidden === 'now')) reload();
  });

  return { fresh: { reload, update, stale } as Fresh, shownRef: shown, chance };
}

// For a screen: loads when it first shows, then by the rules above.
export function useFreshScreen(load: Load, options: FreshOptions = {}): Fresh {
  const { fresh, shownRef, chance } = useFreshCore(load, options, true);
  useFocusEffect(
    useCallback(() => {
      shownRef.current = true;
      chance();
      return () => {
        shownRef.current = false;
      };
    }, [shownRef, chance]),
  );
  return fresh;
}

// For a provider (no screen): loads at once, then by the rules above.
export function useFresh(load: Load, options: FreshOptions = {}): Fresh {
  return useFreshCore(load, options, false).fresh;
}
