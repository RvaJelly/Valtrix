// Right to left (design-worldwide §5): what does not flip, what flips by hand, and horizontal scroll offsets.
//
//   <LtrOnly>              keeps what it holds left to right in every language: the V mark, logos, the email code
//                          boxes, phone numbers, invite codes and the owner centre (§5.4). direction 'ltr' on a
//                          phone, dir="ltr" on the web (with data-ltr-only, which the right-to-left suites skip).
//   <DirIcon name=...>     an icon that points the way the language reads: chevron-forward draws chevron-back in a
//                          right-to-left language and the reverse; the same for arrows and carets (§5.5), and undo
//                          and redo, which mirror with the reading direction. Any other icon draws as it is (play,
//                          pause and the like never flip).
//   useRTL(), useDirSign() the direction where a component is drawn: right to left in a right-to-left language,
//                          except inside <LtrOnly>. A translateX that moves something towards the end (a sliding
//                          pill, a switch's knob) is multiplied by useDirSign().
//   useInsideLtr()         true inside <LtrOnly>. A component that draws in a React Native Modal (a sheet) wraps its
//                          content in <LtrOnly> again when it is true: on the web the Modal is a portal outside the
//                          page's <LtrOnly>, and on a phone it is a root of its own, so the sheet would otherwise lay
//                          out right to left inside the owner centre (§5.4).
//   logicalScroll()        a horizontal ScrollView's offset as a distance from its start edge (§5.5);
//   scrollToStart(n)       the reverse: the offset to pass to scrollTo so the start edge is n from the view's;
//   logicalStart()         where a child of a horizontal ScrollView starts, measured from the content's start edge.
//
// Platforms differ only in right to left. Android reports contentOffset.x from the left while the view keeps its
// place from the right, so the start is at the largest offset (ReactScrollViewHelper.kt:143,
// ReactHorizontalScrollView.java:1348-1351): logical = content width - view width - x. Chrome counts 0 at the start
// and negative after it: logical = -x. iOS is taken to be Android's way until the phone check says otherwise
// (Appendix B item 5). onLayout's x is measured from the left on every platform.
//
// It imports the runtime itself, not @/i18n, so it stays out of the language provider's imports (which reach
// components/ui.tsx, which uses this file), and Node tests load it (tests/dir-scroll.test.ts). The same file in both
// apps.
import { LocaleProvider } from 'expo-router';
import { createContext, useContext, type ComponentProps } from 'react';
import { Platform, View, type ViewProps, type ViewStyle } from 'react-native';

import { isRTL } from '@/i18n/runtime';
import { Ionicons } from '@/lib/ionicons';

// True inside <LtrOnly>.
const InsideLtr = createContext(false);

// On the web, react-native-web flips logical styles only by the dir of the nearest View (§5.2); dataSet becomes
// data-ltr-only. React Native's types list neither prop.
const WEB_LTR = { dir: 'ltr', dataSet: { ltrOnly: 'true' } } as object;
const NATIVE_LTR: ViewStyle = { direction: 'ltr' };

// A View that lays out and draws left to right in every language, with everything in it. React Navigation inside it
// (the owner centre's stack) is told the same, so its headers stay left to right too.
export function LtrOnly({ style, children, ...rest }: ViewProps) {
  const web = Platform.OS === 'web';
  return (
    <InsideLtr.Provider value>
      <LocaleProvider direction="ltr">
        <View {...rest} {...(web ? WEB_LTR : null)} style={web ? style : [style, NATIVE_LTR]}>
          {children}
        </View>
      </LocaleProvider>
    </InsideLtr.Provider>
  );
}

// True where this component is drawn inside <LtrOnly>, also across a Modal (React context reaches a Modal's content;
// the direction of the page around it does not).
export function useInsideLtr(): boolean {
  return useContext(InsideLtr);
}

// Right to left where this component is drawn: the app language's direction, but never inside <LtrOnly>.
export function useRTL(): boolean {
  const ltr = useInsideLtr();
  return !ltr && isRTL();
}

// 1 left to right, -1 right to left: the sign of a horizontal move towards the end.
export function useDirSign(): 1 | -1 {
  return useRTL() ? -1 : 1;
}

