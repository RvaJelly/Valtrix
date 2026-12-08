// What the signed-in person wants on their phones, saved on their account for this app (so a new
// phone, or the same phone after signing in again, keeps the choices). The same file in both apps.
import { t } from '@/i18n';
import { APP } from '@/lib/push-app';
import { DEFAULT_CHOICES, type Choices } from '@/lib/push-rules';
import { callRpc } from '@/lib/rpc';

// null when the database doesn't have round 4 yet (the page then shows only session reminders).
export async function loadChoices(): Promise<Choices | null> {
  const answer = await callRpc<Choices>('my_notification_settings', { p_app: APP });
  if (answer.missing) return null;
  return { ...DEFAULT_CHOICES, ...answer.data };
}

// Saves only what changed ({ messages: false }) and answers with all of them as saved. A database without round 4
// throws too: the settings page says only that the change wasn't saved.
export async function saveChoices(changes: Partial<Choices>): Promise<Choices> {
  const answer = await callRpc<Choices>('save_notification_settings', { p_app: APP, p_changes: changes });
  if (answer.missing) throw new Error(t('shared.notify.settings.saveFailed'));
  return { ...DEFAULT_CHOICES, ...answer.data };
}
