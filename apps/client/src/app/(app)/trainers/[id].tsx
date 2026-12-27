import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, View } from 'react-native';

import { AskSheet } from '@/components/ask-sheet';
import { Avatar } from '@/components/avatar';
import { InviteCard } from '@/components/invite-card';
import { PersonMenu } from '@/components/report-sheet';
import { useToast } from '@/components/toast';
import { TrainerWeek } from '@/components/trainer-week';
import {
  Body,
  Button,
  Card,
  EmptyState,
  ErrorText,
  IconButton,
  Notice,
  Section,
  Skeleton,
  StatusPill,
  Text,
  TextLink,
} from '@/components/ui';
import { TrainerFootnote, VerifiedBadge } from '@/components/verified-badge';
import { BRAND, Colors, fontOf, Layout, Radius, Spacing, themed, withAlpha } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChat, useChatEvents } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { askedAge, personOf } from '@/lib/book-times';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { loadReels, timeAgo, type Reel } from '@/lib/posts';
import { serial, type Current } from '@/lib/serial';
import { useSettings } from '@/lib/settings';
import {
  displayName,
  distanceParts,
  firstNameOf,
  fullNameOf,
  listTrainers,
  listTrainersV2,
  loadInvites,
  loadRequestState,
  loadTrainers,
  specialtyName,
  withdrawAsk,
  type Invite,
  type PublicTrainer,
  type RequestState,
} from '@/lib/trainers';

// How many requests to trainers the database takes from one person in a day (ask_trainer).
const ASKS_PER_DAY = 3;

// Whether the person can ask this trainer to train them: loading (undefined), an older database
// without requests (null, round 2's share-your-email flow), failed, or the database's answer.
type Ask = RequestState | null | undefined | 'failed';

