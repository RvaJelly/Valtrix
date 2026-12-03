// Home's offer of the phone's own language (design-worldwide §2.7, §2.8), once per language: when the phone's first
// language is one this build lists and the app is in another, a card asks in that language ("Sebenzisa i-Voltrix
// ngesiZulu?", from its peek bundle, written by its translator) and in English under it, with Switch (in that
// language) and Keep (in the app's language). Switch changes the app language at once; either way the card does not
// come back for that language. The same file in both apps.
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, EnterUp, IconTile, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { langProps, languageOf, peek, t, useI18n } from '@/i18n';

type Words = { code: string; question: string; switch: string };

export function LanguageOffer() {
  const { app, offer, setLanguage, keepLanguage } = useI18n();
  const [words, setWords] = useState<Words | null>(null);
  const [busy, setBusy] = useState(false);

  // The question and the button in the offered language, from its peek bundle (a few KB, read once).
  useEffect(() => {
    if (!offer) return;
    let alive = true;
    peek(offer).then((p) => {
      if (alive && p) {
        setWords({ code: offer, question: p.t('language.offer.question', { app }), switch: p.t('language.offer.switch') });
      }
    });
    return () => {
      alive = false;
    };
  }, [offer, app]);

  const language = offer ? languageOf(offer) : undefined;
  if (!offer || !language || words?.code !== offer) return null;

  async function switchTo(code: string) {
    setBusy(true);
    if (!(await setLanguage(code))) setBusy(false);
  }

  return (
    <EnterUp>
      <Card style={{ gap: Spacing.tight }} testID="language-offer">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.tight }}>
          <IconTile icon="language-outline" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headline" {...langProps(offer)}>
              {words.question}
            </Text>
            {offer === 'en' ? null : (
              <Text variant="callout" tone="secondary" {...langProps('en')}>
                {t('language.offer.english', { app, language: language.english })}
              </Text>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.tight, marginTop: Spacing.one }}>
          <Button
            title={words.switch}
            variant="secondary"
            size="medium"
            onPress={() => switchTo(offer)}
            loading={busy}
            testID="language-offer-switch"
          />
          <Button
            title={t('language.offer.keep')}
            variant="ghost"
            size="medium"
            onPress={() => keepLanguage(offer)}
            testID="language-offer-keep"
          />
        </View>
      </Card>
    </EnterUp>
  );
}
