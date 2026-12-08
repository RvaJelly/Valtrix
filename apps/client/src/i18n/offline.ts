// The web app's offline page in the reader's language (design-worldwide §9.1). The provider calls this after every
// language load. On the web, offline.web.ts posts the page's three texts, lang and dir to the service worker
// (public/sw.js), which keeps them for when the network is gone. Phones have no service worker and no offline page,
// so here it does nothing. The same file in both apps.
import type { Dir } from './runtime';

export function offlinePage(locale: string, dir: Dir): void {
  void locale;
  void dir;
}
