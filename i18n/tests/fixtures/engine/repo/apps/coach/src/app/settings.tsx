// Fixture for the unused-key scan (i18n/tests/check.test.mjs): a screen naming keys the ways the apps do.
import { t, T } from '../i18n';
import type { Key } from '../i18n/generated/keys';

const ROWS: Key[] = ['coach.settings.units.title', "coach.settings.clients.count"];

export function Settings() {
  return [t('coach.settings.title'), T({ k: `coach.settings.save` }), ROWS, t('shared.chat.send')];
}
