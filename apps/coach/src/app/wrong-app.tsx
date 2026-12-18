import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Body, Button, Card, Title } from '@/components/ui';
import { Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';

// Shown when a client signs in to the trainer app.
export default function WrongApp() {
  const { session, signOut } = useAuth();
  const email = session?.user.email;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <Logo style={{ width: 200, alignSelf: 'center' }} />
        <Title>{t('coach.start.wrongApp.title')}</Title>
        <Card>
          <Body>{t('coach.start.wrongApp.body', { known: email ? 'yes' : 'no', email: email ?? '' })}</Body>
        </Card>
        <Button title={t('coach.start.auth.signOut')} onPress={signOut} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.four,
    paddingTop: Spacing.six,
    gap: Spacing.four,
  },
}));
