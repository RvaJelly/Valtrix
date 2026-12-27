import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Text } from '@/components/ui';
import { t } from '@/i18n';
import { Colors, fontOf, Spacing, themed } from '@/constants/theme';
import { Ionicons } from '@/lib/ionicons';
import { useSettings } from '@/lib/settings';
import { personOf } from '@/lib/book-times';
import {
  displayName,
  distanceLabel,
  distanceParts,
  fullNameOf,
  specialtyName,
  yearsLabel,
  type PublicTrainer,
} from '@/lib/trainers';

// A trainer as a round photo with their name and main specialty. Opens their profile.
export function TrainerCircle({
  trainer,
  size = 72,
  width = 96,
  distanceKm,
  years,
}: {
  trainer: PublicTrainer;
  size?: number;
  width?: number;
  // How far away they are, when the client sorted by distance.
  distanceKm?: number;
  // Years as a trainer, when the client sorted by experience.
  years?: number;
}) {
  const { settings } = useSettings();
  const name = displayName(trainer);
  const hasDistance = distanceKm != null;
  const near = hasDistance ? distanceParts(distanceKm, settings.units) : null;
  const extra = hasDistance
    ? { icon: 'location' as const, text: distanceLabel(distanceKm, settings.units) }
    : years != null
      ? { icon: 'ribbon' as const, text: yearsLabel(years) }
      : null;
  // What screen readers say: the name and the same fact, as one sentence.
  const full = fullNameOf(trainer);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        extra
          ? t('client.trainers.circle.spoken', {
              person: personOf(full),
              name: full,
              extra: near ? near.size : 'years',
              distance: near?.distance ?? '',
              years: years ?? 0,
            })
          : name
      }
      onPress={() =>
        router.push({
          pathname: '/trainers/[id]',
          params: hasDistance ? { id: trainer.id, km: String(distanceKm) } : { id: trainer.id },
        })
      }
      style={({ pressed }) => [styles.item, { width }, pressed && { opacity: 0.7 }]}>
      <Avatar url={trainer.avatar_url} name={full || null} size={size} />
      <Text variant="footnote" style={styles.name} numberOfLines={2}>
        {name}
      </Text>
      <Text variant="footnote" tone="secondary" style={styles.specialty} numberOfLines={2}>
        {(trainer.specialties[0] ? specialtyName(trainer.specialties[0]) : trainer.business_name) || ' '}
      </Text>
      {extra ? (
        <View style={styles.extra}>
          <Ionicons name={`${extra.icon}-outline`} size={12} color={Colors.textSecondary} />
          <Text variant="footnote" tone="secondary" style={styles.extraText} numberOfLines={1}>
            {extra.text}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = themed(() => ({
  item: {
    alignItems: 'center',
    gap: 2,
  },
  // Full names on up to two lines, never cut to "Ryan van A…"; the specialty the same.
  name: {
    ...fontOf('textMedium'),
    textAlign: 'center',
    marginTop: Spacing.two,
  },
  specialty: {
    textAlign: 'center',
  },
  extra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  extraText: {
    ...fontOf('textMedium'),
  },
}));
