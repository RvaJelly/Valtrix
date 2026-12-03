import { scriptInfo } from '@/constants/theme';

// On the web the fonts come from public/fonts as WOFF2 files declared in public/index.html, with font-display: swap:
// the Latin ones preloaded, the others (Latin Extended, Cyrillic, Greek, Vietnamese, Noto Kufi Arabic, Noto Nastaliq
// Urdu) by their unicode-range, downloaded only when a page draws their letters. Nothing waits for them here.
export const FONT_FILES = {};
export const SCRIPT_FONT_FILES: Record<string, number> = {};

// As long as the phones wait (constants/fonts.ts).
const WAIT_MS = 3000;

// Asks the browser for the faces a language draws in before the language shows (i18n/provider.tsx), so its first
// screen does not draw in the system font and then swap. A face that fails, or takes more than 3 seconds, leaves the
// text in the system font behind it in the declaration until it arrives; the language shows either way. true: every
// face is in.
export async function loadScriptFonts(locale: string): Promise<boolean> {
  const faces = scriptInfo(locale).faces;
  if (!faces.length || typeof document === 'undefined' || !document.fonts) return true;
  // A face is fetched only for the letters of its unicode-range: ask with one of them (Arabic alef).
  const letter = String.fromCharCode(0x627);
  const size = '16px';
  const loading = Promise.all(faces.map((face) => document.fonts.load(`${size} ${face}`, letter))).then(
    (found) => found.every((list) => list.length > 0),
    () => false,
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), WAIT_MS);
  });
  const loaded = await Promise.race([loading, late]);
  clearTimeout(timer);
  return loaded;
}
