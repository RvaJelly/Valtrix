import { t } from '@/i18n';
import type { SettingsEntry, SettingsRow } from '@/lib/settings-rows';

import { healthPossible } from './health-connect';
import { isConnected } from './prefs';

// Settings' Health row (PLAN H1, decision 7): under the Health form, opening Settings › Health. Hidden where Health
// Connect can never be (an iPhone, the web, Android 8), unless this phone is still connected: Settings › Health is
// where the person stops it. It follows the phone's preference (useRowState's healthPrefs in lib/settings-rows.ts).
const HEALTH_ROW: SettingsRow = {
  id: 'health-steps',
  section: 'general',
  icon: 'footsteps-outline',
  get title() {
    return t('client.health.row.title');
  },
  subtitle: (c) => (isConnected(c.healthPrefs) ? t('client.health.row.on') : t('client.health.row.off')),
  href: '/settings/health',
  testID: 'settings-health-steps',
  show: (c) => healthPossible() || isConnected(c.healthPrefs),
};

// Settings' lines with the Health row after the Health form's (or at the end of the first rows' group when that row is
// not in the list).
export function withHealthRow(entries: readonly SettingsEntry[]): SettingsEntry[] {
  const at = entries.findIndex((e) => e.id === 'health');
  const out = [...entries];
  out.splice(at >= 0 ? at + 1 : out.length, 0, HEALTH_ROW);
  return out;
}
