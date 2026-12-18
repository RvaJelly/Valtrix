import { Platform, StyleSheet, type TextStyle } from 'react-native';

// Voltrix brand colours (see the brand kit README), plus the themes a trainer
// can pick in Settings. Voltrix Coach is orange on dark blue by default.

// `color` fills buttons and chips, with `on` as the text on top. Text, icons and
// links on the page use `ink`, which stays readable on that scheme's background.
export const ACCENTS = {
  orange: {
    label: 'coach.settings.accent.orange',
    color: '#FF5B14',
    pressed: '#E04A08',
    on: '#0E0E0F',
    ink: { dark: '#FF5B14', light: '#C2410C' },
  },
  blue: {
    label: 'coach.settings.accent.blue',
    color: '#2F80FF',
    pressed: '#1D66DB',
    on: '#0E0E0F',
    ink: { dark: '#5B9BFF', light: '#1D66DB' },
  },
  green: {
    label: 'coach.settings.accent.green',
    color: '#22C55E',
    pressed: '#16A34A',
    on: '#0E0E0F',
    ink: { dark: '#22C55E', light: '#15803D' },
  },
  teal: {
    label: 'coach.settings.accent.teal',
    color: '#14B8A6',
    pressed: '#0F9488',
    on: '#0E0E0F',
    ink: { dark: '#14B8A6', light: '#0F766E' },
  },
  purple: {
    label: 'coach.settings.accent.purple',
    color: '#8B5CF6',
    pressed: '#7340E8',
    on: '#0E0E0F',
    ink: { dark: '#A78BFA', light: '#7340E8' },
  },
  pink: {
    label: 'coach.settings.accent.pink',
    color: '#EC4899',
    pressed: '#D02F7E',
    on: '#0E0E0F',
    ink: { dark: '#F472B6', light: '#BE185D' },
  },
  red: {
    label: 'coach.settings.accent.red',
    color: '#EF4444',
    pressed: '#D42C2C',
    on: '#0E0E0F',
    ink: { dark: '#F87171', light: '#C52A2A' },
  },
  yellow: {
    label: 'coach.settings.accent.yellow',
    color: '#FACC15',
    pressed: '#E0B400',
    on: '#0E0E0F',
    ink: { dark: '#FACC15', light: '#8F5A05' },
  },
} as const;

export type AccentName = keyof typeof ACCENTS;
export type Scheme = 'dark' | 'light';

// The brand kit's fixed colours. They never follow the theme: the V in the logo is always Voltrix orange.
export const BRAND = {
  orange: '#FF5B14',
  iron: '#0E0E0F',
  navy: '#0A1630',
  white: '#FFFFFF',
  stone: '#8C8A86',
} as const;

type Base = {
  // The page.
  background: string;
  // Cards, grouped lists and hero cards.
  surface: string;
  // Opaque raised blocks: image placeholders, pressed rows on older screens.
  surfaceRaised: string;
  // Sheets, menus and the selected segment.
  surfaceHigh: string;
  // A see-through fill for secondary buttons, inputs, icon tiles, pressed rows and skeletons.
  tint: string;
  tintPressed: string;
  // Hairline dividers.
  border: string;
  borderStrong: string;
  // Ring and bar tracks.
  track: string;
  text: string;
  textSecondary: string;
  // Chevrons, quiet notes and disabled labels; never the only carrier of information. Placeholders
  // use textSecondary, so they stay readable on an input's fill.
  textTertiary: string;
  danger: string;
  success: string;
  warning: string;
  toast: string;
  onToast: string;
  scrim: string;
  // A CSS box shadow for floating layers only (sheets, toasts, menus, sticky bars).
  shadowFloating: string;
  // Fills for avatars without a photo (light: slate, stone, sage, clay and plum).
  monogram: readonly string[];
  // The person's own chat bubbles (the other person's use surface). Never the accent.
  bubble: string;
  onBubble: string;
};

// Dark fills are cool tones of the navy base, so a monogram never reads as a muddy blob.
const MONOGRAM_DARK = ['#1E2A45', '#26324D', '#2C3852', '#222D45', '#303B55'];
const MONOGRAM_LIGHT = ['#E9E6E1', '#E3E7EC', '#E2E8E3', '#EDE4DE', '#E8E3EA'];

