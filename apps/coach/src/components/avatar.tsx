import { Image } from 'expo-image';
import { View } from 'react-native';

import { Text, textTools, useBlockLanguage } from '@/components/ui';
import { Colors, fontOf } from '@/constants/theme';
import { t } from '@/i18n';

// The first letter of the first two parts of a name (design-worldwide 4.11): whole graphemes, so an emoji or a letter
// with its marks stays whole, in capitals only where the capital is still one grapheme ("ß" stays "ß").
export function initialsOf(name: string | null | undefined) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const text = textTools();
  const initial = (part: string | undefined) => {
    if (!part) return '';
    const first = text.first(part);
    const upper = first.toUpperCase();
    return text.count(upper) === 1 ? upper : first;
  };
  return initial(parts[0]) + initial(parts[1]) || 'V'; // i18n-ignore: Voltrix's V, for someone with no name
}

// The same person always gets the same calm fill: slate, stone, sage, clay or plum.
function monogramFill(name: string | null | undefined) {
  let sum = 0;
  for (const ch of name ?? '') sum += ch.charCodeAt(0);
  return Colors.monogram[sum % Colors.monogram.length];
}

// A round profile photo, or the person's initials on a neutral fill when there is no photo.
export function Avatar({ url, name, size = 56 }: { url?: string | null; name?: string | null; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  const read = useBlockLanguage();
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={[round, { backgroundColor: Colors.surfaceRaised }]}
        contentFit="cover"
        transition={150}
        accessibilityLabel={read(() => (name ? t('shared.blocks.photo.of', { name }) : t('shared.blocks.photo.none')))}
      />
    );
  }
  return (
    <View style={[round, { alignItems: 'center', justifyContent: 'center', backgroundColor: monogramFill(name) }]}>
      <Text
        maxFontSizeMultiplier={1}
        style={{
          color: Colors.text,
          ...fontOf('textSemi'),
          fontSize: Math.round(size * 0.38),
          letterSpacing: 0.5,
        }}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}
