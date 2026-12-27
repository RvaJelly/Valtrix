import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { useRTL } from '@/components/dir';
import { LikersSheet } from '@/components/likers-sheet';
import { PostMenu } from '@/components/post-menu';
import { Text } from '@/components/ui';
import { VerifiedMark } from '@/components/verified-badge';
import { BRAND, fontOf, Spacing, themed, withAlpha } from '@/constants/theme';
import { t, type Args } from '@/i18n';
import { plainError } from '@/lib/errors';
import { Ionicons } from '@/lib/ionicons';
import { loadSeen, loadStories, markSeen, mediaUrl, setLiked, timeAgo, type Story, type StoryGroup } from '@/lib/posts';
import { loadCounts, whoOf, type PostCounts } from '@/lib/social';
import { listTrainers } from '@/lib/trainers';
import { cachedVideo } from '@/lib/media-cache';

// How long a photo story stays on screen.
const PHOTO_MS = 5000;
const TICK_MS = 50;

type Position = { group: number; story: number };

function firstUnseen(group: StoryGroup, seen: Set<string>) {
  const index = group.stories.findIndex((s) => !seen.has(s.id));
  return index < 0 ? 0 : index;
}

// Back to where the stories were opened from, or Home when there is nothing to go
// back to (a reloaded page or a link).
function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

