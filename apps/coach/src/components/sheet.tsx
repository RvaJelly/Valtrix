import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LtrOnly, useInsideLtr } from '@/components/dir';
import { Text } from '@/components/ui';
import { Duration, Ease, NATIVE_DRIVER, Spring, useReducedMotion } from '@/constants/motion';
import { Colors, Radius, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';

type Props = PropsWithChildren<{
  visible: boolean;
  onClose: () => void;
  /** Called once the sheet has fully gone (iPhone and web only). */
  onClosed?: () => void;
  title?: string;
  /** Stays under the scrolling content, so a long sheet's main button is always in reach. */
  footer?: ReactNode;
}>;

// Browsers lay out in 64ths of a pixel: a smaller difference is none.
const LAYOUT_UNIT = 1 / 64;

// A panel that rises from the bottom, within thumb reach, over a dimmed page. Tapping outside, the
// back button or Esc closes it. On a wide window it is a 560 wide panel in the middle instead.
export function Sheet({ visible, onClose, onClosed, title, footer, children }: Props) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  // Opened from inside <LtrOnly> (the owner centre), the sheet stays left to right like the page that opened it. The
  // Modal is a portal outside that page on the web and a root of its own on a phone, so the page's direction does
  // not reach it, and the sheet wraps itself in <LtrOnly> again (DESIGN 5.4).
  const ltr = useInsideLtr();
  const wide = width > 600;
  // The modal stays up while the sheet slides away, then goes.
  const [open, setOpen] = useState(visible);
  if (visible && !open) setOpen(true);
  const [shown] = useState(() => new Animated.Value(0));
  const [sheetHeight, setSheetHeight] = useState(0);
  // The sheet rests on whole pixels, or its text and hairlines would blur: at the foot of the window its height is
  // whole, and in the middle of a wide one it leaves an even number of pixels, half above it and half below. Where its
  // content comes to a fraction, a sliver of room at its foot makes up the rest. Only a browser needs the sliver: a
  // phone puts every edge on a pixel by itself.
  const whole = (h: number) => (wide ? height - 2 * Math.floor((height - h) / 2 + LAYOUT_UNIT) : Math.ceil(h - LAYOUT_UNIT));
  const maxHeight = wide ? height - 2 * Math.ceil((height * 0.14) / 2 - LAYOUT_UNIT) : Math.floor(height * 0.92);
  const box = useRef<View>(null);
  const [sliver, setSliver] = useState(0);
  const fit = () => {
    const node = box.current as unknown as { getBoundingClientRect?: () => { height: number } } | null;
    const now = Platform.OS === 'web' ? node?.getBoundingClientRect?.().height : undefined;
    if (!now) return;
    const natural = now - sliver;
    const next = Math.max(0, whole(natural) - natural);
    if (Math.abs(next - sliver) > LAYOUT_UNIT) setSliver(next);
  };

  useEffect(() => {
    const anim = visible
      ? reduceMotion
        ? Animated.timing(shown, { toValue: 1, duration: Duration.small, useNativeDriver: NATIVE_DRIVER })
        : Animated.spring(shown, { toValue: 1, ...Spring.sheet, useNativeDriver: NATIVE_DRIVER })
      : Animated.timing(shown, {
          toValue: 0,
          duration: Duration.exit,
          easing: Ease.exit,
          useNativeDriver: NATIVE_DRIVER,
        });
    anim.start(({ finished }) => {
      if (finished && !visible) setOpen(false);
    });
    return () => anim.stop();
  }, [reduceMotion, shown, visible]);

  // Slides up by its own height (a short rise on a wide window); only fades with reduced motion.
  const travel = reduceMotion ? 0 : wide ? 24 : sheetHeight || height;
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] });
  // 'padding' on Android too: the app draws edge to edge, so Android doesn't make the window smaller for the
  // keyboard and the sheet would sit behind it.
  const sheet = (
    <KeyboardAvoidingView
      style={[styles.wrap, wide && styles.wrapWide]}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: shown }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('shared.blocks.close')}
        />
      </Animated.View>
      <Animated.View
        ref={box}
        onLayout={(e) => {
          setSheetHeight(e.nativeEvent.layout.height);
          fit();
        }}
        style={[
          styles.sheet,
          wide
            ? [styles.sheetWide, { paddingBottom: Spacing.gutter + sliver, maxHeight }]
            : { paddingBottom: insets.bottom + Spacing.three + sliver, maxHeight },
          { transform: [{ translateY }] },
          reduceMotion || wide ? { opacity: shown } : null,
        ]}>
        {wide ? null : <View style={styles.grabber} />}
        {title ? (
          <Text variant="title" accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        ) : null}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Animated.View>
    </KeyboardAvoidingView>
  );
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} onDismiss={onClosed}>
      {ltr ? <LtrOnly style={styles.fill}>{sheet}</LtrOnly> : sheet}
    </Modal>
  );
}

const styles = themed(() => ({
  fill: {
    flex: 1,
  },
  wrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  wrapWide: {
    justifyContent: 'center',
    padding: Spacing.four,
  },
  scrim: {
    backgroundColor: Colors.scrim,
  },
  sheet: {
    width: '100%',
    paddingTop: Spacing.two,
    borderTopStartRadius: Radius.xl,
    borderTopEndRadius: Radius.xl,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceHigh,
    boxShadow: Colors.shadowFloating,
    // On dark themes a hairline catches the top edge, where a shadow can't show.
    ...(Colors.scheme === 'dark'
      ? { borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, borderColor: Colors.borderStrong }
      : null),
  },
  sheetWide: {
    width: 560,
    maxWidth: '100%',
    alignSelf: 'center',
    paddingTop: Spacing.gutter,
    borderRadius: Radius.xl,
    borderBottomWidth: Colors.scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.tight,
    backgroundColor: Colors.borderStrong,
  },
  title: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.one,
    paddingBottom: Spacing.tight,
  },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.one,
    paddingBottom: Spacing.two,
  },
  footer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.tight,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
}));
