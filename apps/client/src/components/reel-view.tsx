import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';

import { Avatar } from '@/components/avatar';
import { Text } from '@/components/ui';
import { VerifiedMark } from '@/components/verified-badge';
import { BRAND, fontOf, Spacing, Tabular, themed, withAlpha } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { mediaUrl, timeAgo, type Reel } from '@/lib/posts';
import { compactCount, whoOf } from '@/lib/social';
import { cachedVideo } from '@/lib/media-cache';

type Props = {
  reel: Reel;
  height: number;
  topInset: number;
  // Space taken by the phone's own bar at the bottom (home indicator or Back/Home buttons).
  // 0 on the Reels tab, where the tab bar already keeps clear of it.
  bottomInset?: number;
  playing: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onLike: () => void;
  onComments: () => void;
  onShare: () => void;
  onMenu: () => void;
  // Set when the author is a trainer: their name opens their profile.
  onAuthor?: () => void;
  // The small muted sign at the top end corner. Off where the screen's own bar has a sound button.
  showMute?: boolean;
};

function setPlayerMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

// One reel filling the screen, with Like, Comment, Share and "..." down the end side (the right, or the left in a
// right-to-left language) like Instagram and TikTok. Tap the video to turn the sound on or off.
export function ReelView({
  reel,
  height,
  topInset,
  bottomInset = 0,
  playing,
  muted,
  onToggleMute,
  onLike,
  onComments,
  onShare,
  onMenu,
  onAuthor,
  showMute = true,
}: Props) {
  // Kept on the phone once played: scrolling back to a reel, or seeing it again on another day,
  // plays it from the phone with no new download.
  const player = useVideoPlayer(cachedVideo(mediaUrl(reel.media_path), reel.id), (p) => {
    p.loop = true;
    p.muted = muted;
  });
  // The reel whose video could play, by id. It stays: a video that loops or waits for more keeps its last picture, so
  // the spinner shows only until the first one.
  const [readyId, setReadyId] = useState<string | null>(null);
  const ready = readyId === reel.id;
  const name = reel.author_name || t('shared.social.member');
  const named = { who: whoOf(reel.author_name), name: reel.author_name ?? '' };
  // A phone reel is tall. In a landscape window (a computer) it is shown whole, with black at the
  // sides, instead of cropped to its middle.
  const landscape = useWindowDimensions().width > height;

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') setReadyId(reel.id);
  });

  useEffect(() => {
    setPlayerMuted(player, muted);
  }, [player, muted]);

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  return (
    <View style={{ height, backgroundColor: BRAND.iron }} testID="reel-view">
      <VideoView
        player={player}
        style={styles.video}
        contentFit={landscape ? 'contain' : 'cover'}
        nativeControls={false}
      />
      {!ready ? <ActivityIndicator color={withAlpha(BRAND.white, 0.6)} style={StyleSheet.absoluteFill} /> : null}
      {/* A soft dark fade at the bottom keeps the name and caption readable on any video. */}
      <View style={[styles.scrim, SCRIM]} pointerEvents="none" />
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={muted ? t('shared.social.reel.soundOn') : t('shared.social.reel.soundOff')}
        onPress={onToggleMute}
      />

      {muted && showMute ? (
        <View style={[styles.mute, { top: topInset + 56 }]} pointerEvents="none">
          <Ionicons name="volume-mute-outline" size={16} color={BRAND.white} />
        </View>
      ) : null}

      <View style={[styles.side, { bottom: bottomInset + Spacing.four }]}>
        <Action
          icon={reel.liked_by_me ? 'heart' : 'heart-outline'}
          label={reel.liked_by_me ? t('shared.social.reel.unlike') : t('shared.social.reel.like')}
          selected={reel.liked_by_me}
          count={reel.like_count ? compactCount(reel.like_count) : undefined}
          onPress={onLike}
        />
        <Action
          icon="chatbubble-outline"
          label={t('shared.social.reel.comments')}
          count={reel.comment_count ? compactCount(reel.comment_count) : undefined}
          onPress={onComments}
        />
        <Action icon="paper-plane-outline" label={t('shared.social.reel.share')} onPress={onShare} />
        <Action icon="ellipsis-horizontal" label={t('shared.social.reel.more')} onPress={onMenu} />
      </View>

      <View style={[styles.info, { bottom: bottomInset + Spacing.four }]} pointerEvents="box-none">
        <Pressable
          accessibilityRole={onAuthor ? 'button' : undefined}
          accessibilityLabel={onAuthor ? t('shared.social.seeProfile', named) : undefined}
          onPress={onAuthor}
          disabled={!onAuthor}
          pointerEvents={onAuthor ? 'auto' : 'none'}
          hitSlop={6}
          style={styles.author}>
          <Avatar url={reel.author_avatar} name={reel.author_name} size={32} />
          {/* A name is cut short; the app's own words ("You", someone with no name) take a second line. */}
          <Text variant="callout" numberOfLines={reel.is_mine || named.who !== 'named' ? 2 : 1} style={styles.name}>
            {reel.is_mine ? t('shared.social.you') : name}
          </Text>
          {reel.is_mine ? null : <VerifiedMark id={reel.author_id} color={BRAND.white} standalone />}
          <Text variant="footnote" style={styles.time}>
            {timeAgo(reel.created_at)}
          </Text>
        </Pressable>
        {reel.caption ? (
          <View pointerEvents="none">
            <Text variant="callout" style={styles.caption} numberOfLines={3}>
              {reel.caption}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// A round, see-through dark button with a white outline icon, so it stands out on any video, and
// its count under it (none at 0).
function Action({
  icon,
  label,
  selected,
  count,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  selected?: boolean;
  count?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
      <View style={styles.circle}>
        <Ionicons name={icon} size={24} color={BRAND.white} />
      </View>
      {count ? (
        <Text variant="footnote" style={styles.count}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

// Reels are always white on black, whatever the app's theme.
const FADE = `linear-gradient(to bottom, ${withAlpha(BRAND.iron, 0)}, ${withAlpha(BRAND.iron, 0.65)})`;
const SCRIM = (Platform.OS === 'web' ? { backgroundImage: FADE } : { experimental_backgroundImage: FADE }) as ViewStyle;

// themed(), not a fixed sheet: the fonts follow the language on screen (DESIGN 6.2).
const styles = themed(() => ({
  // A width and height, not just the four edges: on the web the video is a <video> tag,
  // which otherwise keeps its own size and shows only its top-left corner.
  video: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: '100%',
    height: '100%',
  },
  scrim: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    height: '45%',
  },
  mute: {
    position: 'absolute',
    end: Spacing.three,
    padding: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  side: {
    position: 'absolute',
    end: Spacing.tight,
    alignItems: 'center',
    gap: Spacing.three,
  },
  action: {
    alignItems: 'center',
    gap: Spacing.one,
    minWidth: 48,
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  count: {
    color: BRAND.white,
    ...fontOf('textMedium'),
    ...Tabular,
  },
  info: {
    position: 'absolute',
    start: Spacing.gutter,
    end: 76,
    gap: Spacing.two,
  },
  author: {
    alignSelf: 'flex-start',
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
  caption: {
    color: BRAND.white,
  },
}));
