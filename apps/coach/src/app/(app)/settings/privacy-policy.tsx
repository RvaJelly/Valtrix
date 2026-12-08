import { Stack } from 'expo-router';

import { EnglishDocument, privacyWords } from '@/components/legal/legal-document';
import { readerTitle } from '@/components/legal/legal-reader';
import { PrivacyPolicy } from '@/components/privacy-policy';

// Settings › Help › Privacy Policy: how Voltrix uses people's information (the same page in both apps).
export default function PrivacyPolicyPage() {
  return (
    <>
      <Stack.Screen options={{ title: readerTitle('privacy') }} />
      <PrivacyPolicy words={privacyWords()} document={EnglishDocument} />
    </>
  );
}
