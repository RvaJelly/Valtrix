import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { EnterUp, Notice } from '@/components/ui';
import { t } from '@/i18n';
import { useFreshScreen } from '@/lib/app-active';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { loadNews, markSeen, type News, type NewsKind } from '@/lib/news';

const KINDS: NewsKind[] = ['booking_answered', 'training_answered'];

// The words of a trainer's answer. `first` is the trainer's first name, '' when they have none (the sentence then
// says "your trainer"); `at` is the time asked for, null when the news doesn't say it ("that time").
function answerText(kind: NewsKind, payload: Record<string, unknown>, first: string, at: Date | null): string {
  const person = first ? ('named' as const) : ('unknown' as const);
  if (kind === 'booking_answered') {
    return t('client.home.answer.time', {
      outcome: payload.approved === true ? 'approved' : 'declined',
      person,
      name: first,
      known: at ? 'yes' : 'no',
      at: at ?? new Date(0),
      year: at && at.getFullYear() !== new Date().getFullYear() ? 'another' : 'this',
    });
  }
  return t('client.home.answer.training', {
    outcome: payload.accepted === true ? 'accepted' : 'declined',
    person,
    name: first,
  });
}

// A trainer's answer, shown once: the newest unseen answer to a time the person asked for or to their
// request to train. It is marked seen as soon as it shows and stays until the screen is left or its
// action is used; the next unseen one shows the next time. `place` is where it sits: on Plan › Sessions
// an approved time needs no "See sessions".
export function AnswerNotice({ place, testID }: { place: 'home' | 'plan'; testID: string }) {
  const { session } = useAuth();
  const [shown, setShown] = useState<News | null>(null);
  const current = useRef<News | null>(null);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // An answer was shown: the next one, if any, shows the next time the screen does.
  const showedOne = useRef(false);

  const load = useCallback(async () => {
    try {
      const [top] = await loadNews({ kinds: KINDS, unseen: true, limit: 5 });
      if (!top || !focused.current || current.current) return true;
      current.current = top;
      showedOne.current = true;
      setShown(top);
      // Shown once: the answer is seen now, whatever happens next.
      markSeen([top.id]).catch(() => {});
      return true;
    } catch {
      // An answer that can't load now shows the next time.
      return false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        current.current = null;
        setShown(null);
      };
    }, []),
  );

  // Answers come as news: the notice looks when the screen shows, and again when the app comes back, only when an
  // answer came meanwhile (or was missed while the live connection was still opening or was down: it looks once the
  // connection is up), it showed one last time, or it last looked more than 30 seconds ago (lib/app-active.ts).
  const { update, stale } = useFreshScreen(load, {
    maxAge: 30,
    kinds: ['news'],
    key: session?.user.id ?? null,
    whileHidden: 'later',
  });
  useFocusEffect(
    useCallback(
      () => () => {
        if (showedOne.current) {
          showedOne.current = false;
          stale();
        }
      },
      [stale],
    ),
  );

  // A trainer answered: show it a second after the news stops, or the next time the screen shows.
  useChatEvents((event) => {
    if (event.type !== 'news' || !KINDS.includes(event.kind as NewsKind)) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      update();
    }, 1000);
  });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (!shown) return null;
  const p = shown.payload;
  const first = (typeof p.trainer_name === 'string' && p.trainer_name.trim().split(/\s+/)[0]) || '';
  const trainer = typeof p.trainer_id === 'string' ? p.trainer_id : null;
  const at = typeof p.starts_at === 'string' ? new Date(p.starts_at) : null;
  const yes = shown.kind === 'booking_answered' ? p.approved === true : p.accepted === true;

  function done() {
    current.current = null;
    setShown(null);
  }

  let action: { label: string; onPress: () => void } | undefined;
  if (shown.kind === 'booking_answered') {
    if (yes && place === 'home') {
      action = {
        label: t('client.home.answer.sessions'),
        onPress: () => {
          done();
          router.navigate({ pathname: '/plan', params: { view: 'sessions' } });
        },
      };
    } else if (!yes && trainer) {
      action = {
        label: t('client.home.answer.book'),
        onPress: () => {
          done();
          router.push({ pathname: '/book', params: { trainer } });
        },
      };
    }
  } else if (!yes) {
    action = {
      label: t('client.home.answer.trainers'),
      onPress: () => {
        done();
        router.push('/trainers');
      },
    };
  }

  return (
    <EnterUp>
      <View testID={testID}>
        <Notice tone={yes ? 'success' : 'neutral'} action={action}>
          {answerText(shown.kind, p, first, at)}
        </Notice>
      </View>
    </EnterUp>
  );
}
