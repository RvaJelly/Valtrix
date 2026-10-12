import { useState } from 'react';

import { useToast } from '@/components/toast';
import { ErrorText, Group, IconTile, ListRow } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';

// Account and password: signs this account out everywhere else (a lost phone, a shared computer). This
// phone stays signed in. Identical in both apps.
export function SignOutOthersRow() {
  const { signOutOthers } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (busy) return;
    const sure = await confirm('Sign out everywhere else?', 'This phone stays signed in.', 'Sign out', false);
    if (!sure) return;
    setBusy(true);
    setError(null);
    try {
      await signOutOthers();
      toast('Signed out on your other phones and computers');
    } catch (e) {
      setError(plainError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Group>
        <ListRow
          title={busy ? 'Signing out…' : 'Sign out on other phones and computers'}
          titleLines={2}
          leading={<IconTile icon="phone-portrait-outline" />}
          chevron={false}
          onPress={run}
          testID="sign-out-others"
          last
        />
      </Group>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