// Coach: navy by default, and a warm light theme. Navy surfaces are navy mixed with 4, 7 and 10 % white.
const BASES: Record<Scheme, Base> = {
  dark: {
    background: '#0A1630',
    surface: '#141F38',
    surfaceRaised: '#1B263E',
    surfaceHigh: '#222D45',
    tint: 'rgba(255,255,255,0.08)',
    tintPressed: 'rgba(255,255,255,0.14)',
    border: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.16)',
    track: 'rgba(255,255,255,0.12)',
    text: '#FFFFFF',
    textSecondary: '#A7ABB4',
    textTertiary: '#8A909D',
    // Light enough for a red label on a tinted button inside a sheet (4.7:1 or better).
    danger: '#FF8A8A',
    success: '#3DD68C',
    warning: '#F5B83D',
    toast: '#222D45',
    onToast: '#FFFFFF',
    scrim: 'rgba(4,9,20,0.6)',
    shadowFloating: '0 12px 32px rgba(0,0,0,0.45)',
    monogram: MONOGRAM_DARK,
    bubble: '#26324D',
    onBubble: '#FFFFFF',
  },
  light: {
    background: '#F5F4F2',
    surface: '#FFFFFF',
    surfaceRaised: '#ECEBE8',
    surfaceHigh: '#FFFFFF',
    tint: 'rgba(14,14,15,0.05)',
    tintPressed: 'rgba(14,14,15,0.09)',
    border: '#E3E1DD',
    borderStrong: '#D3D0CB',
    track: 'rgba(14,14,15,0.08)',
    text: '#0E0E0F',
    textSecondary: '#64625E',
    textTertiary: '#6E6B67',
    danger: '#C42126',
    success: '#1F7A4D',
    warning: '#A15C07',
    toast: '#0E0E0F',
    onToast: '#FFFFFF',
    scrim: 'rgba(14,14,15,0.4)',
    shadowFloating: '0 8px 24px rgba(14,14,15,0.08), 0 1px 2px rgba(14,14,15,0.06)',
    monogram: MONOGRAM_LIGHT,
    bubble: '#0E0E0F',
    onBubble: '#FFFFFF',
  },
};

function palette(scheme: Scheme, accent: AccentName) {
  const a = ACCENTS[accent];
  return {
    ...BASES[scheme],
    accent: a.color as string,
    accentPressed: a.pressed as string,
    onAccent: a.on as string,
    accentText: a.ink[scheme] as string,
    scheme,
  };
}

export type Palette = ReturnType<typeof palette>;

// The live palette. Screens read it while rendering; ThemeProvider swaps its
// values and redraws the app when the trainer picks a new theme.
export const Colors: Palette = palette('dark', 'orange');

let version = 0;

export function applyTheme(scheme: Scheme, accent: AccentName) {
  Object.assign(Colors, palette(scheme, accent));
  version++;
}

// Like StyleSheet.create, but rebuilt for the current theme the first time it
// is read after a theme change.
export function themed<T extends StyleSheet.NamedStyles<T>>(make: () => T): T {
  let built: T | null = null;
  let builtFor = -1;
  return new Proxy({} as T, {
    get(_, key) {
      if (builtFor !== version) {
        built = StyleSheet.create(make());
        builtFor = version;
      }
      return built![key as keyof T];
    },
  });
}

// '#FF5B14' at 14 % → 'rgba(255, 91, 20, 0.14)', for tinted status pills.
export function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
}