type IconName = ComponentProps<typeof Ionicons>['name'];

const DIRECTIONAL = /^(chevron|arrow|caret)-(forward|back)((?:-[a-z]+)*)$/;
// Undo and redo point back and forward in time, so they mirror too: each is the other's mirror image, in every form
// Ionicons has (plain, -outline, -sharp and the -circle ones).
const UNDO_REDO = /^arrow-(undo|redo)((?:-[a-z]+)*)$/;

// The icon drawn for `name`: in right to left, forward and back change places, and so do undo and redo; anything
// else is kept.
export function mirrorIcon(name: IconName, rtl: boolean): IconName {
  if (!rtl) return name;
  const m = DIRECTIONAL.exec(name);
  if (m) return `${m[1]}-${m[2] === 'forward' ? 'back' : 'forward'}${m[3]}` as IconName;
  const u = UNDO_REDO.exec(name);
  if (u) return `arrow-${u[1] === 'undo' ? 'redo' : 'undo'}${u[2]}` as IconName;
  return name;
}

// An Ionicons icon that points the way the language reads (§5.5).
export function DirIcon({ name, ...rest }: ComponentProps<typeof Ionicons>) {
  const rtl = useRTL();
  return <Ionicons {...rest} name={mirrorIcon(name, rtl)} />;
}

// ---------- Horizontal scroll offsets ----------

// Which platform and direction to count for: the running ones by default. A list inside <LtrOnly> passes
// { rtl: false } (or { rtl: useRTL() }); tests pass both.
export type ScrollWay = { os?: string; rtl?: boolean };

// The part of a ScrollView event logicalScroll reads (e.nativeEvent of onScroll, onMomentumScrollEnd ...).
export type ScrollMetrics = {
  contentOffset: { x: number };
  contentSize: { width: number };
  layoutMeasurement: { width: number };
};

function wayOf(how?: ScrollWay) {
  return { rtl: how?.rtl ?? isRTL(), native: (how?.os ?? Platform.OS) !== 'web' };
}

// How far the view can scroll: 0 when everything fits.
const room = (contentWidth: number, viewWidth: number) => Math.max(0, contentWidth - viewWidth);
// No -0 (Object.is and test equality tell it from 0).
const flip = (n: number) => (n === 0 ? 0 : -n);

// The distance from the content's start edge to the view's start edge: 0 at the start, growing towards the end,
// in every direction and on every platform. Left to right it is contentOffset.x itself.
export function logicalScroll(metrics: ScrollMetrics, how?: ScrollWay): number;
export function logicalScroll(x: number, contentWidth: number, viewWidth: number, how?: ScrollWay): number;
export function logicalScroll(
  a: ScrollMetrics | number,
  b?: number | ScrollWay,
  c?: number,
  d?: ScrollWay,
): number {
  const [x, contentWidth, viewWidth, how] =
    typeof a === 'number'
      ? [a, b as number, c as number, d]
      : [a.contentOffset.x, a.contentSize.width, a.layoutMeasurement.width, b as ScrollWay | undefined];
  const way = wayOf(how);
  if (!way.rtl) return x;
  return way.native ? room(contentWidth, viewWidth) - x : flip(x);
}

// The offset to pass to scrollTo({ x }) so the view's start edge sits `distance` from the content's start edge.
// Left to right it is `distance` itself; right to left it is first kept between 0 and the room there is.
export function scrollToStart(distance: number, contentWidth: number, viewWidth: number, how?: ScrollWay): number {
  const way = wayOf(how);
  if (!way.rtl) return distance;
  const max = room(contentWidth, viewWidth);
  const n = Math.min(max, Math.max(0, distance));
  return way.native ? max - n : flip(n);
}

// Where a child that onLayout placed at x (from the left) with `width` starts, measured from the start edge of the
// content it sits in (`contentWidth` wide). The same on every platform.
export function logicalStart(x: number, width: number, contentWidth: number, how?: ScrollWay): number {
  return wayOf(how).rtl ? contentWidth - x - width : x;
}
