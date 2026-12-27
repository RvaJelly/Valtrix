import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, View } from 'react-native';

import { Button, ErrorText, IconButton, Text } from '@/components/ui';
import { VideoViewer } from '@/components/video-viewer';
import { Colors, Radius, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { Ionicons } from '@/lib/ionicons';
import {
  addVideoHint,
  pickWorkoutVideo,
  removeUnusedVideos,
  removeWorkoutVideos,
  uploadWorkoutVideo,
  VideoError,
  videoTip,
} from '@/lib/workout-videos';

type Props = {
  // What the video is called here, like "Demo video" or "Workout video".
  label: string;
  // What a screen reader says for playing it ("Play workout video"); "Play <label>" when left out.
  spoken?: string;
  path: string | null;
  // Saves the new video (or null to remove it). Returns a message when that didn't work.
  onChange: (path: string | null) => Promise<string | null>;
  // A video that shows while this one is empty, like the exercise's own demo.
  fallback?: { path: string; note: string } | null;
  // Name for the full-screen player.
  title?: string;
  // Say the size limit on the empty row. Off where the page says it once for several videos.
  hint?: boolean;
};

// Ask where the video comes from. Browsers only have "choose a file".
function askSource(): Promise<'camera' | 'library' | null> {
  if (Platform.OS === 'web') return Promise.resolve('library');
  return new Promise((resolve) =>
    Alert.alert(t('coach.programs.video.add'), videoTip(), [
      { text: t('coach.programs.video.record'), onPress: () => resolve('camera') },
      { text: t('coach.programs.video.choose'), onPress: () => resolve('library') },
      { text: t('coach.programs.video.cancel'), style: 'cancel', onPress: () => resolve(null) },
    ]),
  );
}

// Add, play, replace or remove one workout video. Clients with the workout in their
// plan can watch it in the Voltrix app and save it to their phone.
export function WorkoutVideo({ label, spoken, path, onChange, fallback, title, hint = true }: Props) {
  const { session } = useAuth();
  const [busy, setBusy] = useState<'preparing' | 'uploading' | 'removing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const shown = path ?? fallback?.path ?? null;

  async function add() {
    const userId = session?.user.id;
    if (!userId || busy) return;
    setError(null);
    const from = await askSource();
    if (!from) return;
    // A phone can take a while to get a chosen video ready after the picker closes.
    // (A browser's file chooser may never say it was closed, so not there.)
    if (Platform.OS !== 'web') setBusy('preparing');
    try {
      const video = await pickWorkoutVideo(from);
      if (!video) {
        setBusy(null);
        return;
      }
      setBusy('uploading');
      const uploaded = await uploadWorkoutVideo(userId, video);
      const problem = await onChange(uploaded);
      if (problem) {
        await removeWorkoutVideos([uploaded]);
        setError(problem);
      } else {
        // The old video goes, unless a copy of this workout still uses it.
        await removeUnusedVideos([path]);
      }
    } catch (e) {
      setError(e instanceof VideoError ? e.message : t('coach.programs.video.addFailed'));
    }
    setBusy(null);
  }

  async function remove() {
    if (!path || busy) return;
    const ok = await confirm(
      t('coach.programs.video.remove.title'),
      t('coach.programs.video.remove.message'),
      t('coach.programs.video.remove.confirm'),
    );
    if (!ok) return;
    setError(null);
    setBusy('removing');
    const problem = await onChange(null);
    if (problem) setError(problem);
    else await removeUnusedVideos([path]);
    setBusy(null);
  }

  return (
    <View style={{ gap: Spacing.two }}>
      {busy === 'preparing' || busy === 'uploading' ? (
        <View style={styles.row}>
          <View style={styles.icon}>
            <ActivityIndicator color={Colors.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="rowTitle">
              {busy === 'preparing' ? t('coach.programs.video.preparing') : t('coach.programs.video.uploading')}
            </Text>
            <Text variant="footnote" tone="secondary">
              {t('coach.programs.video.keepOpen')}
            </Text>
          </View>
        </View>
      ) : shown ? (
        // The buttons have a row of their own under the name, where its words start, so a long name keeps the width.
        <View style={{ gap: Spacing.one }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={spoken ?? t('coach.programs.video.play', { name: label })}
            onPress={() => setPlaying(shown)}
            style={[styles.row, pointer]}>
            {({ pressed }) => (
              <>
                <View style={[styles.icon, pressed && { backgroundColor: Colors.tintPressed }]}>
                  <Ionicons name="play" size={18} color={Colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="rowTitle">{label}</Text>
                  <Text variant="footnote" tone="secondary">
                    {path ? t('coach.programs.video.tapToPlay') : fallback?.note}
                  </Text>
                </View>
              </>
            )}
          </Pressable>
          <View style={styles.actions}>
            {path ? (
              <Button
                title={t('coach.programs.video.replace')}
                accessibilityLabel={t('coach.programs.video.replaceSpoken')}
                variant="secondary"
                size="small"
                onPress={add}
                style={styles.action}
              />
            ) : (
              // Only the fallback (the exercise's own demo) shows: this adds one for here, and
              // leaves the exercise's video as it is.
              <Button
                title={t('coach.programs.video.useAnother')}
                accessibilityLabel={t('coach.programs.video.useAnotherSpoken')}
                variant="secondary"
                size="small"
                onPress={add}
                style={styles.action}
              />
            )}
            {path ? (
              <IconButton
                icon="trash-outline"
                tone="secondary"
                label={t('coach.programs.video.removeSpoken')}
                onPress={remove}
                disabled={busy === 'removing'}
              />
            ) : null}
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('coach.programs.video.addSpoken')}
          onPress={add}
          style={[styles.row, pointer]}>
          {({ pressed }) => (
            <>
              <View style={[styles.icon, pressed && { backgroundColor: Colors.tintPressed }]}>
                <Ionicons name="videocam-outline" size={20} color={Colors.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="rowTitle">{label}</Text>
                <Text variant="footnote" tone="secondary">
                  {hint ? addVideoHint() : t('coach.programs.video.add')}
                </Text>
              </View>
              <Ionicons name="add" size={20} color={Colors.textSecondary} />
            </>
          )}
        </Pressable>
      )}
      <ErrorText>{error}</ErrorText>
      <VideoViewer path={playing} title={title ?? label} onClose={() => setPlaying(null)} />
    </View>
  );
}

const pointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 56,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingStart: 40 + Spacing.tight, // the icon and the gap after it
  },
  action: {
    flexShrink: 1,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
}));
