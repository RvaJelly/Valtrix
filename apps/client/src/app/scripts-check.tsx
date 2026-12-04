import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { loadScriptFonts } from '@/constants/fonts';
import { Colors, Spacing, Type, scriptInfo, typeFor, type TypeName } from '@/constants/theme';
import { langProps } from '@/i18n';

// Test builds only (design-worldwide §6.3, EXPO_PUBLIC_I18N_PSEUDO=1): every script class of §6.2 in its heading and
// body styles, each language's text in its own fonts, capitals, letter spacing and line heights (theme.ts typeFor),
// whatever language the app shows. The sweeps (e2e/suites/scripts.mjs) check that each draws in its intended font
// without being cut off; the phone check (Appendix B) looks at it on real phones. Elsewhere it renders nothing.
//
// Each language's sample is a word in its own script, written as code points so the page carries no text of its own:
// the heading sample in display, largeTitle, title, stat and label; the body sample in the other styles but timer,
// which draws only a time: there the ten digits, "0123456789" on one line, once in each set of digits the language
// shows unless the person chooses others (`digits`, Latin when left out: CLDR's default numbering system at the
// language's likely region and at each other region, as the format packs give it, DESIGN 4.1). Arabic shows
// Arabic-Indic digits at its likely region EG and in most Arab countries, Latin elsewhere (AE, DZ, LY, MA, TN, and a
// region with no Arabic locale of its own); Urdu Latin at PK, Extended Arabic-Indic at IN. A language that only adds
// digits no other sample shows has a timer row alone: Bengali (bn), and Devanagari in Marathi (mr, as Nepali). The
// others draw theirs in a sample of the same class and fonts: Sorani (ckb) as Arabic, Persian (fa) as Pashto.

// Each numbering system's digit zero (CLDR numberingSystems): the timer's sample is its ten digits.
const ZERO = { latn: 0x30, arab: 0x660, arabext: 0x6f0, beng: 0x9e6, deva: 0x966, mymr: 0x1040 } as const;
type Digits = keyof typeof ZERO;

type Sample = { code: string; heading?: readonly number[]; body?: readonly number[]; digits?: readonly Digits[] };
const LATIN: readonly Digits[] = ['latn'];

const SAMPLES: readonly Sample[] = [
  // Voltrix · Hamburgefonstiv
  { code: 'en', heading: [0x56, 0x6f, 0x6c, 0x74, 0x72, 0x69, 0x78], body: [0x48, 0x61, 0x6d, 0x62, 0x75, 0x72, 0x67, 0x65, 0x66, 0x6f, 0x6e, 0x73, 0x74, 0x69, 0x76] },
  // Ƙarfi · Ɗaukaka
  { code: 'ha', heading: [0x198, 0x61, 0x72, 0x66, 0x69], body: [0x18a, 0x61, 0x75, 0x6b, 0x61, 0x6b, 0x61] },
  // Việt · Người
  { code: 'vi', heading: [0x56, 0x69, 0x1ec7, 0x74], body: [0x4e, 0x67, 0x1b0, 0x1edd, 0x69] },
  // Iğdır · İstanbul
  { code: 'tr', heading: [0x49, 0x11f, 0x64, 0x131, 0x72], body: [0x130, 0x73, 0x74, 0x61, 0x6e, 0x62, 0x75, 0x6c] },
  // Тренировка · Щёлкнуть
  { code: 'ru', heading: [0x422, 0x440, 0x435, 0x43d, 0x438, 0x440, 0x43e, 0x432, 0x43a, 0x430], body: [0x429, 0x451, 0x43b, 0x43a, 0x43d, 0x443, 0x442, 0x44c] },
  // Προπόνηση · Ελληνικά
  { code: 'el', heading: [0x3a0, 0x3c1, 0x3bf, 0x3c0, 0x3cc, 0x3bd, 0x3b7, 0x3c3, 0x3b7], body: [0x395, 0x3bb, 0x3bb, 0x3b7, 0x3bd, 0x3b9, 0x3ba, 0x3ac] },
  // Հայերեն · Մարզում
  { code: 'hy', heading: [0x540, 0x561, 0x575, 0x565, 0x580, 0x565, 0x576], body: [0x544, 0x561, 0x580, 0x566, 0x578, 0x582, 0x574] },
  // ქართული · ვარჯიში
  { code: 'ka', heading: [0x10e5, 0x10d0, 0x10e0, 0x10d7, 0x10e3, 0x10da, 0x10d8], body: [0x10d5, 0x10d0, 0x10e0, 0x10ef, 0x10d8, 0x10e8, 0x10d8] },
  // العربية · تمرين
  { code: 'ar', heading: [0x627, 0x644, 0x639, 0x631, 0x628, 0x64a, 0x629], body: [0x62a, 0x645, 0x631, 0x64a, 0x646], digits: ['arab', 'latn'] },
  // پښتو · ځواک
  { code: 'ps', heading: [0x67e, 0x69a, 0x62a, 0x648], body: [0x681, 0x648, 0x627, 0x6a9], digits: ['arabext'] },
  // اردو · نستعلیق
  { code: 'ur', heading: [0x627, 0x631, 0x62f, 0x648], body: [0x646, 0x633, 0x62a, 0x639, 0x644, 0x6cc, 0x642], digits: ['latn', 'arabext'] },
  // עברית · אימון
  { code: 'he', heading: [0x5e2, 0x5d1, 0x5e8, 0x5d9, 0x5ea], body: [0x5d0, 0x5d9, 0x5de, 0x5d5, 0x5df] },
  // አማርኛ · ልምምድ
  { code: 'am', heading: [0x12a0, 0x121b, 0x122d, 0x129b], body: [0x120d, 0x121d, 0x121d, 0x12f5] },
  // हिन्दी · क्षत्रिय
  { code: 'hi', heading: [0x939, 0x93f, 0x928, 0x94d, 0x926, 0x940], body: [0x915, 0x94d, 0x937, 0x924, 0x94d, 0x930, 0x93f, 0x92f] },
  // ০১২৩৪৫৬৭৮৯ (Bengali digits only)
  { code: 'bn', digits: ['beng'] },
  // ०१२३४५६७८९ (Devanagari digits only)
  { code: 'mr', digits: ['deva'] },
  // தமிழ் · பயிற்சி
  { code: 'ta', heading: [0xba4, 0xbae, 0xbbf, 0xbb4, 0xbcd], body: [0xbaa, 0xbaf, 0xbbf, 0xbb1, 0xbcd, 0xb9a, 0xbbf] },
  // ไทย · ฝึกซ้อม
  { code: 'th', heading: [0xe44, 0xe17, 0xe22], body: [0xe1d, 0xe36, 0xe01, 0xe0b, 0xe49, 0xe2d, 0xe21] },
  // ខ្មែរ · ហាត់ប្រាណ
  { code: 'km', heading: [0x1781, 0x17d2, 0x1798, 0x17c2, 0x179a], body: [0x17a0, 0x17b6, 0x178f, 0x17cb, 0x1794, 0x17d2, 0x179a, 0x17b6, 0x178e] },
  // မြန်မာ · လေ့ကျင့်ခန်း
  { code: 'my', heading: [0x1019, 0x103c, 0x1014, 0x103a, 0x1019, 0x102c], body: [0x101c, 0x1031, 0x1037, 0x1000, 0x103b, 0x1004, 0x1037, 0x103a, 0x1001, 0x1014, 0x103a, 0x1038], digits: ['mymr'] },
  // 训练 · 简体中文
  { code: 'zh-Hans', heading: [0x8bad, 0x7ec3], body: [0x7b80, 0x4f53, 0x4e2d, 0x6587] },
  // 訓練 · 繁體中文
  { code: 'zh-Hant', heading: [0x8a13, 0x7df4], body: [0x7e41, 0x9ad4, 0x4e2d, 0x6587] },
  // 日本語 · トレーニング
  { code: 'ja', heading: [0x65e5, 0x672c, 0x8a9e], body: [0x30c8, 0x30ec, 0x30fc, 0x30cb, 0x30f3, 0x30b0] },
  // 한국어 · 운동
  { code: 'ko', heading: [0xd55c, 0xad6d, 0xc5b4], body: [0xc6b4, 0xb3d9] },
];

