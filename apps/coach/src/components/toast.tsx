import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LtrOnly, useInsideLtr } from '@/components/dir';
import { Text } from '@/components/ui';
import { Duration, Ease, NATIVE_DRIVER, useReducedMotion } from '@/constants/motion';
import { Colors, fontOf, Layout, Radius, Spacing, themed } from '@/constants/theme';

type ToastAction = { label: string; onPress: () => void };
// A band of the screen (its top and bottom, as measureInWindow gives them) the toast must not cover.
export type ToastBand = { top: number; bottom: number };
// ltr: draws left to right in every language, for words of the owner centre raised outside its <LtrOnly> (the
// provider at the (app) layout); a toast raised inside one is left to right without it.
type ToastOptions = { action?: ToastAction; duration?: number; avoid?: ToastBand; ltr?: boolean };
// ltr: raised inside <LtrOnly> (the owner centre) or asked for, so it draws left to right in every language.
type ShownToast = ToastOptions & { id: number; message: string; ltr: boolean };
// Shows a toast, and returns a function that takes that toast away at once (if it is still showing).
type ShowToast = (message: string, options?: ToastOptions) => () => void;
// The provider's: shows a toast, saying whether the place that raised it is left to right only.
type RaiseToast = (message: string, options: ToastOptions | undefined, ltr: boolean) => () => void;

const ToastContext = createContext<RaiseToast>(() => () => {});

// Shows a short confirmation at the bottom of the screen: "Saved", "Copied", or an undo.
//   const toast = useToast();
//   toast('Saved');
//   toast('Removed', { action: { label: 'Undo', onPress: undo } });
//   toast('Suspended', { action: { label: 'Undo', onPress: undo }, duration: UNDO_MS });
//   const hide = toast('No code', { avoid: { top, bottom } });  // never over that band; hide() takes it away
//   toast('Urgent report', { ltr: true });  // the owner centre's English, raised outside it
// The toast draws at the provider, outside the screen that raised it; one raised inside <LtrOnly> (the owner centre,
// design-worldwide 5.4) draws left to right like the place it was raised (useInsideLtr, components/dir.tsx).
export function useToast(): ShowToast {
  const raise = useContext(ToastContext);
  const ltr = useInsideLtr();
  return useCallback<ShowToast>((message, options) => raise(message, options, ltr), [raise, ltr]);
}

let nextId = 1;

// One toast at a time: a new one replaces the one showing.
export function ToastProvider({ children }: PropsWithChildren) {
  const [toast, setToast] = useState<ShownToast | null>(null);
  const show: RaiseToast = (message, options, ltr) => {
    const id = nextId++;
    setToast({
      id,
      message,
      action: options?.action,
      duration: options?.duration,
      avoid: options?.avoid,
      ltr: ltr || !!options?.ltr,
    });
    return () => setToast((t) => (t?.id === id ? null : t));
  };
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <ToastView key={toast.id} toast={toast} onDone={() => setToast((t) => (t?.id === toast.id ? null : t))} />
      ) : null}
    </ToastContext.Provider>
  );
}

const SHOWN_FOR = 2500;