// Moves `hex` toward `toward` by `amount` (0 to 1): a status colour deepened for small text on a light pill.
export function mix(hex: string, toward: string, amount: number): string {
  const parse = (h: string) => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h.trim());
    return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : null;
  };
  const a = parse(hex);
  const b = parse(toward);
  if (!a || !b) return hex;
  return `#${a
    .map((v, i) =>
      Math.round(v + (b[i] - v) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

// ---------- Type ----------

// The fonts in assets/fonts (see constants/fonts.ts). The weight lives in the family name, so
// never set fontWeight together with these. On the web each one falls back to the system font.
// i18n-ignore: a font stack, not language
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const family = (name: string) => (Platform.OS === 'web' ? `${name}, ${SANS}` : name);

// ---------- Scripts (design-worldwide §6.2) ----------

// Each language draws in the fonts of its script class, with that class's case, letter spacing and line height.
// i18n/locales.json `fonts` holds the same decisions, made by i18n/tools/fonts.mjs from the fonts' character maps and
// CLDR's letters; `fonts.mjs --check` and i18n/tests/fonts-app.test.mjs hold scriptInfo() to it.
export type ScriptClass =
  | 'latin'
  | 'cyrillic-greek'
  | 'armenian-georgian'
  | 'arabic'
  | 'nastaliq'
  | 'hebrew'
  | 'ethiopic'
  | 'indic'
  | 'thai-khmer-myanmar'
  | 'cjk';

// The bundled families, and 'system': the phone's or the browser's own font, which also draws, glyph by glyph,
// whatever a bundled font lacks.
export type FontId = 'chakra-petch' | 'inter' | 'noto-kufi-arabic' | 'noto-nastaliq-urdu' | 'system';

export type ScriptInfo = {
  locale: string;
  scriptClass: ScriptClass;
  // The family of display, largeTitle, title and stat, and of every other style.
  headingFont: FontId;
  bodyFont: FontId;
  // display, largeTitle, title and label in capitals.
  uppercase: boolean;
  // English's letter spacing; false: none, which joined and complex scripts need.
  letterSpacing: boolean;
  // Line heights are English's times this,
  lineHeight: number;
  // except in the styles whose ink needs more (taller glyphs than English's tight lines leave room for): their factor.
  lines?: Partial<Record<TypeName, number>>;
  // Marks reach above and below the line: on Android the font keeps its padding, so `tight` does not clip them.
  tall: boolean;
  // An average character's width as a share of the font size, for fitting words in a fixed width (§6.4).
  width: number;
  // The faces this language draws in that load only when a language needs them (constants/fonts.ts).
  faces: readonly FaceName[];
};

// The face names of the bundled families, by weight: the fontFamily names of assets/fonts (constants/fonts.ts) and of
// public/index.html. Inter has no bold here: its headings are SemiBold.
type FaceName = `${'ChakraPetch' | 'Inter' | 'NotoKufiArabic' | 'NotoNastaliqUrdu'}-${'Regular' | 'Medium' | 'SemiBold' | 'Bold'}`;
type Weight = 400 | 500 | 600 | 700;
const FACES: Record<Exclude<FontId, 'system'>, Partial<Record<Weight, FaceName>>> = {
  'chakra-petch': { 600: 'ChakraPetch-SemiBold', 700: 'ChakraPetch-Bold' },
  inter: { 400: 'Inter-Regular', 500: 'Inter-Medium', 600: 'Inter-SemiBold', 700: 'Inter-SemiBold' },
  'noto-kufi-arabic': { 600: 'NotoKufiArabic-SemiBold', 700: 'NotoKufiArabic-Bold' },
  'noto-nastaliq-urdu': { 400: 'NotoNastaliqUrdu-Regular', 500: 'NotoNastaliqUrdu-Regular', 600: 'NotoNastaliqUrdu-Bold', 700: 'NotoNastaliqUrdu-Bold' },
};
// Bundled with the app and loaded before the first screen (constants/fonts.ts FONT_FILES); the others load on demand.
const AT_START: readonly FontId[] = ['chakra-petch', 'inter'];

// The class of a script subtag (ISO 15924), and of each language whose code has none and is not written in Latin.
const CLASS_OF_SCRIPT: Record<string, ScriptClass> = {
  Latn: 'latin',
  Cyrl: 'cyrillic-greek',
  Grek: 'cyrillic-greek',
  Armn: 'armenian-georgian',
  Geor: 'armenian-georgian',
  Arab: 'arabic',
  Hebr: 'hebrew',
  Ethi: 'ethiopic',
  Deva: 'indic',
  Beng: 'indic',
  Guru: 'indic',
  Gujr: 'indic',
  Taml: 'indic',
  Telu: 'indic',
  Knda: 'indic',
  Mlym: 'indic',
  Orya: 'indic',
  Sinh: 'indic',
  Thai: 'thai-khmer-myanmar',
  Khmr: 'thai-khmer-myanmar',
  Mymr: 'thai-khmer-myanmar',
  Hans: 'cjk',
  Hant: 'cjk',
  Jpan: 'cjk',
  Kore: 'cjk',
};
const CLASS_OF_LANGUAGE: Record<string, ScriptClass> = {
  sr: 'cyrillic-greek',
  mk: 'cyrillic-greek',
  bg: 'cyrillic-greek',
  uk: 'cyrillic-greek',
  ru: 'cyrillic-greek',
  kk: 'cyrillic-greek',
  mn: 'cyrillic-greek',
  el: 'cyrillic-greek',
  hy: 'armenian-georgian',
  ka: 'armenian-georgian',
  ar: 'arabic',
  fa: 'arabic',
  ps: 'arabic',
  ckb: 'arabic',
  ur: 'nastaliq',
  he: 'hebrew',
  am: 'ethiopic',
  ti: 'ethiopic',
  hi: 'indic',
  bn: 'indic',
  pa: 'indic',
  gu: 'indic',
  mr: 'indic',
  ta: 'indic',
  te: 'indic',
  kn: 'indic',
  ml: 'indic',
  or: 'indic',
  si: 'indic',
  ne: 'indic',
  th: 'thai-khmer-myanmar',
  km: 'thai-khmer-myanmar',
  my: 'thai-khmer-myanmar',
  zh: 'cjk',
  ja: 'cjk',
  ko: 'cjk',
};

type ClassRules = Omit<ScriptInfo, 'locale' | 'scriptClass' | 'faces'>;
// The line heights keep every sample's ink inside its line box with a pixel to spare (e2e/suites/scripts.mjs). The
// headings' lines are tight in English, so taller glyphs need more there first: Armenian and Georgian in the system
// font, and Noto Kufi Arabic; Noto Nastaliq Urdu's bold reaches higher than its regular at the small sizes.
const HEADINGS = (factor: number): Partial<Record<TypeName, number>> => ({
  display: factor,
  largeTitle: factor,
  title: factor,
  stat: factor,
});
const CLASSES: Record<ScriptClass, ClassRules> = {
  latin: { headingFont: 'chakra-petch', bodyFont: 'inter', uppercase: true, letterSpacing: true, lineHeight: 1, tall: false, width: 0.62 },
  'cyrillic-greek': { headingFont: 'inter', bodyFont: 'inter', uppercase: true, letterSpacing: true, lineHeight: 1, tall: false, width: 0.64 },
  // Georgian's letters are about a tenth wider than Armenian's, which are as wide as Cyrillic (the harness's Noto
  // fonts); `hy` takes 0.64 below.
  'armenian-georgian': { headingFont: 'system', bodyFont: 'system', uppercase: true, letterSpacing: false, lineHeight: 1.1, lines: HEADINGS(1.25), tall: false, width: 0.7 },
  arabic: { headingFont: 'noto-kufi-arabic', bodyFont: 'system', uppercase: false, letterSpacing: false, lineHeight: 1.25, lines: HEADINGS(1.45), tall: false, width: 0.55 },
  nastaliq: { headingFont: 'noto-nastaliq-urdu', bodyFont: 'noto-nastaliq-urdu', uppercase: false, letterSpacing: false, lineHeight: 1.8, lines: { headline: 2.15, button: 2.25 }, tall: true, width: 0.6 },
  hebrew: { headingFont: 'system', bodyFont: 'system', uppercase: false, letterSpacing: false, lineHeight: 1.1, tall: false, width: 0.58 },
  ethiopic: { headingFont: 'system', bodyFont: 'system', uppercase: false, letterSpacing: false, lineHeight: 1.2, tall: false, width: 0.75 },
  indic: { headingFont: 'system', bodyFont: 'system', uppercase: false, letterSpacing: false, lineHeight: 1.35, tall: true, width: 0.7 },
  'thai-khmer-myanmar': { headingFont: 'system', bodyFont: 'system', uppercase: false, letterSpacing: false, lineHeight: 1.35, tall: true, width: 0.7 },
  cjk: { headingFont: 'system', bodyFont: 'system', uppercase: false, letterSpacing: false, lineHeight: 1.2, tall: false, width: 1 },
};

// What a language changes in its class's rules. Latin headings stay in Inter where Chakra Petch lacks the language's
// letters (locales.json `fonts`). No capitals in Turkish and Azerbaijani (the platform cannot upper-case i to İ by
// language), Irish (initial mutations), Greek (accents) and Georgian (it would switch to Mtavruli).
const LANGUAGE_RULES: Record<string, Partial<ClassRules>> = {
  ve: { headingFont: 'inter' },
  ha: { headingFont: 'inter' },
  ln: { headingFont: 'inter' },
  ak: { headingFont: 'inter' },
  tr: { uppercase: false },
  az: { uppercase: false },
  ga: { uppercase: false },
  el: { uppercase: false },
  ka: { uppercase: false },
  hy: { width: 0.64 },
  vi: { lineHeight: 1.1 },
  // Burmese digits reach below x1.6 of the timer's tight English line (PLAN M03c).
  my: { lineHeight: 1.6, lines: { timer: 1.7 } },
};

// A BCP 47 tag's class: its script subtag's, else its language's, else Latin. The pseudo-locales (en-XA, ar-XB,
// design-worldwide §11) are English text, so Latin.
function classOf(locale: string): ScriptClass {
  const [language, ...rest] = locale.split('-');
  if (rest.some((p) => /^X[AB]$/.test(p))) return 'latin';
  const script = rest.find((p) => /^[A-Z][a-z]{3}$/.test(p));
  const byScript = script ? CLASS_OF_SCRIPT[script] : undefined;
  // Urdu in Arabic script is written in the Nastaliq style.
  if (byScript === 'arabic' && CLASS_OF_LANGUAGE[language] === 'nastaliq') return 'nastaliq';
  return byScript ?? CLASS_OF_LANGUAGE[language] ?? 'latin';
}

let activeLocale = 'en';

// How a language's text draws: the active language's without an argument.
export function scriptInfo(locale: string = activeLocale): ScriptInfo {
  const scriptClass = classOf(locale);
  const [language, ...rest] = locale.split('-');
  const own = rest.some((p) => /^X[AB]$/.test(p)) ? undefined : (LANGUAGE_RULES[locale] ?? LANGUAGE_RULES[language]);
  const rules = { ...CLASSES[scriptClass], ...own };
  const faces = new Set<FaceName>();
  for (const id of [rules.headingFont, rules.bodyFont]) {
    if (id === 'system' || AT_START.includes(id)) continue;
    for (const face of Object.values(FACES[id])) faces.add(face);
  }
  return { locale, scriptClass, ...rules, faces: [...faces] };
}

// Faces that failed to load or took too long (constants/fonts.ts): their text draws in the system font instead.
const missingFaces = new Set<string>();
export function setFaceLoaded(face: string, loaded: boolean) {
  if (loaded) missingFaces.delete(face);
  else missingFaces.add(face);
}

export type FontRole = 'display' | 'displaySemi' | 'text' | 'textMedium' | 'textSemi';
const ROLE_WEIGHT: Record<FontRole, Weight> = { display: 700, displaySemi: 600, text: 400, textMedium: 500, textSemi: 600 };

// The system font's family names: Android names its medium weight, iOS takes the weight from fontWeight.
const ANDROID_SANS: TextStyle['fontFamily'] = 'sans-serif';
const ANDROID_MEDIUM: TextStyle['fontFamily'] = 'sans-serif-medium';
const IOS_SYSTEM: TextStyle['fontFamily'] = 'System';

// The phone's or the browser's own font at a weight. The weight goes with every family, 400 too, so a regular span
// inside heavier text (" (optional)" in a label) does not take its parent's weight. On Android a family that is not an
// app font is drawn at its nearest style, bold from 700 (ReactFontManager.getTypeface, TypefaceStyle.nearestStyle), so
// sans-serif-medium with 500 or 600 stays medium and sans-serif with 400 stays regular.
function systemFont(weight: Weight): TextStyle {
  const fontWeight = `${weight}` as TextStyle['fontWeight'];
  if (Platform.OS === 'android' && weight <= 500) return { fontFamily: weight === 500 ? ANDROID_MEDIUM : ANDROID_SANS, fontWeight };
  const name = Platform.OS === 'android' ? ANDROID_MEDIUM : Platform.OS === 'ios' ? IOS_SYSTEM : SANS;
  return { fontFamily: name, fontWeight };
}

// A font in a language: a heading's or the body's family at a weight, as the face's name (its weight is in the name),
// or as the system font and its weight.
function fontIn(info: ScriptInfo, heading: boolean, weight: Weight): TextStyle {
  const id = heading ? info.headingFont : info.bodyFont;
  const face = id === 'system' ? undefined : FACES[id][weight];
  return face && !missingFaces.has(face) ? { fontFamily: family(face) } : systemFont(weight);
}

// The font of a role in the active language (or `locale`'s), with its weight where the font is the system's: for a
// style that names a font itself rather than taking a Type style. `fontFamily: Fonts.textSemi` alone loses the weight
// where the language draws in the system font.
export function fontOf(role: FontRole, locale?: string): TextStyle {
  return fontIn(scriptInfo(locale), role === 'display' || role === 'displaySemi', ROLE_WEIGHT[role]);
}

function fontsFor(info: ScriptInfo): Record<FontRole, string> {
  const name = (heading: boolean, weight: Weight) => fontIn(info, heading, weight).fontFamily ?? SANS;
  return {
    display: name(true, 700),
    displaySemi: name(true, 600),
    text: name(false, 400),
    textMedium: name(false, 500),
    textSemi: name(false, 600),
  };
}

// The active language's font families (rebuilt by applyScript). Where the language draws in the system font, a
// family alone has no weight: see fontOf().
export const Fonts: Record<FontRole, string> = fontsFor(scriptInfo());

// Android adds space above and below the glyphs; without it buttons and pills centre truly.
const tight: TextStyle = Platform.OS === 'android' ? { includeFontPadding: false } : {};
// Tall scripts keep it, so their marks are not cut off.
const padded: TextStyle = Platform.OS === 'android' ? { includeFontPadding: true } : {};

export type TypeName =
  | 'display'
  | 'largeTitle'
  | 'title'
  | 'stat'
  | 'headline'
  | 'rowTitle'
  | 'body'
  | 'callout'
  | 'footnote'
  | 'label'
  | 'button'
  | 'tab'
  | 'timer';

// A style's size: from the headings' family (`heading`) or the body's, at a weight; its size, line height and letter
// spacing in English; capitals, tight lines on Android, tabular figures.
type Scale = { heading: boolean; weight: Weight; size: number; line: number; spacing: number; caps?: true; tight?: true; tabular?: true };

// English's type scale. Chakra Petch (display, largeTitle, title, stat) is for short uppercase words and static
// numbers only; everything else is Inter. Other languages change the fonts, the capitals, the letter spacing and the
// line heights (scriptInfo); the sizes stay.
const SCALE: Record<TypeName, Scale> = {
  display: { heading: true, weight: 700, size: 40, line: 46, spacing: 0.4, caps: true, tight: true },
  largeTitle: { heading: true, weight: 600, size: 28, line: 32, spacing: 0.3, caps: true, tight: true },
  title: { heading: true, weight: 600, size: 22, line: 26, spacing: 0.2, caps: true, tight: true },
  stat: { heading: true, weight: 600, size: 28, line: 32, spacing: 0, tight: true },
  headline: { heading: false, weight: 600, size: 17, line: 22, spacing: -0.2 },
  rowTitle: { heading: false, weight: 500, size: 16, line: 22, spacing: -0.1 },
  body: { heading: false, weight: 400, size: 16, line: 24, spacing: -0.1 },
  callout: { heading: false, weight: 400, size: 15, line: 21, spacing: -0.1 },
  footnote: { heading: false, weight: 400, size: 13, line: 18, spacing: 0 },
  label: { heading: false, weight: 600, size: 12, line: 16, spacing: 1, caps: true, tight: true },
  button: { heading: false, weight: 600, size: 16, line: 20, spacing: -0.1, tight: true },
  // 15 so g, p and y keep their descenders in the tab bar.
  tab: { heading: false, weight: 500, size: 11, line: 15, spacing: 0.1, tight: true },
  timer: { heading: false, weight: 600, size: 56, line: 60, spacing: -1, tabular: true },
};

const UPPERCASE: TextStyle = { textTransform: 'uppercase' };
const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };

// The type styles of a language (the active one's without an argument). In English, exactly the styles of the
// scale above.
export function typeFor(locale?: string): Record<TypeName, TextStyle> {
  const info = scriptInfo(locale);
  const out = {} as Record<TypeName, TextStyle>;
  for (const name of Object.keys(SCALE) as TypeName[]) {
    const s = SCALE[name];
    out[name] = {
      ...fontIn(info, s.heading, s.weight),
      fontSize: s.size,
      lineHeight: Math.round(s.line * (info.lines?.[name] ?? info.lineHeight)),
      letterSpacing: info.letterSpacing ? s.spacing : 0,
      ...(s.caps && info.uppercase ? UPPERCASE : null),
      ...(s.tabular ? TABULAR : null),
      ...(s.tight ? (info.tall ? padded : tight) : null),
    };
  }
  return out;
}

// The active language's type styles (rebuilt by applyScript).
export const Type: Record<TypeName, TextStyle> = typeFor();

// The width of an average character of a style, as a share of its font size: the class's factor, times 1.2 for the
// spaced capitals of display, largeTitle, title and label where the language keeps capitals (§6.4).
export function charWidth(variant?: TypeName, locale?: string): number {
  const info = scriptInfo(locale);
  const caps = variant !== undefined && SCALE[variant].caps === true && info.uppercase;
  return caps ? info.width * 1.2 : info.width;
}

// Makes a language's type the app's: rebuilds Type and Fonts in place and redraws the themed() sheets, as
// applyTheme does for Colors. The language provider calls it at the start and before each switch, after loading the
// language's faces (constants/fonts.ts).
export function applyScript(locale: string) {
  activeLocale = locale;
  Object.assign(Fonts, fontsFor(scriptInfo(locale)));
  Object.assign(Type, typeFor(locale));
  version++;
}

// Times and counts that change in place (session times, kcal) keep their width.
export const Tabular: TextStyle = { fontVariant: ['tabular-nums'] };

// ---------- Space and shape ----------

// 4-pt grid, 8-pt rhythm.
export const Spacing = {
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
  // The premium rhythm. Prefer these names in new code.
  tight: 12, // between items in a card, section label to content
  gutter: 20, // page side padding on phones, card padding
  section: 32, // between sections on a page
  hero: 48, // empty-state padding, welcome blocks
} as const;

export const Layout = {
  rowHeight: 64, // list row with a 40-44 avatar
  rowHeightCompact: 56, // text-only row
  touch: 44, // minimum hit area (use hitSlop when the visible control is smaller)
  maxClient: 640, // client screens on a wide window
  maxCoach: 720, // coach screens on a wide window
  maxCoachWide: 1080, // a client's page, two columns on a wide window
  maxWelcome: 480, // welcome, sign-in and sign-up column
  maxForm: 560,
  sidebar: 232, // tab sidebar width at 1024 px and wider
  wide: 1024, // the breakpoint for the sidebar
} as const;

export const Radius = {
  small: 8, // tags, skeleton text bars, small thumbnails
  medium: 12, // buttons, inputs, icon tiles, thumbnails, notices, toasts
  large: 16, // cards, hero cards and grouped lists: one radius for everything stacked on a page
  xl: 24, // sheets (top corners)
  pill: 999, // chips, status pills, badges
} as const;
