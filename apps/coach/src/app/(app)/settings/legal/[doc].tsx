import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions } from 'react-native';

import { LEGAL_DOCS } from '@/components/legal/legal-content';
import { LegalDocument } from '@/components/legal/legal-document';
import { readerTitle } from '@/components/legal/legal-reader';
import { fitFont } from '@/components/ui';
import { fontOf } from '@/constants/theme';

// What the header keeps beside its title on a phone: the back arrow's side and the empty side across from it.
const HEADER_SIDES = 80;

// Settings › Help › Terms of Service or Health and Safety (the same page in both apps). The Community
// Rules have their own address, /rules, and the Privacy page /settings/privacy-policy.
export default function LegalPage() {
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const { width, fontScale } = useWindowDimensions();
  const found = LEGAL_DOCS.find((d) => d.id === doc);
  if (!found) return <Redirect href="/settings/help" />;
  const title = readerTitle(found.id);
  // The document's name in the app language can be longer than the header: its size comes down (to three quarters
  // at most) until it fits, as the layout's 17 does for the English names.
  const size = fitFont(title, width - HEADER_SIDES, 17, fontScale);
  return (
    <>
      <Stack.Screen options={{ title, headerTitleStyle: { ...fontOf('textSemi'), fontSize: size } }} />
      <LegalDocument doc={found.id} />
    </>
  );
}
