import { ActivityIndicator, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { LtrOnly } from '@/components/dir';
import { Text } from '@/components/ui';
import { VerifiedMark } from '@/components/verified-badge';
import { Colors, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';
import type { Reel } from '@/lib/posts';

// A reel sent in a chat, shown in the message bubble. Tapping the bubble opens it.
// `reel` is undefined while it loads and null when it was deleted or can't be seen.
export function ReelCard({ reel, mine }: { reel: Reel | null | undefined; mine: boolean }) {
  if (reel === null) {
    return (
      <View style={styles.gone}>
        <Ionicons name="film-outline" size={22} color={mine ? Colors.onBubble : Colors.textSecondary} />
        <Text style={[styles.goneText, mine && { color: Colors.onBubble }]}>{t('shared.social.card.gone')}</Text>
      </View>
    );
  }
  const name = reel ? reel.author_name || t('shared.social.member') : '';
  return (
    <View style={{ gap: Spacing.one }}>
      <View style={styles.tile}>
        {reel ? (
          <>
            {/* A play button never flips; the nudge centres the triangle by eye. */}
            <LtrOnly style={styles.play}>
              <Ionicons name="play" size={30} color="#FFFFFF" style={{ marginStart: 3 }} />
            </LtrOnly>
            <View style={styles.badge}>
              <Ionicons name="film" size={14} color="#FFFFFF" />
              <Text style={styles.badgeText}>{t('shared.social.card.badge')}</Text>
            </View>
            <View style={styles.author}>
              <Avatar url={reel.author_avatar} name={reel.author_name} size={26} />
              <Text style={styles.authorName} numberOfLines={1}>
                {name}
              </Text>
              <VerifiedMark id={reel.author_id} size={13} color="#FFFFFF" standalone />
            </View>
          </>
        ) : (
          <ActivityIndicator color="#FFFFFF" />
        )}
      </View>
      {reel?.caption ? (
        <Text style={[styles.caption, mine && { color: Colors.onBubble }]} numberOfLines={2}>
          {reel.caption}
        </Text>
      ) : null}
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } };

const styles = themed(() => ({
  tile: {
    width: 200,
    height: 250,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#14141A',
  },
  play: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  badge: {
    position: 'absolute',
    top: Spacing.two,
    start: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  author: {
    position: 'absolute',
    start: Spacing.two,
    end: Spacing.two,
    bottom: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  authorName: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    ...shadow,
  },
  caption: {
    maxWidth: 200,
    color: Colors.text,
    fontSize: 14,
    lineHeight: 19,
    paddingHorizontal: Spacing.one,
  },
  gone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  goneText: {
    flexShrink: 1,
    color: Colors.textSecondary,
    fontSize: 15,
    fontStyle: 'italic',
  },
}));
