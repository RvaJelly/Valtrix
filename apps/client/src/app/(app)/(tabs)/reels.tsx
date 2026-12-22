import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CommentsSheet } from '@/components/comments-sheet';
import { OnVideoButton } from '@/components/on-video-button';
import { PostMenu } from '@/components/post-menu';
import { ReelView } from '@/components/reel-view';
import { ShareSheet } from '@/components/share-sheet';
import { Button, Text, useDelayed } from '@/components/ui';
import { BRAND, Spacing, withAlpha } from '@/constants/theme';
import { t } from '@/i18n';
import { useFreshScreen } from '@/lib/app-active';
import { useAuth } from '@/lib/auth';
import { plainError } from '@/lib/errors';
import { Ionicons } from '@/lib/ionicons';
import { loadReels, setLiked, sharedCount, type Reel } from '@/lib/posts';
import { loadCounts, type PostCounts } from '@/lib/social';
import { listTrainers } from '@/lib/trainers';

const PAGE = 20;

function newReel() {
  router.push({ pathname: '/posts/new', params: { kind: 'reel' } });
}

function openTrainer(id: string) {
  router.push({ pathname: '/trainers/[id]', params: { id } });
}

// Short videos from everyone on Voltrix, one per screen, like Instagram Reels.
// Swipe up for the next one; tap to turn the sound on or off.
export default function Reels() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const focused = useIsFocused();
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  // Browsers only autoplay videos without sound.
  const [muted, setMuted] = useState(Platform.OS === 'web');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [menuReel, setMenuReel] = useState<Reel | null>(null);
  const [commentsReel, setCommentsReel] = useState<Reel | null>(null);
  const [shareReel, setShareReel] = useState<Reel | null>(null);
  // Trainers on Voltrix, so their name opens their profile.
  const [trainerIds, setTrainerIds] = useState<Set<string>>(new Set());
  const list = useRef<FlatList<Reel>>(null);
  // How many posts this phone had shared when the feed loaded, and the reel on screen.
  const loadedAt = useRef(-1);
  const onScreen = useRef(0);
  // Set when the feed loads again, to start from its first reel.
  const toTop = useRef(false);
  const slow = useDelayed(400);

  // True when the feed loaded.
  const load = useCallback(async () => {
    try {
      const [first, trainers] = await Promise.all([loadReels(), listTrainers().catch(() => [])]);
      setTrainerIds(new Set(trainers.map((t) => t.id)));
      setReels(first);
      setHasMore(first.length >= PAGE);
      setActive(0);
      onScreen.current = 0;
      toTop.current = true;
      setError(null);
      return true;
    } catch (e) {
      setError(plainError(e, t('client.social.reels.loadFailed')));
      return false;
    }
  }, []);

  function updateCounts(counts: Map<string, PostCounts>) {
    setReels(
      (current) =>
        current?.map((r) => {
          const c = counts.get(r.id);
          return c ? { ...r, like_count: c.like_count, comment_count: c.comment_count, liked_by_me: c.liked_by_me } : r;
        }) ?? null,
    );
  }

  // Each time the tab is opened again, show what changed meanwhile: likes, comments, reels posted or someone
  // blocked elsewhere in the app don't come as news, so the tab always looks. Coming back to the app (or the live
  // connection coming back) looks only when it last did more than 30 seconds ago, or live updates are down
  // (lib/app-active.ts). At the first reel the feed loads again, so new reels come in on top. Further down only
  // the likes and comments are updated, so the reel being watched stays where it is. False when it failed.
  async function catchUp() {
    if (loadedAt.current !== sharedCount() || !reels) {
      // The first time, after this phone shares something, or after it failed.
      loadedAt.current = sharedCount();
      return load();
    }
    try {
      if (onScreen.current === 0) {
        const fresh = await loadReels();
        if (onScreen.current === 0) {
          toTop.current = true;
          setReels(fresh);
          setHasMore(fresh.length >= PAGE);
          setActive(0);
        } else {
          updateCounts(new Map(fresh.map((r) => [r.id, r])));
        }
      } else {
        updateCounts(await loadCounts(reels.map((r) => r.id)));
      }
      return true;
    } catch {
      // The feed stays as it was; pulling down (or Refresh on a computer) tries again.
      return false;
    }
  }

  const { stale } = useFreshScreen(
    // Just after the tab appears, so switching tabs stays quick.
    () => new Promise((resolve) => setTimeout(resolve, 0)).then(() => catchUp()),
    { maxAge: 30, kinds: [], key: session?.user.id ?? null, whileHidden: 'later' },
  );
  useFocusEffect(useCallback(() => () => stale(), [stale]));

  // Done once the new list is drawn: a browser otherwise keeps the reel that was on
  // screen in view when new ones appear above it.
  useEffect(() => {
    if (!toTop.current) return;
    toTop.current = false;
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [reels]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function loadMore() {
    const last = reels?.at(-1);
    if (!reels || !last || !hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await loadReels(last.created_at);
      setReels((current) => [...(current ?? []), ...next.filter((n) => !current?.some((r) => r.id === n.id))]);
      setHasMore(next.length >= PAGE);
    } catch {
      // Scrolling to the end again tries once more.
    }
    setLoadingMore(false);
  }

  function change(id: string, changes: (reel: Reel) => Partial<Reel>) {
    setReels((current) => current?.map((r) => (r.id === id ? { ...r, ...changes(r) } : r)) ?? null);
  }

  async function toggleLike(reel: Reel) {
    const liked = !reel.liked_by_me;
    change(reel.id, (r) => ({ liked_by_me: liked, like_count: Math.max(0, r.like_count + (liked ? 1 : -1)) }));
    try {
      await setLiked(reel.id, liked);
    } catch {
      change(reel.id, (r) => ({ liked_by_me: !liked, like_count: Math.max(0, r.like_count + (liked ? -1 : 1)) }));
    }
  }

  function countComments(postId: string, delta: number) {
    change(postId, (r) => ({ comment_count: Math.max(0, r.comment_count + delta) }));
  }

  function removeFromView(post: { id: string; author_id: string }, why: 'deleted' | 'reported' | 'blocked') {
    setMenuReel(null);
    setReels(
      (current) =>
        current?.filter((r) => (why === 'blocked' ? r.author_id !== post.author_id : r.id !== post.id)) ?? null,
    );
  }

  // Someone was blocked from the comments: their reels go too, and so do the comments if it was the reel's author.
  function blockedFromComments(personId: string) {
    if (commentsReel?.author_id === personId) setCommentsReel(null);
    removeFromView({ id: '', author_id: personId }, 'blocked');
  }

  function openAuthorFromComments(personId: string) {
    setCommentsReel(null);
    openTrainer(personId);
  }

  return (
    <View style={styles.screen} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {focused ? <StatusBar style="light" /> : null}

      {reels && reels.length && height ? (
        <FlatList
          ref={list}
          data={reels}
          keyExtractor={(r) => r.id}
          renderItem={({ item, index }) => (
            <ReelView
              reel={item}
              height={height}
              topInset={insets.top}
              playing={focused && index === active && !menuReel}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onLike={() => toggleLike(item)}
              onComments={() => setCommentsReel(item)}
              onShare={() => setShareReel(item)}
              onMenu={() => setMenuReel(item)}
              onAuthor={!item.is_mine && trainerIds.has(item.author_id) ? () => openTrainer(item.author_id) : undefined}
              showMute={false}
            />
          )}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const index = Math.round(e.nativeEvent.contentOffset.y / height);
            onScreen.current = index;
            if (index !== active) setActive(index);
          }}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          onEndReached={loadMore}
          onEndReachedThreshold={2}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={BRAND.white} />}
        />
      ) : null}

      {reels && !reels.length ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="film-outline" size={28} color={BRAND.white} />
          </View>
          <Text variant="headline" style={styles.onVideo}>
            {t('client.social.reels.empty.title')}
          </Text>
          <Text variant="callout" style={styles.emptyText}>
            {t('client.social.reels.empty.message')}
          </Text>
          <Button title={t('client.social.reels.post')} icon="camera-outline" onPress={newReel} />
        </View>
      ) : null}
      {!reels && !error && slow ? (
        <ActivityIndicator color={withAlpha(BRAND.white, 0.6)} style={StyleSheet.absoluteFill} />
      ) : null}
      {error ? (
        <View style={styles.empty}>
          <Text variant="callout" style={styles.emptyText}>
            {error}
          </Text>
          <OnVideoButton title={t('client.social.reels.tryAgain')} onPress={refresh} loading={refreshing} />
        </View>
      ) : null}

      {/* A soft fade at the top keeps the title and buttons readable on any video. */}
      <View style={[styles.topScrim, { height: insets.top + 96 }, TOP_FADE]} pointerEvents="none" />
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]} pointerEvents="box-none">
        <Text variant="title" style={styles.onVideo} accessibilityRole="header">
          {t('client.social.reels.title')}
        </Text>
        <View style={styles.headerButtons}>
          {/* Phones pull down to refresh; a mouse can't, so a computer gets a button. */}
          {Platform.OS === 'web' && reels ? (
            <TopButton
              icon="refresh-outline"
              label={t('client.social.reels.refresh')}
              onPress={refresh}
              loading={refreshing}
            />
          ) : null}
          {reels?.length ? (
            <TopButton
              icon={muted ? 'volume-mute-outline' : 'volume-high-outline'}
              label={muted ? t('client.social.reels.soundOn') : t('client.social.reels.soundOff')}
              onPress={() => setMuted((m) => !m)}
            />
          ) : null}
          <TopButton icon="camera-outline" label={t('client.social.reels.post')} onPress={newReel} />
        </View>
      </View>

      <PostMenu post={menuReel} kind="reel" onClose={() => setMenuReel(null)} onRemoved={removeFromView} />
      <CommentsSheet
        reel={commentsReel}
        onClose={() => setCommentsReel(null)}
        onCountChange={countComments}
        // The tab bar below already keeps clear of the phone's bottom bar.
        bottomInset={0}
        onBlocked={blockedFromComments}
        isTrainer={(id) => trainerIds.has(id)}
        onOpenAuthor={openAuthorFromComments}
      />
      <ShareSheet reel={shareReel} onClose={() => setShareReel(null)} />
    </View>
  );
}