// Full-screen stories, like Instagram: tap the end side for the next one, the start third
// to go back (the left in English, the right in a right-to-left language), and hold to pause.
// Plays on through the next people's stories.
export default function StoryViewer() {
  const { author } = useLocalSearchParams<{ author: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const rtl = useRTL();
  const [groups, setGroups] = useState<StoryGroup[] | null>(null);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [position, setPosition] = useState<Position>({ group: 0, story: 0 });
  const [error, setError] = useState<string | null>(null);
  // Trainers on Voltrix, so their name opens their profile.
  const [trainerIds, setTrainerIds] = useState<Set<string>>(new Set());
  // How far through the current story we are, from 0 to 1.
  const [progress, setProgress] = useState({ id: '', fraction: 0 });
  const [readyId, setReadyId] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  const [menuPost, setMenuPost] = useState<Story | null>(null);
  // Likes on each story: whether this person liked it, and how many likes their own have.
  const [counts, setCounts] = useState<Map<string, PostCounts>>(new Map());
  // The own story whose "Liked by" list is open.
  const [likersFor, setLikersFor] = useState<string | null>(null);
  // Bumped to play the current story again from the start.
  const [replay, setReplay] = useState(0);
  const elapsed = useRef({ id: '', ms: 0 });

  useEffect(() => {
    Promise.all([loadStories(), loadSeen(), listTrainers().catch(() => [])])
      .then(([all, seenBefore, trainers]) => {
        const start = all.findIndex((g) => g.author_id === author);
        if (start < 0) return setError(t('client.social.stories.ended'));
        const shown = all.slice(start);
        setSeen(seenBefore);
        setTrainerIds(new Set(trainers.map((t) => t.id)));
        setGroups(shown);
        setPosition({ group: 0, story: firstUnseen(shown[0], seenBefore) });
        // Without the likes the stories still play. A story liked or unliked before the
        // counts arrive keeps what was tapped (the counts may have been worked out before it).
        loadCounts(shown.flatMap((g) => g.stories.map((st) => st.id))).then(
          (loaded) =>
            setCounts((current) => {
              const next = new Map(loaded);
              for (const [id, c] of current) next.set(id, c);
              return next;
            }),
          () => {},
        );
      })
      .catch((e) => setError(plainError(e, t('client.social.stories.loadFailed'))));
  }, [author]);

  const group = groups?.[position.group];
  const story = group?.stories[position.story];
  const paused = held || !!menuPost || !!likersFor;
  const fraction = progress.id === story?.id ? progress.fraction : 0;

  const storyId = story?.id;
  useEffect(() => {
    if (storyId) markSeen(storyId);
  }, [storyId]);

  function goNext() {
    if (!groups || !group) return;
    if (position.story + 1 < group.stories.length) {
      setPosition({ group: position.group, story: position.story + 1 });
    } else if (position.group + 1 < groups.length) {
      setPosition({ group: position.group + 1, story: firstUnseen(groups[position.group + 1], seen) });
    } else {
      close();
    }
  }

  function goBack() {
    if (position.story > 0) {
      setPosition({ group: position.group, story: position.story - 1 });
    } else if (position.group > 0) {
      setPosition({ group: position.group - 1, story: 0 });
    } else {
      elapsed.current = { id: '', ms: 0 };
      setProgress({ id: '', fraction: 0 });
      setReplay((r) => r + 1);
    }
  }

  const photoDone = useEffectEvent(() => goNext());

  // Photo stories run on a timer once the photo has loaded.
  const photoRunning = !!story && story.media_type === 'image' && readyId === story.id && !paused;
  useEffect(() => {
    if (!photoRunning || !storyId) return;
    if (elapsed.current.id !== storyId) elapsed.current = { id: storyId, ms: 0 };
    const timer = setInterval(() => {
      const ms = elapsed.current.ms + TICK_MS;
      elapsed.current = { id: storyId, ms };
      if (ms >= PHOTO_MS) {
        clearInterval(timer);
        photoDone();
      } else {
        setProgress({ id: storyId, fraction: ms / PHOTO_MS });
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [photoRunning, storyId, replay]);

  function setCount(id: string, changes: (current: PostCounts) => Partial<PostCounts>) {
    setCounts((all) => {
      const current = all.get(id) ?? { like_count: 0, comment_count: 0, liked_by_me: false };
      return new Map(all).set(id, { ...current, ...changes(current) });
    });
  }

  async function toggleLike(id: string) {
    const liked = !counts.get(id)?.liked_by_me;
    setCount(id, (c) => ({ liked_by_me: liked, like_count: Math.max(0, c.like_count + (liked ? 1 : -1)) }));
    try {
      await setLiked(id, liked);
    } catch {
      setCount(id, (c) => ({ liked_by_me: !liked, like_count: Math.max(0, c.like_count + (liked ? -1 : 1)) }));
    }
  }

  // Take a story or a person out of what is shown, after a delete, report or block.
  function removeFromView(post: { id: string; author_id: string }, why: 'deleted' | 'reported' | 'blocked') {
    setMenuPost(null);
    if (!groups || !group) return;
    const remaining = groups
      .map((g) =>
        why === 'blocked' && g.author_id === post.author_id
          ? { ...g, stories: [] }
          : { ...g, stories: g.stories.filter((s) => s.id !== post.id) },
      )
      .filter((g) => g.stories.length);
    let index = remaining.findIndex((g) => g.author_id === group.author_id);
    let storyIndex = position.story;
    if (index < 0) {
      // That person has nothing left to show; carry on with the next person.
      const after = groups.slice(position.group + 1).find((g) => remaining.some((r) => r.author_id === g.author_id));
      if (!after) return close();
      index = remaining.findIndex((r) => r.author_id === after.author_id);
      storyIndex = 0;
    } else if (storyIndex >= remaining[index].stories.length) {
      if (index + 1 >= remaining.length) return close();
      index += 1;
      storyIndex = 0;
    }
    setGroups(remaining);
    setPosition({ group: index, story: storyIndex });
  }

  if (error || !groups || !group || !story) {
    return (
      <View style={[styles.screen, styles.center]}>
        <StatusBar style="light" />
        {error ? (
          <Text variant="callout" style={styles.message}>
            {error}
          </Text>
        ) : (
          <ActivityIndicator color={withAlpha(BRAND.white, 0.6)} />
        )}
        {error ? <CloseButton top={insets.top} /> : null}
      </View>
    );
  }

  const url = mediaUrl(story.media_path);
  // A person with no name is never put inside a sentence: each sentence has its own no-name branch.
  const who = whoOf(group.author_name);
  const name = group.author_name ?? '';
  // Whose story: the name as it is, or the app's words for a person with no name.
  const shown = who === 'named' ? name : t('client.social.stories.header', { who: 'unnamed' as HeaderWho });
  const liked = !!counts.get(story.id)?.liked_by_me;
  // Unknown until the counts come (or if they can't): never "No likes yet" then.
  const likes = counts.get(story.id)?.like_count;
  const isTrainer = !group.is_mine && trainerIds.has(group.author_id);
  const authorId = group.author_id;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={StyleSheet.absoluteFill}>
        {story.media_type === 'image' ? (
          <Image
            key={`${story.id}-${replay}`}
            source={{ uri: url }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            onLoad={() => setReadyId(story.id)}
            onError={() => setReadyId(story.id)}
            accessibilityLabel={t('client.social.stories.spoken', { who, name })}
          />
        ) : (
          <VideoStory
            key={`${story.id}-${replay}`}
            url={url}
            postId={story.id}
            paused={paused}
            onReady={() => setReadyId(story.id)}
            onProgress={(f) => setProgress({ id: story.id, fraction: f })}
            onEnd={goNext}
          />
        )}
      </View>
      {readyId !== story.id ? (
        <ActivityIndicator color={withAlpha(BRAND.white, 0.6)} style={StyleSheet.absoluteFill} />
      ) : null}

      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel={t('client.social.stories.next')}
        // pageX counts from the left edge on every platform; the start third goes back.
        onPress={(e) => {
          const fromStart = rtl ? width - e.nativeEvent.pageX : e.nativeEvent.pageX;
          if (fromStart < width / 3) goBack();
          else goNext();
        }}
        onLongPress={() => setHeld(true)}
        delayLongPress={250}
        onPressOut={() => setHeld(false)}
      />

      <View style={[styles.top, TOP_FADE, { paddingTop: insets.top + Spacing.two }]} pointerEvents="box-none">
        <View style={styles.bars}>
          {group.stories.map((s, i) => (
            <View key={s.id} style={styles.bar}>
              <View
                style={[
                  styles.barFill,
                  { width: `${(i < position.story ? 1 : i === position.story ? fraction : 0) * 100}%` },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.header} pointerEvents="box-none">
          {/* A trainer's name opens their profile, in place of the stories. */}
          <Pressable
            accessibilityRole={isTrainer ? 'button' : undefined}
            accessibilityLabel={isTrainer ? t('client.social.stories.profile', { who, name }) : undefined}
            disabled={!isTrainer}
            onPress={() => router.replace({ pathname: '/trainers/[id]', params: { id: authorId } })}
            style={styles.author}>
            <Avatar url={group.author_avatar} name={who === 'named' ? name : null} size={32} />
            {/* Two lines at most: the app's own words can run longer in another language. */}
            <Text variant="callout" style={styles.name} numberOfLines={2}>
              {group.is_mine ? t('client.social.stories.header', { who: 'mine' as HeaderWho }) : shown}
            </Text>
            {group.is_mine ? null : <VerifiedMark id={group.author_id} color={BRAND.white} standalone />}
          </Pressable>
          <Text variant="footnote" style={styles.time}>
            {timeAgo(story.created_at)}
          </Text>
          <View style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('client.social.stories.more')}
            onPress={() => setMenuPost(story)}
            style={styles.topButton}>
            <Ionicons name="ellipsis-horizontal" size={24} color={BRAND.white} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('client.social.stories.close')}
            onPress={close}
            style={styles.topButton}>
            <Ionicons name="close" size={28} color={BRAND.white} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.bottom, { bottom: insets.bottom + Spacing.three }]} pointerEvents="box-none">
        {group.is_mine ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              likes === undefined
                ? t('client.social.stories.likesSpokenUnknown')
                : t('client.social.stories.likesSpoken', { count: likes })
            }
            onPress={() => setLikersFor(story.id)}
            hitSlop={8}
            style={styles.likesPill}>
            <Ionicons name="heart" size={18} color={BRAND.white} />
            <Text variant="callout" style={styles.likesText}>
              {likes === undefined
                ? t('client.social.stories.seeLikes')
                : likes
                  ? t('client.social.stories.likes', { count: likes })
                  : t('client.social.stories.noLikes')}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={liked ? t('client.social.stories.unlike') : t('client.social.stories.like')}
            accessibilityState={{ selected: liked }}
            onPress={() => toggleLike(story.id)}
            hitSlop={8}
            style={({ pressed }) => [styles.heart, pressed && { transform: [{ scale: 0.92 }] }]}>
            <Ionicons name={liked ? 'heart' : 'heart-outline'} size={28} color={BRAND.white} />
          </Pressable>
        )}
      </View>

      <PostMenu post={menuPost} kind="story" onClose={() => setMenuPost(null)} onRemoved={removeFromView} />
      <LikersSheet
        postId={likersFor}
        onClose={() => setLikersFor(null)}
        onLoaded={(id, count) => setCount(id, () => ({ like_count: count }))}
      />
    </View>
  );
}

function VideoStory({
  url,
  postId,
  paused,
  onReady,
  onProgress,
  onEnd,
}: {
  url: string;
  postId: string;
  paused: boolean;
  onReady: () => void;
  onProgress: (fraction: number) => void;
  onEnd: () => void;
}) {
  // Kept on the phone once played, so going back to a story needs no new download.
  const player = useVideoPlayer(cachedVideo(url, postId), (p) => {
    p.timeUpdateEventInterval = 0.1;
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') onReady();
    // A video that can't play is skipped.
    if (status === 'error') onEnd();
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (player.duration > 0) onProgress(Math.min(1, currentTime / player.duration));
  });
  useEventListener(player, 'playToEnd', onEnd);

  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);

  return <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} />;
}

function CloseButton({ top }: { top: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('client.social.stories.close')}
      hitSlop={10}
      onPress={close}
      style={{ position: 'absolute', top: top + Spacing.three, end: Spacing.three }}>
      <Ionicons name="close" size={28} color={BRAND.white} />
    </Pressable>
  );
}

