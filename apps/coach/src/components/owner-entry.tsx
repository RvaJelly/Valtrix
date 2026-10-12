import { router } from 'expo-router';

import { CountBadge } from '@/components/count-badge';
import { Group, IconTile, ListRow } from '@/components/ui';
import { useOwnerAlerts } from '@/lib/owner-alerts';

// The Voltrix owner's way into the Owner centre, in Settings (and on Voltrix Coach's Home): open reports as
// a monochrome badge, and how many are urgent. Identical in both apps.
export function OwnerCentreRow({ inGroup }: { inGroup?: boolean }) {
  const { open, urgent } = useOwnerAlerts();
  const row = (
    <ListRow
      title="Owner centre"
      subtitle={urgent ? `${urgent} urgent` : 'People, reports and controls'}
      leading={<IconTile icon="shield-outline" />}
      trailing={open ? <CountBadge count={open} /> : undefined}
      accessibilityLabel={`Owner centre${open ? `, ${open} open ${open === 1 ? 'report' : 'reports'}` : ''}${
        urgent ? `, ${urgent} urgent` : ''
      }`}
      onPress={() => router.push('/owner')}
      testID="settings-owner"
      last
    />
  );
  return inGroup ? row : <Group>{row}</Group>;
}