// The styles that draw the heading sample (the headings' family, and the label's capitals), and the body sample.
const HEADING_STYLES: readonly TypeName[] = ['display', 'largeTitle', 'title', 'stat', 'label'];
const BODY_STYLES: readonly TypeName[] = ['headline', 'rowTitle', 'body', 'callout', 'footnote', 'button', 'tab'];

const text = (points: readonly number[]) => String.fromCodePoint(...points);
// The timer's sample in a set of digits: its ten digits.
const digitsOf = (digits: Digits) => Array.from({ length: 10 }, (_, d) => ZERO[digits] + d);

// The languages whose faces load only when needed (constants/fonts.ts), loaded before the page draws.
const ON_DEMAND = SAMPLES.map((s) => s.code).filter((code) => scriptInfo(code).faces.length > 0);

const TEST_BUILD = process.env.EXPO_PUBLIC_I18N_PSEUDO === '1';

export default function ScriptsCheck() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!TEST_BUILD) return;
    let live = true;
    Promise.all(ON_DEMAND.map((code) => loadScriptFonts(code))).finally(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!TEST_BUILD || !ready) return null;
  return (
    <ScrollView
      testID="scripts-check"
      style={{ flex: 1, backgroundColor: Colors.background }}
      contentContainerStyle={{ padding: Spacing.gutter, gap: Spacing.section }}>
      {SAMPLES.map((sample) => {
        const type = typeFor(sample.code);
        const row = (styles: readonly TypeName[], points: readonly number[] | undefined) =>
          points
            ? styles.map((style) => (
                <Text
                  key={style}
                  testID={`scripts-${sample.code}-${style}`}
                  {...langProps(sample.code)}
                  style={[type[style], { color: Colors.text }]}>
                  {text(points)}
                </Text>
              ))
            : null;
        // A timer row for each set of digits, its test id ending in the numbering system.
        const timers = (sample.digits ?? LATIN).map((digits) => (
          <Text
            key={`timer-${digits}`}
            testID={`scripts-${sample.code}-timer-${digits}`}
            {...langProps(sample.code)}
            style={[type.timer, { color: Colors.text }]}>
            {text(digitsOf(digits))}
          </Text>
        ));
        return (
          <View key={sample.code} testID={`scripts-${sample.code}`} style={{ gap: Spacing.two }}>
            <Text style={[Type.footnote, { color: Colors.textSecondary }]}>{sample.code}</Text>
            {row(HEADING_STYLES, sample.heading)}
            {row(BODY_STYLES, sample.body)}
            {timers}
          </View>
        );
      })}
    </ScrollView>
  );
}
