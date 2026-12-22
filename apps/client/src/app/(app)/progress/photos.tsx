import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { PhotoViewer } from '@/components/photo-viewer';
import { SeenBy, useHasTrainer } from '@/components/seen-by';
import { Sheet } from '@/components/sheet';
import { Button, Card, ErrorText, Notice, Section, Segmented, Skeleton, Text, useDelayed } from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { weekdayDayMonth } from '@/lib/days';
import { fromDayKey, shiftDay } from '@/lib/food';
import { Ionicons } from '@/lib/ionicons';
import {
  addProgressPhoto,
  deleteProgressPhoto,
  loadFirstPhotos,
  loadPhotos,
  PhotoError,
  photoUrls,
  pickProgressPhoto,
  POSES,
  type Pose,
  type ProgressPhoto,
  type SignedPhoto,
} from '@/lib/progress';
import { serial } from '@/lib/serial';
import { dayKey } from '@/lib/sessions';

const PAGE = 30;

const POSE_INDEX: Record<Pose, number> = { front: 0, side: 1, back: 2 };

// Newest day first, then front, side, back.
function newestFirst(a: ProgressPhoto, b: ProgressPhoto) {
  if (a.day !== b.day) return a.day < b.day ? 1 : -1;
  return POSE_INDEX[a.pose] - POSE_INDEX[b.pose];
}

// The photo helpers' own problems (PhotoError) are written for people; anything else gets a plain message.
function photoError(e: unknown, fallback: string) {
  return e instanceof PhotoError ? e.message : fallback;
}

// A full page may have cut its oldest day short, so that day waits for the next page.
function splitPage(page: ProgressPhoto[]) {
  if (page.length < PAGE) return { shown: page, before: null };
  const oldest = page.at(-1)!.day;
  const shown = page.filter((p) => p.day !== oldest);
  return { shown, before: shiftDay(oldest, 1) };
}

type Target = { day: string; pose: Pose; replacing: ProgressPhoto | null };

