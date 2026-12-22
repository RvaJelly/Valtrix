import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { ChatList } from '@/components/chat-list';
import { Button } from '@/components/ui';
import { Layout } from '@/constants/theme';
import { t } from '@/i18n';
import { useFreshScreen } from '@/lib/app-active';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { serialLoad } from '@/lib/serial';
import { whoOf } from '@/lib/social';
import { loadInvites, loadTrainers, trainerTitle, type Invite, type Trainer } from '@/lib/trainers';

export default function Chats() {
  // A trainer's invite waiting on Home: the chat starts once it is accepted.
  const [invites, setInvites] = useState<Invite[]>([]);
  // The person's trainers: "Find a trainer" is only for someone without one. Null until known.
  const [trainers, setTrainers] = useState<Trainer[] | null>(null);

  const { session } = useAuth();
  // One load at a time, so a slow older answer can't bring back an answered invite. It answers whether the
  // invites and the trainers both loaded.
  const load = useMemo(
    () =>
      serialLoad(async (current) => {
        const [list, linked] = await Promise.all([loadInvites(), loadTrainers().catch(() => null)]);
        if (!current()) return false;
        setInvites(list);
        if (linked) setTrainers(linked);
        return linked !== null;
      }),
    [],
  );

  // Invites and trainers change only with a link, and the live connection says when (news missed while it was
  // down included): the tab loads when it shows, and again when the app comes back, only when that news came or
  // what it shows is more than 30 seconds old (lib/app-active.ts). News while another tab shows waits for this
  // one to show.
  const { update } = useFreshScreen(() => load(), {
    maxAge: 30,
    kinds: ['link'],
    key: session?.user.id ?? null,
    whileHidden: 'later',
  });
  useChatEvents((event) => {
    if (event.type === 'link') update();
  });

  const first = invites[0];
  const own = trainers?.[0];
  const ownName = own ? trainerTitle(own) : '';
  // The trainer's first name; a trainer with no name is never put inside a sentence (each has a no-name branch).
  const ownWho = whoOf(own ? own.trainer_name || own.business_name : null);
  const ownFirst = ownName.split(' ')[0] || ownName;
  const firstName = first ? first.trainer_name || first.business_name : null;
  return (
    <ChatList
      title={t('client.social.chats.title')}
      maxWidth={Layout.maxClient}
      empty={
        first
          ? {
              title: t('client.social.chats.empty.title'),
              message: t('client.social.chats.empty.invites', {
                count: invites.length,
                who: whoOf(firstName),
                name: firstName ?? '',
              }),
              action: (
                <Button
                  title={t('client.social.chats.empty.seeInvites', { count: invites.length })}
                  onPress={() => router.navigate('/')}
                />
              ),
            }
          : own
            ? {
                title: t('client.social.chats.empty.title'),
                message: t('client.social.chats.empty.withTrainer', { who: ownWho, name: ownFirst }),
                action: (
                  <Button
                    title={t('client.social.chats.empty.message', { who: ownWho, name: ownFirst })}
                    icon="chatbubble-outline"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: '/chat/[id]',
                        params: { id: own.client_id, name: ownName, avatar: own.trainer_avatar ?? '' },
                      })
                    }
                  />
                ),
              }
            : {
                title: t('client.social.chats.empty.title'),
                message: t('client.social.chats.empty.noTrainer'),
                // The screen's one action, as on Plan.
                action: trainers ? (
                  <Button title={t('client.social.chats.empty.findTrainer')} size="medium" onPress={() => router.push('/trainers')} />
                ) : undefined,
              }
      }
    />
  );
}
