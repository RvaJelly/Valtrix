import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CommunityRules } from '@/components/community-rules';
import { Button, ErrorText, Text, TextField } from '@/components/ui';
import { BRAND, Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { plainError } from '@/lib/errors';
import { Ionicons } from '@/lib/ionicons';
import { deviceKind, MediaError, pickMedia, REEL_LIMITS, type PickedMedia } from '@/lib/media';
import { useGoBack } from '@/lib/nav';
import { acceptRules, createPost, hasAcceptedRules } from '@/lib/posts';

const CAPTION_MAX = 2200;
// How long a story shows.
const STORY_HOURS = 24;

// Share a story (a photo or video that lasts 24 hours) or a reel (a short video).
export default function NewPost() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = params.kind === 'reel' ? 'reel' : 'story';
  const { session } = useAuth();
  const goBack = useGoBack();
  const [rules, setRules] = useState<'checking' | 'ask' | 'agreed'>('checking');
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState<'picking' | 'sharing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    hasAcceptedRules().then((ok) => setRules(ok ? 'agreed' : 'ask'));
  }, []);

  async function agree() {
    await acceptRules();
    setRules('agreed');
  }

  async function pick(from: 'camera' | 'library') {
    setError(null);
    setBusy('picking');
    try {
      const picked = await pickMedia(kind, from);
      if (picked) setMedia(picked);
    } catch (e) {
      setError(e instanceof MediaError ? e.message : t('client.social.post.openFailed'));
    }
    setBusy(null);
  }

  async function share() {
    if (!media || !session) return;
    setError(null);
    setBusy('sharing');
    try {
      await createPost(session.user.id, kind, media, kind === 'reel' ? caption : null);
      goBack(kind === 'reel' ? '/reels' : '/');
    } catch (e) {
      setError(plainError(e, t('client.social.post.shareFailed')));
      setBusy(null);
    }
  }

  const title = t('client.social.post.title', { kind });

  // The one main button, held at the bottom of the screen.
  const footer =
    rules === 'ask' ? (
      <Button title={t('client.social.post.agree')} onPress={agree} />
    ) : rules === 'agreed' && media ? (
      <>
        <ErrorText>{error}</ErrorText>
        <Button
          title={t('client.social.post.share', { kind })}
          onPress={share}
          loading={busy === 'sharing'}
          testID="post-share"
        />
        <Button
          title={t('client.social.post.chooseAnother')}
          variant="ghost"
          onPress={() => setMedia(null)}
          disabled={!!busy}
        />
      </>
    ) : null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {rules === 'ask' ? (
          <View style={{ gap: Spacing.tight }}>
            <Text variant="title" accessibilityRole="header">
              {t('client.social.post.rules.title')}
            </Text>
            <Text variant="callout" tone="secondary">
              {t('client.social.post.rules.intro')}
            </Text>
            <View style={{ marginTop: Spacing.two }}>
              <CommunityRules />
            </View>
          </View>
        ) : null}

        {rules === 'agreed' && !media ? (
          <View style={{ gap: Spacing.three }}>
            <View style={styles.intro}>
              <View style={styles.introIcon}>
                <Ionicons
                  name={kind === 'reel' ? 'film-outline' : 'add-circle-outline'}
                  size={28}
                  color={Colors.text}
                />
              </View>
              <Text variant="callout" tone="secondary" style={{ textAlign: 'center', maxWidth: 320 }}>
                {kind === 'reel'
                  ? t('client.social.post.reelIntro', { device: deviceKind(), ...REEL_LIMITS })
                  : t('client.social.post.storyIntro', { hours: STORY_HOURS })}
              </Text>
            </View>
            {Platform.OS !== 'web' ? (
              <Button
                title={t('client.social.post.camera', { kind })}
                icon="camera-outline"
                onPress={() => pick('camera')}
                disabled={!!busy}
              />
            ) : null}
            <Button
              title={t('client.social.post.library', { on: Platform.OS === 'web' ? 'web' : 'phone' })}
              icon="images-outline"
              variant={Platform.OS === 'web' ? 'primary' : 'secondary'}
              onPress={() => pick('library')}
              loading={busy === 'picking'}
              testID="post-choose"
            />
            <ErrorText>{error}</ErrorText>
          </View>
        ) : null}

        {rules === 'agreed' && media ? (
          <View style={{ gap: Spacing.four }}>
            <View style={styles.preview}>
              {media.type === 'image' ? (
                <Image
                  source={{ uri: media.uri }}
                  style={styles.fill}
                  contentFit="cover"
                  accessibilityLabel={t('client.social.post.photoLabel')}
                />
              ) : (
                <PreviewVideo uri={media.uri} />
              )}
            </View>
            {kind === 'reel' ? (
              <TextField
                label={t('client.social.post.caption')}
                optional
                placeholder={t('client.social.post.captionPlaceholder')}
                value={caption}
                onChangeText={setCaption}
                maxLength={CAPTION_MAX}
                multiline
                style={{ minHeight: 88, paddingTop: Spacing.three, textAlignVertical: 'top' }}
              />
            ) : null}
            {busy === 'sharing' && media.type === 'video' ? (
              <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
                {t('client.social.post.uploading')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function PreviewVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <VideoView player={player} style={{ width: '100%', height: '100%' }} contentFit="cover" nativeControls={false} />
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.section,
    gap: Spacing.four,
  },
  intro: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  introIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  preview: {
    alignSelf: 'center',
    width: '70%',
    maxWidth: 320,
    aspectRatio: 9 / 16,
    borderRadius: Radius.large,
    overflow: 'hidden',
    backgroundColor: BRAND.iron,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  footer: {
    paddingTop: Spacing.tight,
    paddingHorizontal: Spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  footerInner: {
    width: '100%',
    maxWidth: Layout.maxClient - Spacing.gutter * 2,
    alignSelf: 'center',
    gap: Spacing.two,
  },
}));
