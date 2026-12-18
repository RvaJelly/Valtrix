import { router } from 'expo-router';

import { ChatList } from '@/components/chat-list';
import { Button } from '@/components/ui';
import { Layout } from '@/constants/theme';
import { t } from '@/i18n';

export default function Chats() {
  return (
    <ChatList
      title={t('coach.frame.tab.chat')}
      maxWidth={Layout.maxCoach}
      empty={{
        title: t('coach.home.chats.empty.title'),
        message: t('coach.home.chats.empty.message'),
        action: (
          <Button
            title={t('coach.home.chats.empty.clients')}
            variant="secondary"
            onPress={() => router.navigate('/clients')}
          />
        ),
      }}
    />
  );
}