// A trainer's public profile.
export default function TrainerProfile() {
  // km is how far away they are, when the client came from the list sorted by distance.
  const { id, km } = useLocalSearchParams<{ id: string; km?: string }>();
  const { session } = useAuth();
  const { chats } = useChat();
  const { settings } = useSettings();
  const [trainer, setTrainer] = useState<PublicTrainer | null | undefined>(undefined);
  // The chat with this trainer, when they are the signed-in client's trainer.
  const [chatId, setChatId] = useState<string | null>(null);
  // This trainer's invite, while it waits for a yes or no.
  const [invite, setInvite] = useState<Invite | null>(null);
  // Their latest reels, from the feed. Left out when the feed can't be loaded.
  const [reels, setReels] = useState<Reel[]>([]);
  // The trainer the person already trains with, when it isn't this one.
  const [otherTrainer, setOtherTrainer] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask>(undefined);
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState(false);
  // The first load failed: "Try again", never "not taking new clients" for a dropped connection.
  const [loadFailed, setLoadFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const toast = useToast();

  // What the person can do about training with this trainer; a failed reload keeps what shows.
  const loadAsk = useCallback(
    () => loadRequestState(id).then(setAsk, () => setAsk((shown) => (shown === undefined ? ('failed' as const) : shown))),
    [id],
  );

  useEffect(() => {
    loadAsk();
  }, [loadAsk]);

  const loadOnce = useCallback(
    (current: Current) =>
      Promise.all([listTrainers(), listTrainersV2(), loadTrainers(), loadInvites().catch(() => null)])
        .then(([all, listed, mine, invites]) => {
          // A newer load has shown its answer already, so this one's is older.
          if (!current()) return;
          setLoadFailed(false);
          // Someone without a trainer sees whom the Trainers list shows them, so a trainer a block hides
          // stays hidden here too. That list is empty for someone with a trainer (and missing on an older
          // database): then every trainer's public profile shows.
          const pool = listed && !mine.length ? listed : all;
          const link = mine.find((one) => one.trainer_id === id);
          const asked = invites?.find((one) => one.trainer_id === id) ?? null;
          // The list only has trainers on an active plan with a business name. The client's
          // own trainer, or one who invited them, always shows.
          const known = link ?? asked;
          const own: PublicTrainer | null = known
            ? {
                id: known.trainer_id,
                full_name: known.trainer_name,
                business_name: known.business_name,
                avatar_url: known.trainer_avatar,
                specialties: [],
                bio: null,
                city: null,
                years_experience: null,
              }
            : null;
          // A trainer known only from their invite stays while the invites can't be loaded.
          setTrainer((shown) => pool.find((one) => one.id === id) ?? own ?? (invites ? null : (shown ?? null)));
          setChatId(link?.client_id ?? null);
          const other = mine.find((one) => one.trainer_id !== id);
          // Their name for a sentence, or '' for a trainer with no name (the sentence words that itself).
          setOtherTrainer(other ? other.trainer_name || other.business_name || '' : null);
          // When the invites couldn't be loaded, the invite on screen stays.
          setInvite((shown) => (invites ? asked : shown));
        })
        // A failed first load offers Try again; a failed reload keeps what is on screen.
        .catch(() => {
          if (current(false)) setLoadFailed(true);
        }),
    [id],
  );
  // One load at a time, so a slow older answer can't bring back an answered invite.
  const load = useMemo(() => serial(loadOnce), [loadOnce]);
  // The invite was answered here: load now, without waiting for a stuck load.
  const answered = useCallback(() => load(true), [load]);

  useEffect(() => {
    load();
  }, [load]);

  // There is no "reels by trainer" list, so a few pages of the feed are looked through.
  useEffect(() => {
    let alive = true;
    (async () => {
      const found: Reel[] = [];
      let before: string | undefined;
      for (let page = 0; page < 3 && found.length < 9; page++) {
        const list = await loadReels(before).catch(() => null);
        if (!list?.length) break;
        found.push(...list.filter((r) => r.author_id === id));
        before = list.at(-1)!.created_at;
      }
      if (alive) setReels(found.slice(0, 9));
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  // Answered on another phone, or the trainer sent or withdrew the invite. News sent while
  // the connection was down is missed, so load again when it is back.
  useChatEvents((event) => {
    if (event.type === 'link' || event.type === 'reconnected') {
      load();
      loadAsk();
    } else if (event.type === 'news' && (event.kind === 'training_answered' || event.kind === 'withdrawn')) loadAsk();
  });

  if (trainer === undefined && loadFailed) {
    return (
      <ScrollView
        contentContainerStyle={[styles.page, { paddingHorizontal: Spacing.gutter, paddingTop: Spacing.three }]}>
        <Stack.Screen options={{ title: '' }} />
        <Notice
          tone="danger"
          action={{
            label: t('client.trainers.tryAgain'),
            loading: retrying,
            onPress: async () => {
              setRetrying(true);
              await load(true);
              setRetrying(false);
            },
          }}>
          {t('client.trainers.page.failed')}
        </Notice>
      </ScrollView>
    );
  }
  if (trainer === undefined) {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Stack.Screen options={{ title: '' }} />
        <View style={styles.cover} />
        <View style={styles.body} accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
          <View style={styles.avatarRing}>
            <Skeleton width={96} height={96} radius={48} />
          </View>
          <Skeleton width="60%" height={28} />
          <Skeleton width="40%" height={14} radius={7} />
        </View>
      </ScrollView>
    );
  }
  // Not in the Trainers list for this person: in ghost mode (only their own clients find them), off
  // Voltrix, or hidden. The database never says which, so the words fit all of them, calmly.
  if (trainer === null) {
    return (
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: Spacing.gutter }]}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState
          icon="person-outline"
          title={t('client.trainers.page.unavailableTitle')}
          message={t('client.trainers.page.unavailable')}
          testID="trainer-unavailable"
          action={
            // Someone with a trainer of their own has no Trainers list to go back to.
            otherTrainer != null ? undefined : (
              <Button
                title={t('client.trainers.page.seeAll')}
                variant="secondary"
                size="medium"
                onPress={() => router.replace('/trainers')}
              />
            )
          }
        />
      </ScrollView>
    );
  }

  const isMe = trainer.id === session?.user.id;
  const isMine = !!chatId;
  const name = displayName(trainer);
  // The chat has the trainer's photo when the list doesn't.
  const avatar = trainer.avatar_url ?? chats.find((c) => c.chat_id === chatId)?.other_avatar ?? null;
  // The trainer in sentences: their first name, else their business name, or '' when they gave neither (the
  // sentences then say "this trainer").
  const firstName = firstNameOf(trainer);
  const email = session?.user.email ?? '';
  // The town, years as a trainer and how far away, each only when known.
  const near = km && Number.isFinite(Number(km)) ? distanceParts(Number(km), settings.units) : null;
  const facts = {
    town: trainer.city ? 'yes' : 'no',
    city: trainer.city ?? '',
    experience: trainer.years_experience != null ? 'yes' : 'no',
    years: trainer.years_experience ?? 0,
    near: near ? near.size : 'no',
    distance: near?.distance ?? '',
  } as const;
  const hasFacts = !!trainer.city || trainer.years_experience != null || !!near;

  // A trainer adds clients by email in Voltrix Coach: hand the client's email over to send them.
  async function shareEmail() {
    const message = t.plain('client.trainers.page.shareEmail', { person: personOf(firstName), name: firstName, email });
    if (Platform.OS !== 'web') {
      await Share.share({ message }).catch(() => {});
      return;
    }
    const copied = await Clipboard.setStringAsync(email).catch(() => false);
    if (copied) {
      haptic.success();
      toast(t('client.trainers.page.emailCopied', { person: personOf(firstName), name: firstName }));
    } else toast(t('client.trainers.page.sendEmail', { person: personOf(firstName), name: firstName, email }));
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {/* The name shows once, big, under the photo. The "..." has Report. */}
      <Stack.Screen
        options={{
          title: '',
          headerRight: isMe
            ? undefined
            : () => (
                <IconButton
                  icon="ellipsis-horizontal"
                  label={t('client.trainers.page.more', { person: personOf(fullNameOf(trainer)), name: fullNameOf(trainer) })}
                  onPress={() => setMenu(true)}
                  testID="trainer-more"
                />
              ),
        }}
      />
      <View style={styles.cover} />
      <View style={styles.body}>
        <View style={{ gap: Spacing.two }}>
          <View style={styles.avatarRing}>
            <Avatar url={avatar} name={fullNameOf(trainer) || null} size={96} />
          </View>
          <Text variant="largeTitle" accessibilityRole="header" style={{ marginTop: Spacing.two }}>
            {name}
          </Text>
          <VerifiedBadge id={trainer.id} />
          {trainer.full_name && trainer.business_name ? (
            <Text variant="callout" tone="secondary">
              {trainer.business_name}
            </Text>
          ) : null}
          {hasFacts ? (
            <Text variant="footnote" tone="secondary">
              {t('client.trainers.page.facts', facts)}
            </Text>
          ) : null}
          {isMine ? (
            <View style={{ alignSelf: 'flex-start', marginTop: Spacing.one }}>
              <StatusPill tone="success" label={t('client.trainers.list.mine')} />
            </View>
          ) : null}
        </View>

        {invite && !isMine ? <InviteCard invite={invite} onAnswered={answered} /> : null}

        {chatId && !isMe ? (
          <View style={{ flexDirection: 'row', gap: Spacing.two }}>
            <View style={{ flex: 1 }}>
              <Button
                title={t('client.trainers.page.message')}
                icon="chatbubble-outline"
                onPress={() =>
                  router.push({
                    pathname: '/chat/[id]',
                    params: { id: chatId, name, avatar: avatar ?? '' },
                  })
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={t('client.trainers.page.call')}
                icon="call-outline"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/call',
                    params: { chat: chatId, video: '0', name, avatar: avatar ?? '' },
                  })
                }
              />
            </View>
          </View>
        ) : null}

        {!isMine && !isMe && !invite ? (
          <View testID="ask-area">
            {ask === null ? (
              // An older database: round 2's way, sharing the email for the trainer to add.
              <View style={{ gap: Spacing.two }}>
                <Button
                  title={t('client.trainers.page.ask', { person: personOf(firstName), name: firstName })}
                  icon={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'}
                  onPress={shareEmail}
                />
                <Text variant="footnote" tone="secondary">
                  {t('client.trainers.page.addsYou', { person: personOf(firstName), name: firstName, known: email ? 'yes' : 'no', email })}
                </Text>
              </View>
            ) : (
              <AskArea
                ask={ask}
                first={firstName}
                otherTrainer={otherTrainer}
                retrying={retrying}
                onRetry={async () => {
                  setRetrying(true);
                  await loadAsk();
                  setRetrying(false);
                }}
                onOpen={() => setAsking(true)}
                onChanged={loadAsk}
              />
            )}
          </View>
        ) : null}

        {isMe ? (
          <Notice>{t('client.trainers.page.isMe')}</Notice>
        ) : null}

        {/* Free and booked times; the database decides who may see them, and it hides for anyone else. */}
        {isMe ? null : <TrainerWeek key={trainer.id} trainerId={trainer.id} first={firstName} />}

        {trainer.specialties.length ? (
          <Section title={t('client.trainers.page.specialises')}>
            <View style={styles.wrap}>
              {trainer.specialties.map((sp) => (
                <View key={sp} style={styles.chip}>
                  <Text variant="footnote" style={{ ...fontOf('textMedium') }}>
                    {specialtyName(sp)}
                  </Text>
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {trainer.bio ? (
          <Section title={t('client.trainers.page.about', { person: personOf(firstName), name: firstName })}>
            <Body>{trainer.bio}</Body>
          </Section>
        ) : null}

        {reels.length ? (
          <Section title={t('client.trainers.page.reels')}>
            <View style={styles.reels}>
              {reels.map((r) => (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityLabel={
                    r.caption ? t('client.trainers.page.reelSpoken', { caption: r.caption }) : t('client.trainers.page.reel')
                  }
                  onPress={() => router.push({ pathname: '/reel/[id]', params: { id: r.id } })}
                  style={({ pressed }) => [styles.reel, pressed && { opacity: 0.8 }]}>
                  <Ionicons name="play" size={22} color={BRAND.white} />
                  {/* Every tile has a line: the caption, or how long ago it was posted ("2d"). */}
                  {/* Up to four lines, so a caption a little long for two isn't cut (the tile has the room). */}
                  <Text variant="footnote" numberOfLines={4} style={styles.reelCaption}>
                    {r.caption || timeAgo(r.created_at)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Section>
        ) : null}
        <TrainerFootnote />
      </View>
      {/* The menu's sentences take the trainer's own name, never the word for a trainer with none. */}
      <PersonMenu
        person={menu ? { id: trainer.id, name: trainer.full_name || trainer.business_name || '' } : null}
        onClose={() => setMenu(false)}
      />
      <AskSheet
        visible={asking}
        trainerId={trainer.id}
        first={firstName}
        onClose={() => setAsking(false)}
        onSent={loadAsk}
      />
    </ScrollView>
  );
}

// The ask area of a profile, as the database decides it: Ask to train, the request sent (with
// Withdraw), or why the person can't ask now.
function AskArea({
  ask,
  first,
  otherTrainer,
  retrying,
  onRetry,
  onOpen,
  onChanged,
}: {
  ask: Exclude<Ask, null>;
  first: string;
  otherTrainer: string | null;
  retrying: boolean;
  onRetry: () => void;
  onOpen: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (ask === undefined) return <Skeleton width="100%" height={52} radius={Radius.medium} />;
  if (ask === 'failed') {
    return (
      <Notice tone="danger" action={{ label: t('client.trainers.tryAgain'), onPress: onRetry, loading: retrying }}>
        {t('client.trainers.page.askFailed', { person: personOf(first), name: first })}
      </Notice>
    );
  }

  async function withdraw(id: string) {
    if (busy) return;
    const sure = await confirm(
      t('client.trainers.page.withdrawTitle'),
      t('client.trainers.page.withdrawBody', { person: personOf(first), name: first }),
      t('client.trainers.page.withdrawConfirm'),
    );
    if (!sure) return;
    setBusy(true);
    setError(null);
    try {
      toast(
        (await withdrawAsk(id))
          ? t('client.trainers.page.withdrawn')
          : t('client.trainers.page.answeredAlready', { person: personOf(first), name: first }),
      );
      onChanged();
    } catch (e) {
      haptic.warning();
      setError(plainError(e, t('client.trainers.page.withdrawFailed')));
    } finally {
      setBusy(false);
    }
  }

  const request = ask.request;
  if (request?.status === 'pending') {
    return (
      <Card style={{ gap: Spacing.one }} testID="ask-pending">
        <Text variant="headline">{t('client.trainers.page.sent', { age: askedAge(new Date(request.created_at)), when: new Date(request.created_at) })}</Text>
        <Text variant="callout" tone="secondary">
          {t('client.trainers.page.seesIt', { person: personOf(first), name: first })}
        </Text>
        <ErrorText>{error}</ErrorText>
        <View style={{ alignSelf: 'flex-start', opacity: busy ? 0.5 : 1 }}>
          <TextLink
            label={t('client.trainers.page.withdraw')}
            onPress={() => withdraw(request.id)}
            testID="ask-withdraw"
          />
        </View>
      </Card>
    );
  }

  if (ask.can_ask) {
    return <Button title={t('client.trainers.page.ask', { person: personOf(first), name: first })} onPress={onOpen} testID="ask-open" />;
  }

  switch (ask.why) {
    case 'waiting':
      return (
        <Footnote>
          {t('client.trainers.page.waiting', {
            other: ask.waiting_with ? 'named' : 'unknown',
            otherName: ask.waiting_with ?? '',
            person: personOf(first),
            name: first,
          })}
        </Footnote>
      );
    case 'declined':
      return (
        <Notice>
          {t('client.trainers.page.declined', {
            again: ask.ask_again_on ? 'yes' : 'no',
            day: ask.ask_again_on ?? '',
            person: personOf(first),
            name: first,
          })}
        </Notice>
      );
    case 'not_taking':
      return (
        <View style={{ gap: Spacing.two, alignItems: 'flex-start' }}>
          <StatusPill tone="neutral" label={t('client.trainers.list.notTaking')} />
          <Footnote>{t('client.trainers.page.notTaking', { person: personOf(first), name: first })}</Footnote>
        </View>
      );
    case 'unconfirmed':
      return <Footnote>{t('client.trainers.page.unconfirmed', { person: personOf(first), name: first })}</Footnote>;
    case 'unavailable':
      return <Footnote>{t('client.trainers.page.notTaking', { person: personOf(first), name: first })}</Footnote>;
    case 'limit':
      return <Footnote>{t('client.trainers.page.limit', { count: ASKS_PER_DAY })}</Footnote>;
    case 'has_trainer':
      return (
        <Footnote>
          {t('client.trainers.page.hasTrainer', {
            person: otherTrainer ? 'named' : 'unknown',
            name: otherTrainer ?? '',
          })}
        </Footnote>
      );
    default:
      return null;
  }
}

function Footnote({ children }: { children: ReactNode }) {
  return (
    <Text variant="footnote" tone="secondary">
      {children}
    </Text>
  );
}

const styles = themed(() => ({
  page: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingBottom: Spacing.hero,
  },
  cover: {
    height: 96,
    backgroundColor: Colors.surface,
  },
  body: {
    marginTop: -48,
    paddingHorizontal: Spacing.gutter,
    gap: Spacing.section,
  },
  // A ring in the page colour lifts the photo off the band.
  avatarRing: {
    alignSelf: 'flex-start',
    padding: 4,
    borderRadius: 52,
    backgroundColor: Colors.background,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: Spacing.tight,
    borderRadius: Radius.pill,
    backgroundColor: Colors.tint,
  },
  reels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  reel: {
    width: '32.4%',
    aspectRatio: 9 / 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.two,
    borderRadius: Radius.small,
    overflow: 'hidden',
    // Iron Black on the light theme; on dark themes a raised surface, so the tiles still show.
    backgroundColor: Colors.scheme === 'dark' ? Colors.surfaceHigh : BRAND.iron,
  },
  reelCaption: {
    position: 'absolute',
    start: Spacing.two,
    end: Spacing.two,
    bottom: Spacing.two,
    color: withAlpha(BRAND.white, 0.85),
  },
}));
