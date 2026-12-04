import * as Font from 'expo-font';

import { scriptInfo, setFaceLoaded } from '@/constants/theme';

// The font files bundled in assets/fonts (SIL Open Font License; their sources and hashes are in SOURCES.md next to
// them). The keys are the fonts' PostScript names and become the fontFamily names on every platform.
export const FONT_FILES = {
  'ChakraPetch-SemiBold': require('@/assets/fonts/ChakraPetch-SemiBold.ttf'),
  'ChakraPetch-Bold': require('@/assets/fonts/ChakraPetch-Bold.ttf'),
  'Inter-Regular': require('@/assets/fonts/Inter-Regular.ttf'),
  'Inter-Medium': require('@/assets/fonts/Inter-Medium.ttf'),
  'Inter-SemiBold': require('@/assets/fonts/Inter-SemiBold.ttf'),
};

// The faces only some languages draw in (design-worldwide §6.3): Noto Kufi Arabic for Arabic, Persian, Pashto and
// Sorani headings, Noto Nastaliq Urdu for Urdu. They load when a language needs them (scriptInfo().faces).
export const SCRIPT_FONT_FILES: Record<string, number> = {
  'NotoKufiArabic-SemiBold': require('@/assets/fonts/NotoKufiArabic-SemiBold.ttf'),
  'NotoKufiArabic-Bold': require('@/assets/fonts/NotoKufiArabic-Bold.ttf'),
  'NotoNastaliqUrdu-Regular': require('@/assets/fonts/NotoNastaliqUrdu-Regular.ttf'),
  'NotoNastaliqUrdu-Bold': require('@/assets/fonts/NotoNastaliqUrdu-Bold.ttf'),
};

// As long as the start waits for the bundled fonts (app/_layout.tsx).
const WAIT_MS = 3000;

// Loads the faces a language draws in that are not loaded yet, before the language shows: at the start before the
// splash hides, and before a switch (i18n/provider.tsx). A face that fails, or takes more than 3 seconds, draws in the
// system font (theme.ts setFaceLoaded) until the next change of language after it arrives; the language shows either
// way. true: every face is in.
export async function loadScriptFonts(locale: string): Promise<boolean> {
  const missing = scriptInfo(locale).faces.filter((face) => !Font.isLoaded(face) && SCRIPT_FONT_FILES[face]);
  if (!missing.length) return true;
  const files = Object.fromEntries(missing.map((face) => [face, SCRIPT_FONT_FILES[face]]));
  const loading = Font.loadAsync(files).then(
    () => true,
    () => false,
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), WAIT_MS);
  });
  const loaded = await Promise.race([loading, late]);
  clearTimeout(timer);
  for (const face of missing) setFaceLoaded(face, loaded);
  if (!loaded) {
    loading.then((arrived) => {
      if (arrived) for (const face of missing) setFaceLoaded(face, true);
    });
  }
  return loaded;
}
