import { useMemo, useState } from 'react';

import { Sheet } from '@/components/sheet';
import { Group, ListRow, Notice, SearchField, Text } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { searchMatches, t } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';
import { allZones, COMMON_ZONES, deviceZone, sameZone, zoneCity, zoneWorks } from '@/lib/zones';

// The trainer's time zone: this phone's zone first when it differs, a short list, and a search over every zone
// Voltrix knows (zones.json), by its city in the language on screen or by its id. Where this phone cannot work out
// another zone's clock, a line says times are on this phone's clock (design-worldwide 4.7).
export function TimeZoneSheet({
  visible,
  value,
  onChoose,
  onClose,
}: {
  visible: boolean;
  value: string;
  onChoose: (zone: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const phone = deviceZone();
  const zones = useMemo(() => allZones(), []);
  const typed = query.trim();
  const id = typed.toLowerCase().replace(/\s+/g, '_');
  const found = typed
    ? zones.filter((z) => z.toLowerCase().includes(id) || searchMatches(typed, zoneCity(z))).slice(0, 40)
    : COMMON_ZONES;

  function close() {
    setQuery('');
    onClose();
  }

  function choose(zone: string) {
    setQuery('');
    onChoose(zone);
  }

  function row(zone: string, i: number, count: number) {
    const chosen = zone === value;
    const city = zoneCity(zone);
    const name = zone.replace(/_/g, ' ');
    return (
      <ListRow
        key={zone}
        title={city}
        subtitle={name === city ? undefined : name}
        trailing={chosen ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
        chevron={false}
        accessibilityState={{ selected: chosen }}
        onPress={() => choose(zone)}
        testID={`zone-${zone}`}
        last={i === count - 1}
      />
    );
  }

  return (
    <Sheet visible={visible} onClose={close} title={t('format.app.zone.title')}>
      {zoneWorks() ? null : (
        <Notice tone="warning">
          <Text testID="zone-phone-clock">{t('format.app.zone.phoneClock')}</Text>
        </Notice>
      )}
      {phone && !sameZone(phone, value) && !typed ? (
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('format.app.zone.usePhone', { city: zoneCity(phone) })}
            titleLines={2}
            chevron={false}
            onPress={() => choose(phone)}
            testID="zone-phone"
            last
          />
        </Group>
      ) : null}
      <SearchField value={query} onChangeText={setQuery} placeholder={t('format.app.zone.search')} testID="zone-search" />
      {found.length ? (
        <Group style={{ backgroundColor: Colors.tint }}>{found.map((z, i) => row(z, i, found.length))}</Group>
      ) : (
        <Text variant="body" tone="secondary">
          {t('format.app.zone.none', { query: typed })}
        </Text>
      )}
      <Text variant="footnote" tone="secondary">
        {t('format.app.zone.note')}
      </Text>
    </Sheet>
  );
}
