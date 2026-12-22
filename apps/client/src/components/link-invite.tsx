import { useIsFocused } from 'expo-router';
import { View } from 'react-native';

import { useAppLocked } from '@/components/app-lock';
import { InviteCodeSheet } from '@/components/invite-code-sheet';
import { Notice } from '@/components/ui';
import { t } from '@/i18n';
import { BROKEN_INVITE } from '@/lib/invite-link';
import { clearPendingInvite, dismissBrokenInvite, usePendingInvite } from '@/lib/pending-invite';

// Home's parts for a trainer's invite that came with a link (lib/pending-invite.ts). Each is a small component of
// its own, so the invite, the lock and Home coming to the front only redraw these, never the rest of Home.

// The code sheet: empty when opened with "I have an invite code", with the code when one was pasted, and on its
// own with the invite from a link, while Home is in front and the app isn't locked.
export function LinkInviteSheet({
  open,
  pasted,
  onClose,
  onJoined,
}: {
  open: boolean;
  pasted: string | null;
  onClose: () => void;
  onJoined: () => void;
}) {
  const { invite } = usePendingInvite();
  const focused = useIsFocused();
  const locked = useAppLocked();
  const linkCode = focused && !locked && !open && !pasted ? (invite?.code ?? null) : null;
  const code = open ? null : (pasted ?? linkCode);

  // Answered or put away, the invite from the link is gone too.
  function close() {
    if (linkCode) clearPendingInvite(linkCode);
    onClose();
  }

  return <InviteCodeSheet visible={open || !!code} code={code} onClose={close} onJoined={onJoined} />;
}

// An invite link whose code was cut short, said calmly until it is put away.
export function BrokenInviteNotice({ testID }: { testID: string }) {
  const { broken } = usePendingInvite();
  if (!broken) return null;
  return (
    <View testID={testID}>
      <Notice action={{ label: t('client.start.invite.ok'), onPress: dismissBrokenInvite, testID: `${testID}-ok` }}>
        {t(BROKEN_INVITE)}
      </Notice>
    </View>
  );
}