// The header's words in place of a name: the person's own story, or a person with no name.
type HeaderWho = Args['client.social.stories.header']['who'];

// Stories are always shown on black, whatever the app's theme.
const FADE = `linear-gradient(to bottom, ${withAlpha(BRAND.iron, 0.55)}, ${withAlpha(BRAND.iron, 0)})`;
const TOP_FADE = (
  Platform.OS === 'web' ? { backgroundImage: FADE } : { experimental_backgroundImage: FADE }
) as ViewStyle;

// Built by themed(), not StyleSheet.create, so a language in another script reaches the fonts too (DESIGN 6.2).
const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: BRAND.iron,
  },
  // A width and height, not just the four edges: on the web the video is a <video> tag,
  // which otherwise keeps its own size and shows only its top-left corner.
  video: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: '100%',
    height: '100%',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  message: {
    color: BRAND.white,
    textAlign: 'center',
  },
  top: {
    position: 'absolute',
    start: 0,
    end: 0,
    top: 0,
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.five,
  },
  bars: {
    flexDirection: 'row',
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: withAlpha(BRAND.white, 0.35),
  },
  barFill: {
    height: 3,
    backgroundColor: BRAND.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingStart: Spacing.two,
  },
  author: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  name: {
    flexShrink: 1,
    color: BRAND.white,
    ...fontOf('textSemi'),
  },
  time: {
    color: withAlpha(BRAND.white, 0.7),
  },
  topButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Like (at the end) or your story's likes (at the start).
  bottom: {
    position: 'absolute',
    start: Spacing.gutter,
    end: Spacing.gutter,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  heart: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  likesPill: {
    marginEnd: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  likesText: {
    color: BRAND.white,
    ...fontOf('textMedium'),
  },
}));
