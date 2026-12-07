import { Stack } from 'expo-router';

import { LegalDocument } from '@/components/legal/legal-document';
import { readerTitle } from '@/components/legal/legal-reader';

// The Community Rules in full: from Settings › Help, and from the short list people agree to before
// their first story or reel. The header names the page in the app language.
export default function Rules() {
  return (
    <>
      <Stack.Screen options={{ title: readerTitle('community') }} />
      <LegalDocument doc="community" />
    </>
  );
}
