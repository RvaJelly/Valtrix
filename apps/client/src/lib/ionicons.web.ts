// The app's icons on the web (ionicons.ts is the phones'; the same file in Voltrix and Voltrix Coach). Each icon is a
// letter of the Ionicons font (about 210 KB to download). The browser used to ask for it only once the first icon was
// put on screen, after the sign-in check, and icons stayed blank until it had arrived, so on a slow connection the
// words came first and the icons a moment later. Now the font is asked for as soon as the app's script starts, so it
// arrives alongside the sign-in check and the icons show with the first screen.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Asset } from 'expo-asset';

function startIconFont() {
  if (typeof document === 'undefined') return;
  try {
    // Ask the browser for the font file now, at the address expo-font uses for it, so its own request finds it on the
    // way. Safari needs this: there expo-font only declares the font, and Safari would wait for the first icon.
    const source = Ionicons.font.ionicons;
    const uri = typeof source === 'string' ? source : Asset.fromModule(source).uri;
    if (uri) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'font';
      link.crossOrigin = 'anonymous';
      link.href = uri;
      document.head.appendChild(link);
    }
    // Declare the font to the page now too. Every icon then draws its letter straight away, and it shows the moment
    // the font is in. Before, the first icons waited for this step, which came only after they were on screen.
    Ionicons.loadFont().catch(() => {});
  } catch {
    // Nothing is lost: the font then loads as before, when the first icon is drawn.
  }
}

startIconFont();

export { Ionicons };
