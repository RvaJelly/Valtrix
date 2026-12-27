import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { fitFont, Text } from '@/components/ui';
import { VerifiedMark } from '@/components/verified-badge';
import { Colors, Spacing, themed, Type } from '@/constants/theme';
import { t } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';
import type { StoryGroup } from '@/lib/posts';
import { whoOf } from '@/lib/social';

const SIZE = 56;
// Ring and gap around the photo, so every circle takes the same room.
const OUTER = SIZE + 8;

// The row of story circles at the top of Home, like Instagram. A ring in the text colour means there
// is a story this phone hasn't shown yet; a thin grey one, a story already seen. Not orange: the
// screen's one orange mark belongs to its main action.
export function StoriesRow({
  groups,
  seen,
  me,
}: {
  groups: StoryGroup[];
  seen: Set<string>;
  me: { name: string | null; avatar: string | null };
}) {
  const { fontScale } = useWindowDimensions();
  // Under the circle of someone without a name: whole and no wider than the circle, a little smaller where a language
  // needs a longer word.
  const noName = t('shared.social.stories.noName');
  const noNameSize = fitFont(noName, OUTER, Type.footnote.fontSize ?? 13, fontScale, 'footnote');
  const mine = groups.find((g) => g.is_mine);
  const others = groups.filter((g) => !g.is_mine);
  const addStory = () => router.push({ pathname: '/posts/new', params: { kind: 'story' } });
  const open = (author: string) => router.push({ pathname: '/stories/[author]', params: { author } });

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={styles.row}>
      {/* Wider than the circle when it needs to be, so "Your story" stays whole with large text. */}
      <View style={[styles.item, styles.mine]}>
        <View style={styles.circle}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mine ? t('shared.social.stories.yours') : t('shared.social.stories.add')}
            onPress={mine ? () => open(mine.author_id) : addStory}>
            <Ring state={mine ? 'unseen' : 'none'}>
              <Avatar url={me.avatar} name={me.name} size={SIZE} />
            </Ring>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('shared.social.stories.add')}
            onPress={addStory}
            hitSlop={10}
            style={styles.plus}>
            <Ionicons name="add" size={14} color={Colors.background} />
          </Pressable>
        </View>
        <Text
          variant="footnote"
          style={[styles.name, styles.mineName]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {t('shared.social.stories.yours')}
        </Text>
      </View>
      {others.map((g) => {
        const unseen = g.stories.some((s) => !seen.has(s.id));
        // Someone without a name: a word of its own under the circle, not the first word of “Voltrix member”.
        const named = { who: whoOf(g.author_name), name: g.author_name ?? '' };
        return (
          <Pressable
            key={g.author_id}
            accessibilityRole="button"
            accessibilityLabel={t(unseen ? 'shared.social.stories.storyNew' : 'shared.social.stories.story', named)}
            onPress={() => open(g.author_id)}
            style={styles.item}>
            <Ring state={unseen ? 'unseen' : 'seen'}>
              <Avatar url={g.author_avatar} name={g.author_name} size={SIZE} />
            </Ring>
            <Text
              variant="footnote"
              tone={unseen ? 'primary' : 'secondary'}
              style={[styles.name, named.who === 'named' ? null : { fontSize: noNameSize }]}
              numberOfLines={1}>
              {named.who === 'named' ? named.name.split(' ')[0] : noName}
              <VerifiedMark id={g.author_id} size={11} />
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Ring({ state, children }: { state: 'unseen' | 'seen' | 'none'; children: ReactNode }) {
  return (
    <View
      style={[
        styles.ring,
        state === 'unseen'
          ? { borderWidth: 2, padding: 2, borderColor: Colors.text }
          : { borderWidth: 1, padding: 3, borderColor: state === 'seen' ? Colors.borderStrong : 'transparent' },
      ]}>
      {children}
    </View>
  );
}

const styles = themed(() => ({
  // The row runs to the screen's edges while its first circle lines up with the page.
  bleed: {
    marginHorizontal: -Spacing.gutter,
    flexGrow: 0,
  },
  row: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.gutter,
  },
  item: {
    width: OUTER + 4,
    alignItems: 'center',
    gap: 6,
  },
  mine: {
    width: 'auto',
    minWidth: OUTER + 4,
  },
  circle: {
    width: OUTER + 4,
    alignItems: 'center',
  },
  mineName: {
    maxWidth: OUTER + 32,
  },
  ring: {
    width: OUTER,
    height: OUTER,
    borderRadius: OUTER / 2,
  },
  plus: {
    position: 'absolute',
    end: 0,
    top: OUTER - 22,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.text,
  },
  name: {
    maxWidth: OUTER + 8,
    textAlign: 'center',
  },
}));
