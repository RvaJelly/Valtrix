import { useNavigationContainerRef } from 'expo-router';
import { useEffect, useLayoutEffect, useRef } from 'react';

// Where the person goes while a tab that keeps its data waits in the background (Home, Plan). The live
// connection says what other people change (a trainer books a session, answers a request); what the person
// changes on this phone somewhere else in the app (asks for a time, posts a story, logs a workout, blocks
// someone) it doesn't always. So each such tab lists the places that can't change what it shows, and opening any
// other place, a new screen nobody listed included, makes it load again the next time it shows (lib/app-active.ts,
// stale()).

type NavState = { index?: number; routes: { name: string; state?: NavState }[] } | undefined;

// The place open now, as its route names under the signed-in part of the app: '(tabs)/chats', 'chat/[id]',
// 'settings/units', 'owner/index'. Outside it (the Terms, a hold, signing in): its route names from the top.
export function openPlace(state: NavState): string {
  const names: string[] = [];
  let s = state;
  while (s?.routes?.length) {
    const route = s.routes[s.index ?? s.routes.length - 1];
    if (!route) break;
    names.push(route.name);
    s = route.state;
  }
  const app = names.lastIndexOf('(app)');
  return (app >= 0 ? names.slice(app + 1) : names).join('/');
}

// Calls onVisit with each place the person opens, except `here` (the tab itself).
export function useVisits(here: string, onVisit: (place: string) => void) {
  const navigation = useNavigationContainerRef();
  const latest = useRef(onVisit);
  useLayoutEffect(() => {
    latest.current = onVisit;
  });
  useEffect(
    () =>
      navigation.addListener('state', (event) => {
        const state = (event.data as { state?: NavState } | undefined)?.state ?? navigation.getRootState?.();
        const place = openPlace(state as NavState);
        if (place !== here) latest.current(place);
      }),
    [navigation, here],
  );
}