// A white outline icon on the video, 44 across for the finger.
function TopButton({
  icon,
  label,
  onPress,
  loading,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={loading ? { busy: true } : undefined}
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}>
      {loading ? <ActivityIndicator color={BRAND.white} /> : <Ionicons name={icon} size={24} color={BRAND.white} />}
    </Pressable>
  );
}

// Reels are always white on black, whatever the app's theme.
const FADE = `linear-gradient(to bottom, ${withAlpha(BRAND.iron, 0.55)}, ${withAlpha(BRAND.iron, 0)})`;
const TOP_FADE = (
  Platform.OS === 'web' ? { backgroundImage: FADE } : { experimental_backgroundImage: FADE }
) as ViewStyle;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BRAND.iron,
  },
  topScrim: {
    position: 'absolute',
    start: 0,
    end: 0,
    top: 0,
  },
  // The title at the start, the buttons at the end (they carry their own 44 wide targets, so less padding there).
  header: {
    position: 'absolute',
    start: 0,
    end: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingStart: Spacing.gutter,
    paddingEnd: Spacing.two,
    paddingBottom: Spacing.two,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onVideo: {
    color: BRAND.white,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.tight,
    padding: Spacing.four,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: withAlpha(BRAND.white, 0.12),
  },
  emptyText: {
    color: withAlpha(BRAND.white, 0.75),
    textAlign: 'center',
    maxWidth: 320,
    marginBottom: Spacing.two,
  },
});