// The client's progress photos: today's front, side and back, first and latest side by side,
// and every earlier day.
export default function ProgressPhotos() {
  // Who sees what's logged here: the person's trainers, or only them until they have one.
  const trainer = useHasTrainer();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const today = dayKey(new Date());
  const [photos, setPhotos] = useState<ProgressPhoto[] | null>(null);
  // The first photo of each pose, from the database; null until it has answered (the photos
  // load with it, so a null here after they arrive means it failed).
  const [firsts, setFirsts] = useState<ProgressPhoto[] | null>(null);
  // Where the next "Show older" page starts; null when there is nothing older.
  const [before, setBefore] = useState<string | null>(null);
  const [links, setLinks] = useState<Map<string, SignedPhoto>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [compare, setCompare] = useState<Pose>('front');
  // The slot a photo is being picked for, and the one being uploaded.
  const [target, setTarget] = useState<Target | null>(null);
  // A choice made in the sheet, waiting for it to close (iPhone).
  const [picking, setPicking] = useState<{ slot: Target; from: 'camera' | 'library' } | null>(null);
  const [uploading, setUploading] = useState<{ day: string; pose: Pose } | null>(null);
  const [viewing, setViewing] = useState<ProgressPhoto | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useMemo(
    () =>
      serial(async (current) => {
        const [page, first] = await Promise.all([
          loadPhotos(PAGE).catch(() => null),
          loadFirstPhotos().catch(() => null),
        ]);
        const signed = page ? await photoUrls([...page, ...(first ?? [])].map((p) => p.path)).catch(() => null) : null;
        if (!current()) return;
        if (page) {
          const { shown, before: next } = splitPage(page);
          setPhotos(shown);
          setBefore(next);
        }
        if (first) setFirsts(first);
        if (signed) setLinks((old) => new Map([...old, ...signed]));
        setError(page ? null : t('client.progress.photos.loadFailed'));
      }),
    [],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useChatEvents((event) => {
    if (event.type === 'reconnected') load();
  });

  async function refresh() {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }

  async function showOlder() {
    if (!before || loadingOlder) return;
    setLoadingOlder(true);
    setProblem(null);
    try {
      const page = await loadPhotos(PAGE, before);
      const signed = await photoUrls(page.map((p) => p.path)).catch(() => null);
      const { shown, before: next } = splitPage(page);
      setPhotos((old) => {
        const seen = new Set((old ?? []).map((p) => p.id));
        return [...(old ?? []), ...shown.filter((p) => !seen.has(p.id))];
      });
      setBefore(next);
      if (signed) setLinks((old) => new Map([...old, ...signed]));
    } catch {
      setProblem(t('client.progress.photos.olderFailed'));
    }
    setLoadingOlder(false);
  }

  function choose(from: 'camera' | 'library') {
    const slot = target;
    setTarget(null);
    if (!slot) return;
    // On an iPhone the picker can't open while the sheet is still sliding away, so it waits
    // for the sheet. A browser only opens its file chooser straight from the tap.
    if (Platform.OS === 'ios') setPicking({ slot, from });
    else addPhoto(slot, from);
  }

  async function addPhoto(slot: Target, from: 'camera' | 'library') {
    if (!userId) return;
    setProblem(null);
    try {
      const picked = await pickProgressPhoto(from);
      if (!picked) return;
      setUploading({ day: slot.day, pose: slot.pose });
      const saved = await addProgressPhoto(userId, slot.day, slot.pose, picked, slot.replacing);
      const signed = await photoUrls([saved.path]).catch(() => null);
      if (signed) setLinks((old) => new Map([...old, ...signed]));
      setPhotos((old) =>
        [...(old ?? []).filter((p) => !(p.day === saved.day && p.pose === saved.pose)), saved].sort(newestFirst),
      );
      setFirsts((old) => {
        if (!old) return old;
        const first = old.find((p) => p.pose === saved.pose);
        if (first && first.day < saved.day) return old;
        return [...old.filter((p) => p.pose !== saved.pose), saved];
      });
    } catch (e) {
      setProblem(photoError(e, t('client.progress.photos.addFailed')));
    } finally {
      setUploading(null);
    }
  }

  function replace(photo: ProgressPhoto) {
    setViewing(null);
    // A second window can't open while the first is still closing on an iPhone.
    setTimeout(
      () => setTarget({ day: photo.day, pose: photo.pose, replacing: photo }),
      Platform.OS === 'ios' ? 450 : 0,
    );
  }

  async function remove(photo: ProgressPhoto) {
    const sure = await confirm(
      t('client.progress.photos.deleteTitle'),
      t('client.progress.photos.deleteBody', { pose: photo.pose, day: fromDayKey(photo.day) }),
      t('client.progress.photos.delete'),
    );
    if (!sure) return;
    setBusy(true);
    setProblem(null);
    try {
      await deleteProgressPhoto(photo);
      setViewing(null);
      setPhotos((old) => (old ?? []).filter((p) => p.id !== photo.id));
      // The first photo of that pose may have been this one.
      if (firsts?.some((p) => p.id === photo.id)) {
        loadFirstPhotos().then(setFirsts, () => setFirsts(null));
      }
    } catch {
      setViewing(null);
      setProblem(t('client.progress.photos.deleteFailed'));
    }
    setBusy(false);
  }

  const todays = POSES.map((pose) => ({
    pose,
    photo: photos?.find((p) => p.day === today && p.pose === pose.key) ?? null,
  }));

  // Earlier days, newest first.
  const days: { day: string; photos: ProgressPhoto[] }[] = [];
  for (const photo of photos ?? []) {
    if (photo.day === today) continue;
    const last = days.at(-1);
    if (last && last.day === photo.day) last.photos.push(photo);
    else days.push({ day: photo.day, photos: [photo] });
  }

  const posePhotos = (photos ?? []).filter((p) => p.pose === compare);
  const latest = posePhotos[0] ?? null;
  // Only the database's first photos, or the oldest one here once every photo is loaded, can
  // be called First. Undefined while that isn't known.
  const first =
    firsts !== null || before === null
      ? ((firsts ?? []).find((p) => p.pose === compare) ?? posePhotos.at(-1) ?? null)
      : undefined;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}>
      {error ? (
        <Notice tone="danger" action={{ label: t('client.progress.tryAgain'), onPress: refresh, loading: refreshing }}>
          {error}
        </Notice>
      ) : null}

      {photos === null ? (
        error ? null : (
          <Section title={t('client.progress.photos.today')}>
            <View style={styles.row} accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
              {POSES.map((pose) => (
                <View key={pose.key} style={styles.slotWrap}>
                  <View style={styles.slot}>
                    <Skeleton height={0} radius={0} style={styles.fill} />
                  </View>
                  <Text variant="footnote" tone="secondary" style={styles.slotLabel}>
                    {t(pose.label)}
                  </Text>
                </View>
              ))}
            </View>
          </Section>
        )
      ) : (
        <Section title={t('client.progress.photos.today')}>
          <View style={styles.row}>
            {todays.map(({ pose, photo }) => {
              const link = photo ? links.get(photo.path) : undefined;
              const loading = uploading?.day === today && uploading.pose === pose.key;
              return (
                <Pressable
                  key={pose.key}
                  testID={`photo-slot-${pose.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={
                    photo
                      ? t('client.progress.photos.photoOf', { pose: pose.key, day: fromDayKey(photo.day) })
                      : t('client.progress.photos.add', { pose: pose.key })
                  }
                  disabled={loading}
                  onPress={() =>
                    photo ? setViewing(photo) : setTarget({ day: today, pose: pose.key, replacing: null })
                  }
                  style={styles.slotWrap}>
                  <View style={[styles.slot, !photo && styles.emptySlot]}>
                    {loading ? (
                      <ActivityIndicator color={Colors.textSecondary} />
                    ) : photo && link ? (
                      <Image source={{ uri: link.url, cacheKey: photo.path }} style={styles.fill} contentFit="cover" />
                    ) : photo ? (
                      <Ionicons name="image-outline" size={28} color={Colors.textSecondary} />
                    ) : (
                      <Ionicons name="add" size={28} color={Colors.text} />
                    )}
                  </View>
                  <Text variant="footnote" tone="secondary" style={styles.slotLabel}>
                    {t(pose.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <ErrorText>{problem}</ErrorText>
        </Section>
      )}

      {photos === null ? (
        !error ? (
          <Loading />
        ) : null
      ) : (
        <>
          <Section title={t('client.progress.photos.compare')}>
            <Card style={{ gap: Spacing.gutter }}>
              <Segmented
                options={POSES.map((p) => ({ value: p.key, label: t(p.label) }))}
                value={compare}
                onChange={setCompare}
              />
              {first === undefined ? (
                <Notice
                  tone="danger"
                  onCard
                  action={{
                    label: t('client.progress.tryAgain'),
                    onPress: refresh,
                    loading: refreshing,
                    testID: 'photos-first-retry',
                  }}>
                  {t('client.progress.photos.firstFailed')}
                </Notice>
              ) : latest && first && first.id !== latest.id ? (
                <View style={styles.row}>
                  {[first, latest].map((photo, i) => (
                    <Thumb
                      key={photo.id}
                      photo={photo}
                      link={links.get(photo.path)}
                      label={t('client.progress.photos.compareLabel', {
                        which: i === 0 ? 'first' : 'latest',
                        day: fromDayKey(photo.day),
                      })}
                      onPress={() => setViewing(photo)}
                    />
                  ))}
                </View>
              ) : (
                <Text variant="callout" tone="secondary">
                  {latest
                    ? t('client.progress.photos.addAnother', { pose: compare })
                    : t('client.progress.photos.none', { pose: compare })}
                </Text>
              )}
            </Card>
          </Section>

          {days.length ? (
            <Section title={t('client.progress.photos.earlier')}>
              {days.map(({ day, photos: dayPhotos }) => (
                <View key={day} style={{ gap: Spacing.two, marginBottom: Spacing.two }}>
                  <Text variant="footnote" style={{ ...fontOf('textSemi') }}>
                    {weekdayDayMonth(day)}
                  </Text>
                  <View style={styles.row}>
                    {dayPhotos.map((photo) => (
                      <Thumb
                        key={photo.id}
                        photo={photo}
                        link={links.get(photo.path)}
                        label={t(POSES[POSE_INDEX[photo.pose]].label)}
                        onPress={() => setViewing(photo)}
                      />
                    ))}
                    {/* Keeps the thumbnails the same size on a day with fewer than 3. */}
                    {Array.from({ length: 3 - dayPhotos.length }, (_, i) => (
                      <View key={i} style={styles.slotWrap} />
                    ))}
                  </View>
                </View>
              ))}
              {before ? (
                <Button
                  title={t('client.progress.photos.older')}
                  variant="secondary"
                  onPress={showOlder}
                  loading={loadingOlder}
                  testID="photos-older"
                />
              ) : null}
            </Section>
          ) : null}
        </>
      )}

      <SeenBy trainer={trainer} photos />

      <Sheet
        visible={!!target}
        onClose={() => setTarget(null)}
        onClosed={() => {
          if (!picking) return;
          setPicking(null);
          addPhoto(picking.slot, picking.from);
        }}
        title={target ? t('client.progress.photos.sheetTitle', { pose: target.pose }) : undefined}>
        {Platform.OS !== 'web' ? (
          <Button title={t('client.progress.photos.takePhoto')} onPress={() => choose('camera')} />
        ) : null}
        <Button
          title={t('client.progress.photos.library')}
          variant={Platform.OS === 'web' ? 'primary' : 'secondary'}
          onPress={() => choose('library')}
        />
      </Sheet>

      <PhotoViewer photo={viewing} onClose={() => setViewing(null)} onReplace={replace} onDelete={remove} busy={busy} />
    </ScrollView>
  );
}

function Thumb({
  photo,
  link,
  label,
  onPress,
}: {
  photo: ProgressPhoto;
  link: SignedPhoto | undefined;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('client.progress.photos.photoOf', { pose: photo.pose, day: fromDayKey(photo.day) })}
      onPress={onPress}
      style={styles.slotWrap}>
      <View style={styles.slot}>
        {link ? (
          <Image source={{ uri: link.url, cacheKey: photo.path }} style={styles.fill} contentFit="cover" />
        ) : (
          <Ionicons name="image-outline" size={28} color={Colors.textSecondary} />
        )}
      </View>
      <Text variant="footnote" tone="secondary" style={styles.slotLabel}>
        {label}
      </Text>
    </Pressable>
  );
}

// The compare card's shape while the photos load, after a short wait so fast loads show nothing.
function Loading() {
  const shown = useDelayed();
  return shown ? <Skeleton height={280} radius={Radius.large} /> : null;
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.gutter,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  slotWrap: {
    flex: 1,
    gap: Spacing.two,
  },
  slot: {
    aspectRatio: 3 / 4,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  emptySlot: {
    backgroundColor: Colors.tint,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  slotLabel: {
    textAlign: 'center',
    ...fontOf('textMedium'),
  },
}));
