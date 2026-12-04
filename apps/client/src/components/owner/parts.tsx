import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Chips } from '@/components/chips';
import { Sheet } from '@/components/sheet';
import {
  Button,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  Text,
  Toggle,
  useDelayed,
  type IconName,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { plainError } from '@/lib/errors';
import { dayMonthShort, inEnglish, longDate, monthYear, shortDate, time24 } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { OWNER_ONLY, OwnerError, type Plan } from '@/lib/owner';
import { REASONS, type ReasonCode } from '@/lib/owner-rules';
import { mediaUrl } from '@/lib/posts';
import { dayFromKey, HOME_ZONE, zonedParts } from '@/lib/zones';

// Pieces every Owner centre screen uses: words for dates and plans, the refusal sentences, loading and
// error states, the reason chips, a day picker and the media preview with its blur. Identical in both apps.

export const MFA = 'Confirm it’s you with your authenticator app first.';

// Today in South Africa ('YYYY-MM-DD'): the Terms count notice in South African business days.
export const todaySA = () => zonedParts(new Date(), HOME_ZONE).day;

// "Tue 18 Oct, 16:20"
export function when(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${inEnglish(() => shortDate(d))}, ${inEnglish(() => time24(d))}`;
}

// A 'YYYY-MM-DD' day as "Tue 27 Oct".
export const dayWords = (day: string) => inEnglish(() => shortDate(dayFromKey(day)));

// A refusal as the owner reads it. "Only the Voltrix owner can do that." goes back to Home.
export function ownerProblem(e: unknown): string {
  if (e instanceof OwnerError) {
    if (e.code === 'mfa') return MFA;
    if (e.message === OWNER_ONLY) {
      router.replace('/');
      return OWNER_ONLY;
    }
    return e.message;
  }
  return inEnglish(() => plainError(e));
}

export function planWords(plan: Plan | null | undefined, trialEndsAt?: string | null, freeEndsOn?: string | null) {
  switch (plan) {
    case 'owner':
      return 'Owner';
    case 'paying':
      return 'Paying';
    case 'trial':
      return trialEndsAt ? `Trial until ${inEnglish(() => dayMonthShort(new Date(trialEndsAt)))}` : 'Trial';
    case 'free':
      return freeEndsOn ? `Free access ends ${inEnglish(() => dayMonthShort(dayFromKey(freeEndsOn)))}` : 'Free access';
    case 'lapsed':
      return 'Plan ended';
    default:
      return 'No plan';
  }
}

export const roleWords = (role: string | null | undefined) => (role === 'client' ? 'Client' : 'Trainer');

// ---------- Loading ----------

// `code`: the refusal's code ('P0002': it no longer exists).
type Loaded<T> = { data: T | null; error: string | null; code: string | null; loading: boolean };

// Loads when the screen shows (and again each time it comes back into view), keeping what is on screen
// while it loads again. A screen mounted out of view (the Owner centre under a page opened from a link)
// loads once too, so it never sits in a skeleton. `load` must keep its identity (useCallback).
export function useOwnerData<T>(load: () => Promise<T>) {
  const [state, setState] = useState<Loaded<T>>({ data: null, error: null, code: null, loading: true });
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    await load().then(
      (data) => setState({ data, error: null, code: null, loading: false }),
      (e) => {
        haptic.error();
        const code = e instanceof OwnerError ? e.code : null;
        setState((s) => ({ ...s, error: ownerProblem(e), code, loading: false }));
      },
    );
  }, [load]);
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      reload();
    }, [reload]),
  );
  useEffect(() => {
    if (!focused.current) reload();
  }, [reload]);
  const set = useCallback((next: (data: T | null) => T | null) => setState((s) => ({ ...s, data: next(s.data) })), []);
  return { ...state, reload, set };
}

// For a sheet opened with a target (a person, a report, a post): keeps the target on screen while the sheet
// slides away, and gives a new key each time it opens, so its fields start fresh.
export function useShown<T>(target: T | null) {
  const [state, setState] = useState({ target, last: target, count: target ? 1 : 0 });
  if (target !== state.target) {
    setState({ target, last: target ?? state.last, count: target ? state.count + 1 : state.count });
  }
  return { shown: target ?? state.last, key: state.count };
}

// Opens the next sheet once the one on screen has gone: an iPhone can't show a sheet while another is still
// sliding away. Give `onClosed` to the first sheet. Android has no such wait (and no onClosed).
export function useAfterClose() {
  const next = useRef<(() => void) | null>(null);
  return {
    later: (run: () => void) => {
      if (Platform.OS === 'android') run();
      else next.current = run;
    },
    onClosed: () => {
      const run = next.current;
      next.current = null;
      run?.();
    },
  };
}

// The page around an Owner centre screen: one column, pull to refresh.
export function OwnerPage({
  children,
  onRefresh,
  testID,
}: PropsWithChildren<{ onRefresh?: () => Promise<void>; testID?: string }>) {
  const [pulling, setPulling] = useState(false);
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      testID={testID}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={pulling}
            tintColor={Colors.textSecondary}
            onRefresh={async () => {
              setPulling(true);
              await onRefresh();
              setPulling(false);
            }}
          />
        ) : undefined
      }>
      {children}
    </ScrollView>
  );
}

// "Couldn't load …" with Try again, for a screen that has nothing to show yet.
export function LoadProblem({ words, error, onRetry }: { words: string; error: string; onRetry: () => void }) {
  const [retrying, setRetrying] = useState(false);
  return (
    <Notice
      tone="danger"
      action={{
        label: 'Try again',
        loading: retrying,
        onPress: async () => {
          setRetrying(true);
          await onRetry();
          setRetrying(false);
        },
        testID: 'owner-retry',
      }}>
      {error === inEnglish(() => plainError(null)) || /connection/i.test(error) ? words : error}
    </Notice>
  );
}

// Nothing while a quick load finishes; the skeleton only after 300 ms.
export function Slow({ children }: PropsWithChildren) {
  const slow = useDelayed();
  return slow ? <>{children}</> : null;
}

// A label over a block in a sheet ("Why", "How long").
export function FieldLabel({ children }: PropsWithChildren) {
  return (
    <Text variant="footnote" tone="secondary" style={{ ...fontOf('textMedium') }}>
      {children}
    </Text>
  );
}

// "Active 2h ago" (design 8.4 and 8.5): short, so a name keeps its room.
export function activeWords(at: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(at)) / 60_000);
  if (minutes < 1) return 'Active now';
  if (minutes < 60) return `Active ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Active ${days}d ago`;
  return `Active ${inEnglish(() => dayMonthShort(new Date(at)))}`;
}

// A box for a sentence or more: tall enough to read what's written (a browser's textarea is two rows
// high unless told), with the words starting at the top.
export const MULTILINE = { minHeight: 96, textAlignVertical: 'top', paddingTop: Spacing.tight } as const;

// ---------- Reasons ----------

// The Why chips: one choice, the reasons the Terms let Voltrix act on at once first.
export function ReasonChips({
  value,
  onChange,
  content,
  testIDPrefix = 'why-',
}: {
  value: ReasonCode | null;
  onChange: (code: ReasonCode) => void;
  // Only the reasons that fit a removal (no "Under 18").
  content?: boolean;
  testIDPrefix?: string;
}) {
  const options = Object.fromEntries(
    REASONS.filter((r) => !content || r.content).map((r) => [r.code, r.label]),
  ) as Record<ReasonCode, string>;
  return (
    <View style={{ gap: Spacing.two }}>
      <FieldLabel>Why</FieldLabel>
      <Chips
        options={options}
        value={value}
        onChange={(code) => {
          if (code) onChange(code);
        }}
        wrap
        background={Colors.surfaceHigh}
        testIDPrefix={testIDPrefix}
      />
    </View>
  );
}

// ---------- Media ----------

const SENSITIVE = ['child_safety', 'intimate_image', 'sexual'];
export const isSensitive = (codes: readonly string[]) => codes.some((c) => SENSITIVE.includes(c));

// A reel or story as the owner sees it: an image, or a muted looping video. Covered when reported for
// child safety or an intimate image, until the owner chooses Show.
export function OwnerMedia({
  path,
  type,
  sensitive,
  height = 320,
  style,
}: {
  path: string | null | undefined;
  type: 'image' | 'video' | null | undefined;
  sensitive?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [shown, setShown] = useState(!sensitive);
  if (!path) {
    return (
      <View style={[styles.media, { height: Math.min(height, 160) }, style]}>
        <Ionicons name="image-outline" size={28} color={Colors.textTertiary} />
        <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
          Already removed
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.media, { height }, style]}>
      {type === 'video' ? (
        shown ? (
          <MutedVideo path={path} />
        ) : null
      ) : (
        <Image
          source={{ uri: mediaUrl(path) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={shown ? 0 : 40}
          accessibilityLabel="The reported photo"
        />
      )}
      {shown ? null : height < 160 ? (
        <Pressable
          style={styles.cover}
          accessibilityRole="button"
          accessibilityLabel="Covered because of what it was reported for. Show"
          onPress={() => {
            haptic.select();
            setShown(true);
          }}
          testID="media-show">
          <Ionicons name="eye-off-outline" size={20} color={Colors.text} />
          <Text variant="footnote">Show</Text>
        </Pressable>
      ) : (
        <View style={styles.cover}>
          <Ionicons name="eye-off-outline" size={24} color={Colors.text} />
          <Text variant="footnote" style={{ textAlign: 'center' }}>
            Covered because of what it was reported for
          </Text>
          <Button
            title="Show"
            variant="secondary"
            size="small"
            onPress={() => {
              haptic.select();
              setShown(true);
            }}
            testID="media-show"
          />
        </View>
      )}
    </View>
  );
}

function MutedVideo({ path }: { path: string }) {
  const player = useVideoPlayer(mediaUrl(path), (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={Platform.OS !== 'web'}
    />
  );
}

// ---------- A day ----------

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const two = (n: number) => String(n).padStart(2, '0');
const keyOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const monthStart = (key: string) => {
  const d = dayFromKey(key);
  return new Date(d.getFullYear(), d.getMonth(), 1, 12);
};

// One day ('YYYY-MM-DD') from a month, between `from` and `to`: a suspension's end, a warning's date, the
// day free access ends.
export function DaySheet({
  visible,
  title,
  from,
  to,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  from: string;
  to: string;
  value: string | null;
  onPick: (day: string) => void;
  onClose: () => void;
}) {
  const opensOn = () => {
    const day = value ?? from;
    return monthStart(day < from ? from : day > to ? to : day);
  };
  const [month, setMonth] = useState(opensOn);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setMonth(opensOn());
  }
  const canBack = month > monthStart(from);
  const canOn = month < monthStart(to);
  const lead = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => keyOf(new Date(month.getFullYear(), month.getMonth(), i + 1))),
  ];
  while (cells.length % 7) cells.push(null);
  const move = (by: number) => {
    haptic.select();
    setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1, 12));
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.monthHead}>
        <IconButton
          icon="chevron-back"
          variant="tonal"
          label="Previous month"
          onPress={() => move(-1)}
          disabled={!canBack}
        />
        <Text variant="headline" style={{ flex: 1, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {inEnglish(() => monthYear(month))}
        </Text>
        <IconButton
          icon="chevron-forward"
          variant="tonal"
          label="Next month"
          onPress={() => move(1)}
          disabled={!canOn}
        />
      </View>
      <View>
        <View style={styles.week}>
          {LETTERS.map((l, i) => (
            <Text key={i} variant="footnote" tone="tertiary" style={styles.letter} importantForAccessibility="no">
              {l}
            </Text>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={styles.week}>
            {cells.slice(row * 7, row * 7 + 7).map((key, i) => {
              if (!key) return <View key={i} style={styles.cell} />;
              const allowed = key >= from && key <= to;
              const chosen = key === value;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={inEnglish(() => longDate(dayFromKey(key)))}
                  accessibilityState={{ selected: chosen, disabled: !allowed }}
                  disabled={!allowed}
                  onPress={() => {
                    haptic.select();
                    onPick(key);
                    onClose();
                  }}
                  testID={`day-${key}`}
                  style={styles.cell}>
                  {({ pressed }) => (
                    <View
                      style={[
                        styles.dot,
                        pressed && { backgroundColor: Colors.tintPressed },
                        chosen && { backgroundColor: Colors.text },
                      ]}>
                      <Text
                        variant="callout"
                        tone={allowed ? 'primary' : 'tertiary'}
                        style={[
                          Tabular,
                          chosen && { color: Colors.background, ...fontOf('textSemi') },
                          !allowed && { opacity: 0.5 },
                        ]}>
                        {Number(key.slice(8))}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

// A row-like button that opens the day sheet: "Give them until    Tue 27 Oct".
export function DayRow({
  label,
  day,
  value,
  onPress,
  testID,
}: {
  label: string;
  day: string | null;
  // Words in place of the day ("Tue 18 Oct, 16:20").
  value?: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? (day ? inEnglish(() => longDate(dayFromKey(day))) : 'choose a day')}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.dayRow, pressed && { backgroundColor: Colors.tintPressed }]}>
      <Text variant="callout" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="callout" style={{ ...fontOf('textSemi') }}>
        {value ?? (day ? dayWords(day) : 'Choose')}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
    </Pressable>
  );
}

// ---------- Rows inside sheets ----------

// A switch with its words, on the sheet's see-through fill.
export function ToggleRow({
  title,
  subtitle,
  value,
  onChange,
  disabled,
  testID,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Group style={{ backgroundColor: Colors.tint }}>
      <ListRow
        title={title}
        titleLines={2}
        subtitle={subtitle}
        subtitleLines={3}
        trailing={
          <Toggle
            accessibilityLabel={title}
            value={value}
            onValueChange={onChange}
            disabled={disabled}
            testID={testID}
          />
        }
        compact
        last
      />
    </Group>
  );
}

// A ticked or empty circle, for checklists (what the owner saw, which profile text to clear).
export function CheckRow({
  title,
  subtitle,
  checked,
  onPress,
  locked,
  last,
  testID,
}: {
  title: string;
  subtitle?: string;
  checked: boolean;
  onPress: () => void;
  locked?: boolean;
  last?: boolean;
  testID?: string;
}) {
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      subtitleLines={2}
      leading={
        <Ionicons
          name={checked ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          color={checked ? Colors.text : Colors.textTertiary}
        />
      }
      chevron={false}
      onPress={
        locked
          ? undefined
          : () => {
              haptic.select(!checked);
              onPress();
            }
      }
      accessibilityState={{ checked, disabled: !!locked }}
      compact
      last={last}
      testID={testID}
    />
  );
}

// One line of the Suspend sheet's "What happens" card.
export function Happens({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <View style={styles.happens}>
      <IconTile icon={icon} />
      <Text variant="callout" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

// A quiet line of words between blocks.
export function Footnote({ children, style }: PropsWithChildren<{ style?: StyleProp<TextStyle> }>) {
  return (
    <Text variant="footnote" tone="secondary" style={style}>
      {children}
    </Text>
  );
}

// A labelled value inside a card ("Signed in on 2 phones").
export function Line({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={18} color={Colors.textSecondary} style={{ marginTop: 1 }} />
      <Text variant="callout" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  media: {
    width: '100%',
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    backgroundColor: Colors.tint,
  },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    backgroundColor: Colors.surfaceHigh,
  },
  monthHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  week: {
    flexDirection: 'row',
  },
  letter: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: Spacing.one,
  },
  cell: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    backgroundColor: Colors.tint,
  },
  happens: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.tight,
  },
}));
