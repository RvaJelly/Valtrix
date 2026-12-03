import { router } from 'expo-router';

import { LanguageList } from '@/components/language-list';
import { SettingsPage } from '@/components/settings-parts';
import { Notice, Text } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { T, useI18n } from '@/i18n';

// Settings › Language (design-worldwide §2.3): the picker's list. A row switches at once and is saved; the open
// screens come back in the new language, as after a theme change. While parts of the language on screen were made by
// machine, a note at the top says so and asks for word of anything that reads wrong (decision 18); it names no
// language.
export default function LanguageSettings() {
  const { locale, language, suggested, setLanguage } = useI18n();
  return (
    <SettingsPage>
      {language.machine ? (
        <Notice>
          <T
            k="language.settings.machine"
            tags={{
              link: (chunk) => (
                <Text
                  accessibilityRole="link"
                  onPress={() => router.push('/settings/help')}
                  style={{ color: Colors.accentText, fontFamily: Fonts.textMedium }}>
                  {chunk}
                </Text>
              ),
            }}
          />
        </Notice>
      ) : null}
      <LanguageList selected={locale} suggested={suggested} onSelect={(code) => setLanguage(code, 'choose')} />
    </SettingsPage>
  );
}
