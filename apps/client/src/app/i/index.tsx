import { useEffect } from 'react';
import { View } from 'react-native';

import { ToStart } from '@/components/to-start';
import { Colors } from '@/constants/theme';
import { markBrokenInvite, usePendingInvite } from '@/lib/pending-invite';

// An invite link with nothing after /i/ (cut off before the code), on the web: the app's start says calmly
// that the link isn't complete, as for a code cut short (app/i/[...code].tsx).
export default function InviteLinkWithoutCode() {
  const { broken } = usePendingInvite();
  useEffect(() => {
    markBrokenInvite();
  }, []);
  if (broken) return <ToStart />;
  return <View style={{ flex: 1, backgroundColor: Colors.background }} />;
}
