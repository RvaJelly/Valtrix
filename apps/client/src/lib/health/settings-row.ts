import { t } from '@/i18n';
import type { SettingsEntry, SettingsRow } from '@/lib/settings-rows';

import { healthPossible } from './health-connect';
import { isConnected, loadPrefs, prefsNow } from './prefs';
import { startForegroundSync } from './sync';

// Settings' Health row (PLAN H1, decision 7): under the Health form, opening Settings › Health. Hidden where Health
// Connect can never be (an iPhone, the web, Android 8). Its line reads the phone's preference as last loaded.
const HEALTH_ROW: SettingsRow = {
  id: 'health-steps',
  section: 'general',
  icon: 'footsteps-outline',
  get title() {
    return t('client.health.row.title');
  },
  subtitle: () => (isConnected(prefsNow()) ? t('client.health.row.on') : t('client.health.row.off')),
  href: '/settings/health',
  testID: 'settings-health-steps',
  show: () => healthPossible(),
};

// Settings' lines with the Health row after the Health form's (or at the end of the first rows' group when that row is
// not in the list).
export function withHealthRow(entries: readonly SettingsEntry[]): SettingsEntry[] {
  const at = entries.findIndex((e) => e.id === 'health');
  const out = [...entries];
  out.splice(at >= 0 ? at + 1 : out.length, 0, HEALTH_ROW);
  return out;
}

// The preference loads when Settings first loads, so the row's line is right from the start; the app's own syncs
// start from here too on an Android phone (lib/health/sync.ts).
loadPrefs().catch(() => {});
startForegroundSync();
