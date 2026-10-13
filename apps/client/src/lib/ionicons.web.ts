// The app's icons on the web (ionicons.ts is the phones'; the same file in Voltrix and Voltrix Coach). Each icon is a
// letter of the Ionicons font, so icons stay blank until the browser has that file (about 210 KB to download). The
// browser used to ask for it only once the first icon was drawn, after the sign-in check, so on a slow connection the
// words came first and the icons a moment later. Asking for it as soon as the app's script starts lets it arrive
// alongside the sign-in check, in time for the first screen.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Asset } from 'expo-asset';

function preloadIconFont() {
  try {
    if (typeof document === 'undefined') return;
    // The address expo-font gives the font when the first icon loads it, so the browser uses this download.
    const source = Ionicons.font.ionicons;
    const uri = typeof source === 'string' ? source : Asset.fromModule(source).uri;
    if (!uri) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.crossOrigin = 'anonymous';
    link.href = uri;
    document.head.appendChild(link);
  } catch {
    // Nothing is lost: the font then loads as before, when the first icon is drawn.
  }
}

preloadIconFont();

export { Ionicons };