function ToastView({ toast, onDone }: { toast: ShownToast; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  const done = useEffectEvent(onDone);
  // With a band to keep clear, the toast first measures itself and the screen, then comes in where it
  // covers nothing in the band.
  const frame = useRef<View>(null);
  const [screen, setScreen] = useState<{ top: number; bottom: number } | null>(null);
  const [height, setHeight] = useState(0);
  // If measuring takes too long, the toast comes in at its usual place.
  const [late, setLate] = useState(false);
  // Above the tab bar on a phone; the sidebar leaves the bottom free on a wide window.
  const usual = insets.bottom + (width >= Layout.wide ? Spacing.four : 80);
  const spot = toast.avoid ? placed(toast.avoid, screen, height, usual, insets) : usual;
  const bottom = spot ?? (late ? usual : null);
  const ready = bottom !== null;

  useEffect(() => {
    if (!toast.avoid) return;
    const timer = setTimeout(() => setLate(true), 400);
    return () => clearTimeout(timer);
  }, [toast.avoid]);

  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(toast.message);
    const enter = Animated.timing(shown, {
      toValue: 1,
      duration: Duration.medium,
      easing: Ease.enter,
      useNativeDriver: NATIVE_DRIVER,
    });
    const exit = Animated.timing(shown, {
      toValue: 0,
      duration: Duration.exit,
      easing: Ease.exit,
      useNativeDriver: NATIVE_DRIVER,
    });
    enter.start();
    const timer = setTimeout(() => exit.start(({ finished }) => finished && done()), toast.duration ?? SHOWN_FOR);
    return () => {
      clearTimeout(timer);
      enter.stop();
      exit.stop();
    };
  }, [ready, shown, toast.message, toast.duration]);

  const rise = shown.interpolate({ inputRange: [0, 1], outputRange: [reduceMotion ? 0 : 8, 0] });
  const Layer = toast.ltr ? LtrOnly : View;
  return (
    <View
      ref={frame}
      pointerEvents="box-none"
      style={styles.frame}
      onLayout={() => frame.current?.measureInWindow((x, y, w, h) => setScreen({ top: y, bottom: y + h }))}>
      <Layer pointerEvents="box-none" style={[styles.layer, { bottom: bottom ?? usual }]} testID="toast">
        {/* A note kept clear of a band has nothing to tap, so taps go through it to whatever is under it. */}
        <Animated.View
          accessibilityLiveRegion="polite"
          pointerEvents={toast.avoid && !toast.action ? 'none' : 'auto'}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[styles.toast, { opacity: shown, transform: [{ translateY: rise }] }]}>
          <Text variant="callout" style={styles.message}>
            {toast.message}
          </Text>
          {toast.action ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                toast.action?.onPress();
                onDone();
              }}
              hitSlop={8}
              style={styles.action}>
              <Text variant="callout" style={styles.actionText}>
                {toast.action.label}
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>
      </Layer>
    </View>
  );
}

// Where the toast's bottom edge goes, as a distance from the bottom of the screen: the usual place if the toast
// covers nothing in the band there, else just above the band, else just below it (never lower than the usual
// place, so never over the tab bar). Where nothing is clear (very large text on a small phone), as high as the
// screen allows if that covers less of the band than the usual place. Null until the screen and the toast are
// measured.
function placed(
  band: ToastBand,
  screen: { top: number; bottom: number } | null,
  height: number,
  usual: number,
  insets: { top: number; bottom: number },
): number | null {
  if (!screen || !height) return null;
  const gap = Spacing.two;
  const clear = (from: number) => {
    const end = screen.bottom - from;
    return (
      from >= usual &&
      end - height >= screen.top + insets.top &&
      (end <= band.top - gap || end - height >= band.bottom + gap)
    );
  };
  if (clear(usual)) return usual;
  const above = screen.bottom - (band.top - gap);
  if (clear(above)) return above;
  const below = screen.bottom - (band.bottom + gap + height);
  if (clear(below)) return below;
  const covers = (from: number) => {
    const end = screen.bottom - from;
    return Math.max(0, Math.min(end, band.bottom) - Math.max(end - height, band.top));
  };
  const highest = screen.bottom - (screen.top + insets.top + height);
  return highest > usual && covers(highest) < covers(usual) ? highest : usual;
}

const styles = themed(() => ({
  frame: {
    position: 'absolute',
    top: 0,
    end: 0,
    bottom: 0,
    start: 0,
  },
  layer: {
    position: 'absolute',
    start: Spacing.gutter,
    end: Spacing.gutter,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    maxWidth: 400,
    minHeight: 44,
    paddingVertical: Spacing.tight,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    backgroundColor: Colors.toast,
    boxShadow: Colors.shadowFloating,
  },
  message: {
    flexShrink: 1,
    color: Colors.onToast,
  },
  // A full 44 pt target (hitSlop does nothing on the web) that reaches into the toast's padding, so
  // the toast stays the same height and the word stays where it was.
  action: {
    minWidth: 44,
    minHeight: 44,
    marginVertical: -6,
    marginHorizontal: -Spacing.two,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
  },
  actionText: {
    ...fontOf('textSemi'),
    color: Colors.onToast,
  },
}));
