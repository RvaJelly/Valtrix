import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { ToStart } from '@/components/to-start';
import { Colors } from '@/constants/theme';
import { inviteFromParts } from '@/lib/invite-link';
import { markBrokenInvite, savePendingInvite, usePendingInvite } from '@/lib/pending-invite';

// A trainer's invite link opened in Voltrix on the web (getvoltrix.app's "Use Voltrix on the web" sends people
// to /i/K7QM2XJ9?l=af). The invite is kept and the app goes on to its start: Welcome when signed out, where
// the invite is waiting, or Home, which opens the code sheet already filled (lib/pending-invite.ts). A code
// that is cut short or mistyped goes there too, with a calm word about it. On a phone the same link is
// handled before any screen opens (app/+native-intent.ts); this screen is the fallback for anything that
// reaches it there. Anything after the code (/i/K7QM2XJ9/more) is left aside, as on a phone.
export default function InviteLink() {
  const { code, l } = useLocalSearchParams<{ code: string | string[]; l?: string | string[] }>();
  const invite = inviteFromParts(code, l);
  const pending = usePendingInvite();
  useEffect(() => {
    const found = inviteFromParts(code, l);
    if (found?.kind === 'invite') savePendingInvite(found.code, found.lang, 'link');
    else markBrokenInvite();
  }, [code, l]);
  // Once it is kept, on to the start.
  const kept = invite?.kind === 'invite' ? pending.invite?.code === invite.code : pending.broken;
  if (kept) return <ToStart />;
  return <View style={{ flex: 1, backgroundColor: Colors.background }} />;
}
