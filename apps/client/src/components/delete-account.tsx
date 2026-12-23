import { useState } from 'react';
import { View } from 'react-native';

import { ErrorText, Group, IconTile, ListRow, Text, TextLink } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useAccountStatus } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import { removeMyChatPhotos } from '@/lib/chat';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { removeAllMyFiles } from '@/lib/posts';
import { removeProgressPhotoFiles } from '@/lib/progress';
import { supabase } from '@/lib/supabase';

// Deletes the client's account once they confirm: their progress photos first, then the photos they sent in
// chats, their profile photo, stories and reels, then everything in the database, then signs out. Offered in
// Settings and on the Terms screen (the same file name as in Voltrix Coach, so the shared Terms screen finds it).
function useDeleteAccount() {
  const { session, signOut } = useAuth();
  const userId = session?.user.id;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    const sure = await confirm(
      t('client.settings.delete.ask.title'),
      t('client.settings.delete.ask.message'),
      t('client.settings.delete.ask.confirm'),
    );
    if (!sure) return;
    setError(null);
    setBusy(true);
    // Progress photos are private files that nothing could find once the account is gone, so
    // they must be removed first.
    try {
      if (userId) await removeProgressPhotoFiles(userId);
    } catch {
      setBusy(false);
      return setError(t('client.settings.delete.photosFailed'));
    }
    await removeMyChatPhotos().catch(() => {});
    if (userId) await removeAllMyFiles(userId).catch(() => {});
    const { error } = await supabase.rpc('delete_my_client_account');
    setBusy(false);
    if (error) return setError(plainError(error));
    await signOut();
  }

  return { remove, busy, error };
}

// The Settings row.
export function DeleteAccount() {
  const { remove, busy, error } = useDeleteAccount();
  const { owner } = useAccountStatus();
  // The Voltrix owner's account can't be deleted in the app (the database refuses it too).
  if (owner) {
    return (
      <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }} testID="owner-no-delete">
        {t('client.settings.delete.owner')}
      </Text>
    );
  }
  return (
    <View style={{ gap: Spacing.two }}>
      <ErrorText testID="delete-account-error">{error}</ErrorText>
      <Group>
        <ListRow
          title={busy ? t('client.settings.delete.deleting') : t('client.settings.delete.row')}
          titleTone="danger"
          leading={<IconTile icon="trash-outline" color={Colors.danger} />}
          chevron={false}
          onPress={busy ? undefined : remove}
          testID="settings-delete-account"
          last
        />
      </Group>
    </View>
  );
}

// The Terms screen, before the app: a quiet red link under Sign out, under the page's own content and never in
// its footer. The same in Voltrix Coach.
export function DeleteAccountLink() {
  const { remove, busy, error } = useDeleteAccount();
  return (
    <View style={{ gap: Spacing.two }}>
      <TextLink
        label={busy ? t('client.settings.delete.deleting') : t('client.settings.delete.row')}
        tone="danger"
        onPress={remove}
        testID="delete-account"
      />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}
