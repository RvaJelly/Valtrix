import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';

import { LtrOnly } from '@/components/dir';
import { Text } from '@/components/ui';
import { VideoViewer } from '@/components/video-viewer';
import { Colors, fontOf, Radius, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { saveVideo } from '@/lib/save-video';
import { videoFileName, videoLink } from '@/lib/workout-videos';

// What the message under the video says, by key: it is drawn in the language on screen.
type Message = { key: Key; ok: boolean };

// On a computer the video goes to the downloads folder, so it says Download there.
const WEB = Platform.OS === 'web';

// A workout video from the trainer: watch it full screen, or save it to the phone. Quiet on
// purpose: the screen's one orange button is Start. `kind` says which video it is: the whole workout's
// (a follow-along) or an exercise's demo. `title` is the workout's or exercise's name, for the viewer and the file.
export function PlanVideo({ path, kind, title }: { path: string; kind: 'workout' | 'demo'; title: string }) {
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  // In a narrow column (an exercise row) Save shows as its icon only, so the label keeps one line.
  const [narrow, setNarrow] = useState(false);

  async function save() {
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveVideo(await videoLink(path), videoFileName(title, path));
      if (result === 'denied') setMessage({ key: 'client.workouts.video.denied', ok: false });
      else {
        haptic.success();
        setMessage({
          key: WEB ? 'client.workouts.video.savedDownloads' : 'client.workouts.video.savedPhone',
          ok: true,
        });
      }
    } catch {
      setMessage({ key: 'client.workouts.video.saveFailed', ok: false });
    }
    setSaving(false);
  }

  return (
    <View style={{ gap: Spacing.two }}>
      <View style={styles.row} onLayout={(e) => setNarrow(e.nativeEvent.layout.width < 300)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('client.workouts.video.play', { kind })}
          onPress={() => {
            haptic.tap();
            setPlaying(true);
          }}
          style={({ pressed }) => [styles.play, pressed && { opacity: 0.7 }]}>
          {/* A play button never flips; the nudge centres the triangle by eye. */}
          <LtrOnly style={styles.playIcon}>
            <Ionicons name="play" size={16} color={Colors.text} style={{ marginStart: 2 }} />
          </LtrOnly>
          <Text variant="callout" numberOfLines={2} style={{ flexShrink: 1, ...fontOf('textMedium') }}>
            {t('client.workouts.video.label', { kind })}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            WEB ? t('client.workouts.video.download', { kind }) : t('client.workouts.video.save', { kind })
          }
          onPress={save}
          testID="plan-video-save"
          disabled={saving}
          style={({ pressed }) => [
            styles.save,
            narrow && styles.saveIcon,
            pressed && { backgroundColor: Colors.tint },
          ]}>
          {saving ? (
            <ActivityIndicator size="small" color={Colors.textSecondary} />
          ) : (
            <Ionicons name="download-outline" size={18} color={Colors.textSecondary} />
          )}
          {narrow ? null : (
            <Text variant="footnote" tone="secondary">
              {saving
                ? t(WEB ? 'client.workouts.video.downloading' : 'client.workouts.video.saving')
                : t(WEB ? 'client.workouts.video.downloadButton' : 'client.workouts.video.saveButton')}
            </Text>
          )}
        </Pressable>
      </View>
      {message ? (
        <View style={styles.message}>
          <Ionicons
            name={message.ok ? 'checkmark-circle' : 'alert-circle-outline'}
            size={16}
            color={message.ok ? Colors.success : Colors.danger}
          />
          <Text
            variant="footnote"
            tone={message.ok ? 'success' : 'danger'}
            style={{ flex: 1 }}
            testID="plan-video-message">
            {t(message.key)}
          </Text>
        </View>
      ) : null}
      <VideoViewer path={playing ? path : null} title={title} onClose={() => setPlaying(false)} />
    </View>
  );
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  play: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 44,
  },
  playIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
    paddingHorizontal: Spacing.tight,
    borderRadius: Radius.medium,
  },
  saveIcon: {
    width: 44,
    paddingHorizontal: 0,
    justifyContent: 'center',
    borderRadius: 22,
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
}));
