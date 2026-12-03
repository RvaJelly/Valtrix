// The web app's offline page in the reader's language (design-worldwide §9.1). The provider calls this after every
// language load. W1 makes it post the page's three texts, lang and dir to the service worker (sw.js), which keeps
// them for when the network is gone; until then it does nothing, and the offline page stays English. The same file in
// both apps.
import type { Dir } from './runtime';

export function offlinePage(locale: string, dir: Dir): void {
  void locale;
  void dir;
}
