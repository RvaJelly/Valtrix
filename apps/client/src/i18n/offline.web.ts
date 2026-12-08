// The web app's offline page in the reader's language (design-worldwide §9.1). The provider calls this after every
// language load: the page's heading, sentence and button in the language now on screen, its code and its direction go
// to the service worker (public/sw.js), which keeps them in Cache Storage and shows them when the app is opened with
// no connection. Words only, nothing about the person. Until the worker has them, the page is English. The same file
// in both apps.
import { APP } from '@/lib/push-app';

import { t, type Dir } from './runtime';

type Words = { type: 'offline-page'; lang: string; dir: Dir; title: string; body: string; button: string };

// Only the newest language counts: a load that finishes while the worker is still starting replaces the one before.
let latest: Words | null = null;
let waiting = false;

export function offlinePage(locale: string, dir: Dir): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  latest = {
    type: 'offline-page',
    lang: locale,
    dir,
    title: t.plain('shared.offline.title'),
    body: t.plain('shared.offline.body', { app: APP }),
    button: t.plain('shared.offline.button'),
  };
  if (waiting) return;
  waiting = true;
  navigator.serviceWorker.ready.then(
    (registration) => {
      waiting = false;
      if (latest) registration.active?.postMessage(latest);
    },
    () => {
      waiting = false;
    },
  );
}
