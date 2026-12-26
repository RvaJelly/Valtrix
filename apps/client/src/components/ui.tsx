import { getLocales } from 'expo-localization';
import {
  createContext,
  Fragment,
  isValidElement,
  useContext,
  useEffect,
  useState,
  type ComponentProps,
  type PropsWithChildren,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  Text as RNText,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { DirIcon, useDirSign, useInsideLtr, useRTL } from '@/components/dir';
import { VMark } from '@/components/v-mark';
import { Duration, Ease, NATIVE_DRIVER, Spring, useReducedMotion } from '@/constants/motion';
import {
  BRAND,
  charWidth,
  Colors,
  fontOf,
  mix,
  Radius,
  Spacing,
  Tabular,
  themed,
  Type,
  withAlpha,
  type TypeName,
} from '@/constants/theme';
import { textOps, type Text as TextTools, type TextTables } from '@/i18n/generated/core/index';
import tables from '@/i18n/generated/data/text-tables.json';
// The runtime, not '@/i18n': the language provider shows toasts, which are drawn with this file's Text.
import { fmt, locale, parts, t, type RichPart } from '@/i18n/runtime';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// The selected segment's pill sits this far inside the track.
const SEGMENT_INSET = 3;

// Counting and cutting text by what a reader sees as one character (a grapheme: a letter with its marks, an emoji),
// never by UTF-16 code units (design-worldwide 4.11, 6.4).
let tools: TextTools | null = null;
export function textTools(): TextTools {
  return (tools ??= textOps(tables as unknown as TextTables));
}

// The font size that keeps a short label (a switch choice, a shortcut) whole on one line in `width`,
// from `base` down to three quarters of it. The phone's text size scales it again, so it counts too.
// A character's width is the language's script's average for the style `variant` (Inter's letters average a
// little under 0.6 of the size; 0.62 leaves room for wide ones, W and M), counted in graphemes (DESIGN 6.4).
export function fitFont(label: string, width: number, base: number, fontScale: number, variant?: TypeName) {
  if (width <= 0 || !label) return base;
  const fits = width / (textTools().count(label) * charWidth(variant) * Math.max(1, fontScale));
  return Math.max(Math.round(base * 0.75), Math.min(base, Math.floor(fits * 2) / 2));
}

// The longest of some labels, in graphemes.
function longestOf(labels: readonly string[]): string {
  const count = textTools().count;
  return labels.reduce((a, label) => (count(label) > count(a) ? label : a), '');
}

// A message's parts with each tag drawn by its function, as <T> of '@/i18n' draws them.
function drawn(list: readonly RichPart[], tags: Record<string, (chunk: ReactNode) => ReactNode>): ReactNode[] {
  return list.map((part, i) => {
    if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
    const children = drawn(part.children, tags);
    const draw = tags[part.tag];
    return <Fragment key={i}>{draw ? draw(children) : children}</Fragment>;
  });
}

// Pointer cursor and hover states only mean something in a browser.
const WEB = Platform.OS === 'web';
const pointer: ViewStyle = WEB ? { cursor: 'pointer' } : {};

// Pressed and hovered look the same: hover is the web's way of saying "you can press this".
// A control that turns disabled (a button while it loads) stops hearing the pointer leave, so its
// hover ends there; it starts again the next time the pointer comes in.
function useHover(disabled?: boolean) {
  const [hovered, setHovered] = useState(false);
  const [wasDisabled, setWasDisabled] = useState(disabled);
  if (disabled !== wasDisabled) {
    setWasDisabled(disabled);
    if (disabled) setHovered(false);
  }
  return {
    hovered,
    hover: WEB ? { onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false) } : {},
  };
}

// ---------- Text ----------

export type Tone = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'success' | 'warning' | 'onAccent';

function toneColor(tone: Tone) {
  switch (tone) {
    case 'secondary':
      return Colors.textSecondary;
    case 'tertiary':
      return Colors.textTertiary;
    case 'danger':
      return Colors.danger;
    case 'success':
      return Colors.success;
    case 'warning':
      return Colors.warning;
    case 'onAccent':
      return Colors.onAccent;
    default:
      return Colors.text;
  }
}

// Older styles pick a weight; the bundled fonts carry the weight in their name instead, and where the language draws
// in the system font the style keeps its weight (fontOf).
function familyFor(weight: TextStyle['fontWeight']): TextStyle {
  const w = String(weight);
  if (w === '500') return fontOf('textMedium');
  if (w === 'bold' || Number(w) >= 600) return fontOf('textSemi');
  return fontOf('text');
}

// Variants that use the display face or tiny sizes stop growing at 130 % text size.
const CAPPED: TypeName[] = ['display', 'largeTitle', 'title', 'stat', 'label', 'tab'];

// Read when drawn, not at start-up, so it follows the type of the language on screen (DESIGN 6.2).
const looseBody = (): TextStyle => ({ fontFamily: Type.body.fontFamily, letterSpacing: Type.body.letterSpacing });

// Text inside a Text inherits its parent's font and colour unless it asks for its own.
const InsideText = createContext(false);

// Android upper-cases with the phone's language, not the app's (React Native's TextTransform), so a Turkish or
// Azerbaijani phone shows "SETTİNGS" in an English app. There the capitals are made here, without a language
// (DESIGN 6.2). Read once: Android restarts the app when the phone's language changes.
let dottedCaps: boolean | null = null;
function phoneDotsCapitalI(): boolean {
  if (dottedCaps === null) {
    const code = (getLocales()[0]?.languageCode ?? '').toLowerCase();
    dottedCaps = code === 'tr' || code === 'az';
  }
  return dottedCaps;
}

// The words of a Text whose children are only words and numbers, or null.
function wordsOf(children: ReactNode): string | null {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (!Array.isArray(children)) return null;
  let out = '';
  for (const child of children) {
    if (typeof child === 'string' || typeof child === 'number') out += String(child);
    else if (child !== null && child !== undefined && child !== false) return null;
  }
  return out;
}

// The styles that hold sentences: on Android, words break with a hyphen in every language but English, so long
// words fit (DESIGN 6.4). English keeps today's line breaks.
const SENTENCES: readonly (TypeName | undefined)[] = [undefined, 'body', 'callout', 'footnote'];

// Inside <LtrOnly> (an address, a code, the owner centre) words are laid out left to right in every language
// (DESIGN 5.4), also where they are translated, as a block's own words there are (a field's "(optional)", a link's
// lead): the paragraph is left to right instead of taking the direction of its first letter, and on the web each
// run inside it is isolated, so a run in a right-to-left language keeps the place it has in English. React Native's
// types list no dir.
const LTR_PARAGRAPH = WEB ? ({ dir: 'ltr' } as object) : null;
const LTR_RUN = WEB ? ({ dir: 'auto' } as object) : null;
const NATIVE_LTR: TextStyle | null = WEB ? null : { writingDirection: 'ltr' };

// Letters of the right-to-left scripts (Hebrew, Arabic and their neighbours, N'Ko, Adlam; not their digits), any
// letter, and the marks that only a message or a format puts in a text: isolates around its arguments, and the marks
// and overrides that settle an order (DESIGN 1.7).
const RTL_LETTERS = /[\u05D0-\u065F\u066E-\u06EF\u06FA-\u085F\u0860-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u{1E900}-\u{1E95F}]/gu;
const LETTERS = /\p{L}/gu;
const MESSAGE_MARKS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
// One number, with nothing before it that belongs to it (a minus, a plus): "0", "8 000 /", "16:30", "50%". Two numbers
// ("25–30", "3 × 10", a phone number in groups) keep the order they are written in.
const ONE_NUMBER = /^(?:[^\p{Nd}]*[^\p{Nd}+\-−])?\p{Nd}+(?:[.,:'’٫٬\u00A0\u202F]\p{Nd}+)*[^\p{Nd}]*$/u;

// The words a Text holds, those of the elements in it too; an element that keeps its words to itself (an icon, a <T>)
// gives none.
function wordsIn(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(wordsIn).join('');
  if (isValidElement(node)) return wordsIn((node as ReactElement<{ children?: ReactNode }>).props.children);
  return '';
}

// Whether a Text holds a <T> of '@/i18n', which draws its message itself, so wordsIn() cannot see it. It is known by its
// key, `k`: importing T here would go round in a circle (see the runtime import above).
function holdsMessage(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(holdsMessage);
  if (!isValidElement(node)) return false;
  const { k, children } = (node as ReactElement<{ k?: unknown; children?: ReactNode }>).props;
  return typeof k === 'string' || holdsMessage(children);
}

// The direction of a paragraph of the web: the app's for a message, 'auto' (its own letters decide) for a person's own
// words. A text is taken for a message when it holds a message's marks, or when most of its letters go the app's way,
// whatever it starts with (a list that opens with an Arabic name, "Voltrix" in Arabic words); in a right-to-left app
// also when it has no letter and at most one number. null: nothing to settle, no right-to-left letter in a left-to-right
// app.
function paragraphDir(words: string, rtl: boolean): 'ltr' | 'rtl' | 'auto' | null {
  const app = rtl ? 'rtl' : 'ltr';
  const right = words.match(RTL_LETTERS)?.length ?? 0;
  if (!rtl && !right) return null;
  if (MESSAGE_MARKS.test(words)) return app;
  const all = words.match(LETTERS)?.length ?? 0;
  if (!rtl) return right * 2 > all ? 'auto' : app;
  if (all || right) return right * 2 > all ? app : 'auto';
  return /\p{Nd}/u.test(words) && !ONE_NUMBER.test(words) ? 'auto' : app;
}

// The side of the page a text starts or ends at, for a paragraph of its own direction (align() is the paragraph's side).
function pageEdge(rtl: boolean, side: 'start' | 'end'): 'left' | 'right' {
  return rtl === (side === 'start') ? 'right' : 'left';
}

// On the web react-native-web gives every text dir="auto", so its first letter decides: a message that starts with a
// name in another direction would turn round as a whole, and a name, a time or an amount with no letter of a
// right-to-left language would sit at the wrong edge of its page. So a message takes the app's direction, and a
// person's own words keep theirs but start at the page's start edge. A text that says its direction or its language
// itself is left as it is. A phone lays its texts out from the page's start edge by itself.
function webParagraph(children: ReactNode, own: TextStyle | undefined, rtl: boolean) {
  const dir = holdsMessage(children) ? (rtl ? 'rtl' : 'ltr') : paragraphDir(wordsIn(children), rtl);
  if (!dir) return null;
  const side = own?.textAlign as string | undefined;
  const edge =
    !side || side === 'auto' || side === 'start' ? pageEdge(rtl, 'start') : side === 'end' ? pageEdge(rtl, 'end') : null;
  return { dir: { dir } as object, edge: dir === 'auto' && edge ? { textAlign: edge } : null };
}

// The same for a text box of the web: the app's direction while it is empty, so its example reads and sits as the page
// does. Once something is typed, the words keep their own direction (a number, an address or a code its order) and
// start at the page's start edge. Spread on a TextInput: `{...props}`, with `edge` last in its style.
export function useFieldDir(value: string | null | undefined): { props: object | null; edge: TextStyle | null } {
  const rtl = useRTL();
  if (!WEB || !rtl) return { props: null, edge: null };
  return value ? { props: { dir: 'auto' }, edge: { textAlign: pageEdge(rtl, 'start') } } : { props: { dir: 'rtl' }, edge: null };
}

// The app's text: a type role (`variant`, body by default) and a colour role (`tone`).
export function Text({
  variant,
  tone,
  style,
  maxFontSizeMultiplier,
  children,
  ...rest
}: TextProps & { variant?: TypeName; tone?: Tone }) {
  const nested = useContext(InsideText);
  const ltr = useInsideLtr();
  const rtl = useRTL();
  let own = StyleSheet.flatten(style) as TextStyle | undefined;
  if (own && own.fontWeight != null && !own.fontFamily) {
    const { fontWeight, ...others } = own;
    own = { ...others, ...familyFor(fontWeight) };
  }
  // An older style with its own size and no line height keeps the font's natural spacing rather
  // than body's 24, so small text doesn't spread out.
  const type = variant ? Type[variant] : own?.fontSize != null && own.lineHeight == null ? looseBody() : Type.body;
  const base = nested
    ? [variant ? Type[variant] : null, tone ? { color: toneColor(tone) } : null]
    : [type, { color: toneColor(tone ?? 'primary') }];
  const multiplier = maxFontSizeMultiplier ?? (variant && CAPPED.includes(variant) ? 1.3 : undefined);
  let shown = children;
  let spoken = rest.accessibilityLabel;
  let caps: TextStyle | null = null;
  if (Platform.OS === 'android') {
    const transform = own?.textTransform ?? (variant ? Type[variant].textTransform : undefined);
    const words = transform === 'uppercase' && phoneDotsCapitalI() ? wordsOf(children) : null;
    if (words !== null) {
      // Screen readers read the words as written, not letter by letter as capitals may be.
      shown = words.toUpperCase();
      spoken ??= words;
      caps = { textTransform: 'none' };
    }
  }
  const hyphens =
    Platform.OS === 'android' && SENTENCES.includes(variant) && locale().split('-')[0] !== 'en'
      ? ({ android_hyphenationFrequency: 'normal' } as const)
      : null;
  const says = rest as { dir?: string; lang?: string };
  const paragraph =
    WEB && !nested && !ltr && says.dir === undefined && says.lang === undefined ? webParagraph(children, own, rtl) : null;
  const text = (
    <RNText
      {...hyphens}
      {...(ltr ? (nested ? LTR_RUN : LTR_PARAGRAPH) : paragraph?.dir)}
      {...rest}
      accessibilityLabel={spoken}
      maxFontSizeMultiplier={multiplier}
      style={[...base, ltr && !nested ? NATIVE_LTR : null, own, caps, paragraph?.edge]}>
      {shown}
    </RNText>
  );
  return nested ? text : <InsideText.Provider value>{text}</InsideText.Provider>;
}

export function Title(props: TextProps) {
  return <Text variant="largeTitle" accessibilityRole="header" {...props} />;
}

export function Body({ secondary, ...rest }: TextProps & { secondary?: boolean }) {
  return <Text variant="body" tone={secondary ? 'secondary' : 'primary'} {...rest} />;
}

// ---------- Buttons ----------

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  size?: 'large' | 'medium' | 'small';
  // A leading icon (outline set).
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  // In a narrow spot ("+250 ml" in a habit tile) the label stays on one line and shrinks a little when it doesn't fit.
  // A browser can't shrink it, so there it takes a second line.
  oneLine?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const SIZES = {
  large: { height: 52, padding: 24, radius: Radius.medium, font: 16, icon: 18 },
  medium: { height: 44, padding: 20, radius: Radius.medium, font: 15, icon: 18 },
  small: { height: 36, padding: 14, radius: 10, font: 14, icon: 16 },
} as const;

// One primary (orange) button per view; secondary and ghost for the rest; destructive in red.
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  loading,
  disabled,
  oneLine,
  accessibilityLabel,
  testID,
  style,
}: ButtonProps) {
  const reduceMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const press = (to: number) =>
    Animated.spring(scale, { toValue: to, ...Spring.press, useNativeDriver: NATIVE_DRIVER }).start();
  const s = SIZES[size];
  const inactive = disabled || loading;
  const { hovered, hover } = useHover(!!inactive);
  // Disabled buttons turn neutral rather than a faded orange.
  const off = disabled && !loading;

  function fill(pressed: boolean) {
    if (off) return variant === 'ghost' ? 'transparent' : Colors.tint;
    if (variant === 'primary') return pressed ? Colors.accentPressed : Colors.accent;
    if (variant === 'ghost') return pressed ? Colors.tint : 'transparent';
    return pressed ? Colors.tintPressed : Colors.tint;
  }
  const color = off
    ? Colors.textTertiary
    : variant === 'primary'
      ? Colors.onAccent
      : variant === 'destructive'
        ? Colors.danger
        : Colors.text;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !!inactive, busy: !!loading }}
        testID={testID}
        onPress={() => {
          // The one main action of a screen answers with a light tap on a phone.
          if (variant === 'primary') haptic.tap();
          onPress();
        }}
        disabled={inactive}
        hitSlop={size === 'small' ? 4 : undefined}
        onPressIn={() => {
          if (!reduceMotion) press(0.98);
        }}
        onPressOut={() => press(1)}
        {...hover}
        style={({ pressed }) => [
          styles.button,
          pointer,
          {
            minHeight: s.height,
            paddingHorizontal: oneLine ? Spacing.two : s.padding,
            // Room above and below a label that wraps to two lines at large text sizes.
            paddingVertical: Spacing.two,
            borderRadius: s.radius,
            backgroundColor: fill(pressed || (hovered && !inactive)),
          },
        ]}>
        {/* While loading, the label keeps the button's width and a spinner shows in its place. */}
        <View style={[styles.buttonInner, loading && { opacity: 0 }]}>
          {oneLine ? <View style={[styles.buttonGiveStart, { width: s.padding - Spacing.two }]} /> : null}
          {icon ? <DirIcon name={icon} size={s.icon} color={color} /> : null}
          <Text
            variant="button"
            style={[{ color, fontSize: s.font, textAlign: 'center' }, oneLine && { flexShrink: 1 }]}
            numberOfLines={oneLine ? (WEB ? 2 : 1) : undefined}
            adjustsFontSizeToFit={oneLine}
            minimumFontScale={0.75}>
            {title}
          </Text>
          {oneLine ? <View style={[styles.buttonGiveEnd, { width: s.padding - Spacing.two }]} /> : null}
        </View>
        {loading ? <ActivityIndicator color={color} style={StyleSheet.absoluteFill} /> : null}
      </Pressable>
    </Animated.View>
  );
}

// A quiet text link under a form: an optional lead-in in the secondary colour ("New here?") and the
// action in the text colour (`tone` danger for one that deletes, as the Settings row). Never as heavy
// as a button. With `end` it sits at the right edge, under a field ("Forgot password?").
export function TextLink({
  lead,
  label,
  onPress,
  end,
  tone = 'primary',
  testID,
}: {
  lead?: string;
  label: string;
  onPress: () => void;
  end?: boolean;
  // Danger for Delete account, the one quiet link that can't be undone.
  tone?: 'primary' | 'danger';
  testID?: string;
}) {
  const { hovered, hover } = useHover();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lead ? t('shared.blocks.textLink.spoken', { lead, label }) : label}
      testID={testID}
      onPress={onPress}
      {...hover}
      style={[styles.textLink, end && styles.textLinkEnd, pointer]}>
      {({ pressed }) => {
        const link = (words: ReactNode) => (
          <Text
            tone={tone}
            style={{
              ...fontOf(lead ? 'textSemi' : 'textMedium'),
              textDecorationLine: pressed || hovered ? 'underline' : 'none',
            }}>
            {words}
          </Text>
        );
        return (
          <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            {lead ? drawn(parts('shared.blocks.textLink.lead', { lead, label }), { link }) : link(label)}
          </Text>
        );
      }}
    </Pressable>
  );
}

// A round icon-only button. `label` is what screen readers say, so it is required.
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'plain',
  tone = 'primary',
  disabled,
  testID,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  variant?: 'plain' | 'tonal';
  // Secondary for a row action repeated down a list, such as a bin on every row, so it recedes.
  tone?: 'primary' | 'secondary';
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { hovered, hover } = useHover(!!disabled);
  const tonal = variant === 'tonal';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      hitSlop={tonal ? 2 : 0}
      {...hover}
      style={({ pressed }) => [
        tonal ? styles.iconTonal : styles.iconPlain,
        pointer,
        tonal
          ? { backgroundColor: pressed || hovered ? Colors.tintPressed : Colors.tint }
          : (pressed || hovered) && { backgroundColor: Colors.tint },
        disabled && { opacity: 0.4 },
        style,
      ]}>
      <DirIcon name={icon} size={tonal ? 20 : 24} color={tone === 'secondary' ? Colors.textSecondary : Colors.text} />
    </Pressable>
  );
}

// ---------- Inputs ----------

type FieldProps = TextInputProps & {
  label: string;
  error?: string | null;
  optional?: boolean;
  icon?: IconName;
  // A short word or symbol before what is typed, such as the currency ("R").
  prefix?: string;
  // A password box: hidden as it is typed, with an eye button on the right to show it.
  password?: boolean;
  // Lets Next on the keyboard move to this field (React 19 passes `ref` as a prop).
  ref?: Ref<TextInput>;
};

// A labelled text box. The label stays above the field; focus and errors show on its border.
// Focus is drawn in the text colour, which stands out on every theme and with every accent.
export function TextField({
  label,
  error,
  optional,
  icon,
  prefix,
  password,
  style,
  onFocus,
  onBlur,
  onChangeText,
  ...rest
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  // What is typed in a field that keeps its own words.
  const [typed, setTyped] = useState(rest.defaultValue ?? '');
  const dir = useFieldDir(rest.value ?? typed);
  const border = error ? Colors.danger : focused ? Colors.text : 'transparent';
  const boxed = !!icon || !!password || !!prefix;
  const input = (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={Colors.textSecondary}
      selectionColor={Colors.accent}
      {...(password ? ({ secureTextEntry: !shown, autoCapitalize: 'none', autoCorrect: false } as const) : null)}
      {...dir.props}
      onChangeText={(words) => {
        if (rest.value === undefined) setTyped(words);
        onChangeText?.(words);
      }}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[boxed ? styles.inputBare : [styles.input, { borderColor: border }], dir.edge, style]}
      {...rest}
    />
  );
  return (
    <View style={{ gap: Spacing.two }}>
      <Text variant="footnote" tone="secondary" style={{ ...fontOf('textMedium') }}>
        {optional
          ? drawn(parts('shared.blocks.field.optional', { label }), {
              optional: (words) => <Text style={{ ...fontOf('text') }}>{words}</Text>,
            })
          : label}
      </Text>
      {boxed ? (
        <View style={[styles.inputBox, styles.inputRow, password && styles.inputBoxEnd, { borderColor: border }]}>
          {icon ? <DirIcon name={icon} size={18} color={Colors.textSecondary} /> : null}
          {prefix ? (
            <Text variant="body" tone="secondary" style={Tabular}>
              {prefix}
            </Text>
          ) : null}
          {input}
          {password ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(shown ? 'shared.blocks.password.hide' : 'shared.blocks.password.show')}
              onPress={() => setShown((s) => !s)}
              style={[styles.eye, pointer]}>
              {({ pressed }) => (
                <Ionicons
                  name={shown ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={pressed ? Colors.text : Colors.textSecondary}
                />
              )}
            </Pressable>
          ) : null}
        </View>
      ) : (
        input
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// A search box: magnifier, placeholder and a clear button once something is typed. Focus shows as a
// border in the text colour around the whole box, like TextField.
export function SearchField({
  value,
  onChangeText,
  placeholder,
  style,
  onFocus,
  onBlur,
  ...rest
}: Omit<TextInputProps, 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const dir = useFieldDir(value);
  return (
    <View style={[styles.search, focused && { borderColor: Colors.text }, style]}>
      <Ionicons name="search-outline" size={18} color={Colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={Colors.textSecondary}
        selectionColor={Colors.accent}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        {...dir.props}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.searchInput, dir.edge]}
        {...rest}
      />
      {value ? (
        // The x is small; the button around it is a full 44 square (hitSlop does nothing on the web).
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('shared.blocks.search.clear')}
          onPress={() => onChangeText('')}
          style={[styles.searchClear, pointer]}>
          {({ pressed }) => (
            <Ionicons name="close-circle" size={18} color={pressed ? Colors.textSecondary : Colors.textTertiary} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

// The selected segment of a segmented control: a raised, monochrome pill on the tint track
// (never orange). Light themes lift it with a soft shadow; dark themes with a lighter fill.
export function segmentOn(): ViewStyle {
  return Colors.scheme === 'light'
    ? { backgroundColor: Colors.surfaceHigh, boxShadow: '0 1px 3px rgba(14,14,15,0.12)' }
    : { backgroundColor: Colors.tintPressed };
}

// Two to four choices in one row: Workouts / Sessions, Navy / Light / Auto. The raised pill slides
// to the new choice (instantly with reduced motion). A value that is none of the options shows no pill.
// Labels stay on one line, a little smaller when they need to; four choices with large text sit two
// to a row, so no word ever breaks.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testID,
  style,
}: {
  // A disabled option shows in a fainter colour and can't be chosen. `accessibilityLabel` says more than the label.
  options: readonly { value: T; label: string; disabled?: boolean; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const grid = fontScale > 1.15 && options.length >= 4;
  const found = options.findIndex((o) => o.value === value);
  const index = Math.max(0, found);
  const [width, setWidth] = useState(0);
  const [position] = useState(() => new Animated.Value(index));
  // The pill slides towards the end: to the left in a right-to-left language.
  const sign = useDirSign();
  useEffect(() => {
    if (reduceMotion) position.setValue(index);
    else Animated.spring(position, { toValue: index, ...Spring.move, useNativeDriver: NATIVE_DRIVER }).start();
  }, [index, position, reduceMotion]);
  // Until the row has been measured the selected segment draws its own pill (and always in a grid).
  const segment = width > 0 ? (width - 2 * SEGMENT_INSET) / (grid ? 2 : options.length) : 0;
  const last = Math.max(1, options.length - 1);
  // One size for every label, the one the longest fits at.
  const longest = longestOf(options.map((o) => o.label));
  const size = fitFont(longest, segment - 2 * Spacing.two, Type.callout.fontSize ?? 15, fontScale, 'callout');
  return (
    <View
      style={[styles.segmented, grid && styles.segmentedGrid, style]}
      accessibilityRole="tablist"
      testID={testID}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {segment > 0 && found >= 0 && !grid ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentPill,
            segmentOn(),
            {
              width: segment,
              transform: [
                {
                  translateX: position.interpolate({ inputRange: [0, last], outputRange: [0, sign * last * segment] }),
                },
              ],
            },
          ]}
        />
      ) : null}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            accessibilityRole="tab"
            accessibilityLabel={o.accessibilityLabel}
            accessibilityState={{ selected, disabled: !!o.disabled }}
            aria-selected={selected}
            aria-disabled={!!o.disabled}
            disabled={o.disabled}
            onPress={() => {
              if (selected) return;
              haptic.select();
              onChange(o.value);
            }}
            style={[
              styles.segment,
              grid && styles.segmentInGrid,
              !o.disabled && pointer,
              selected && (grid || segment === 0) && segmentOn(),
            ]}>
            <Text
              variant="callout"
              tone={selected ? 'primary' : o.disabled ? 'tertiary' : 'secondary'}
              style={{
                ...fontOf('textSemi'),
                textAlign: 'center',
                fontSize: size,
                lineHeight: Math.round(size * 1.4),
              }}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// An on / off switch: a monochrome track (text-coloured when on, never orange) and a white knob
// that slides across. The label next to it should also toggle it, so pass the same handler there.
export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
  disabled,
  testID,
  style,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const [knob] = useState(() => new Animated.Value(value ? 1 : 0));
  // On is towards the end: the knob slides left in a right-to-left language.
  const sign = useDirSign();
  useEffect(() => {
    if (reduceMotion) knob.setValue(value ? 1 : 0);
    else
      Animated.timing(knob, {
        toValue: value ? 1 : 0,
        duration: 150,
        easing: Ease.standard,
        useNativeDriver: NATIVE_DRIVER,
      }).start();
  }, [knob, reduceMotion, value]);
  // On a dark theme the "on" track is white, so its knob takes the page colour instead.
  const knobColor = value && Colors.scheme === 'dark' ? Colors.background : BRAND.white;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      aria-checked={value}
      aria-disabled={!!disabled}
      testID={testID}
      disabled={disabled}
      onPress={() => {
        haptic.select(!value);
        onValueChange(!value);
      }}
      style={[styles.toggleTarget, pointer, disabled && { opacity: 0.4 }, style]}>
      <View style={[styles.toggleTrack, { backgroundColor: value ? Colors.text : Colors.track }]}>
        <Animated.View
          style={[
            styles.toggleKnob,
            {
              backgroundColor: knobColor,
              transform: [{ translateX: knob.interpolate({ inputRange: [0, 1], outputRange: [0, sign * 20] }) }],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

// ---------- Messages ----------

export function ErrorText({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  if (!children) return null;
  return (
    <View style={styles.errorRow} accessibilityRole="alert" testID={testID}>
      <Ionicons name="alert-circle-outline" size={14} color={Colors.danger} style={{ marginTop: 2 }} />
      <Text variant="footnote" tone="danger" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

type NoticeTone = 'neutral' | 'warning' | 'danger' | 'success';

const NOTICE_ICONS: Record<NoticeTone, IconName> = {
  neutral: 'information-circle-outline',
  warning: 'warning-outline',
  danger: 'alert-circle-outline',
  success: 'checkmark-circle-outline',
};

// The least room a notice's words keep beside its button; with less the button goes under them. Just under what "Try
// again" leaves them on a page 360 wide.
const NOTICE_WORDS = 143;
// The notice's icon and the gap after it.
const NOTICE_ICON = 20 + Spacing.tight;

// An inline banner: an icon in the tone's colour, a short message and maybe one small action. The action sits beside
// the words while they keep room to read well, and under them, where they start, when they wouldn't: a long label, a
// narrow phone, or large text. The layout decides (the row wraps), so nothing is measured and nothing jumps.
export function Notice({
  tone = 'neutral',
  children,
  action,
  onCard,
  style,
  testID,
}: PropsWithChildren<{
  tone?: NoticeTone;
  action?: { label: string; onPress: () => void; loading?: boolean; testID?: string };
  // On a card the notice uses the see-through fill instead of the card colour.
  onCard?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>) {
  const color = tone === 'neutral' ? Colors.textSecondary : Colors[tone];
  const { fontScale } = useWindowDimensions();
  const stacked = !!action && fontScale > 1.15;
  return (
    <View
      testID={testID}
      style={[styles.notice, { backgroundColor: onCard ? Colors.tint : Colors.surface }, style]}
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <View style={styles.noticeRow}>
        <View style={[styles.noticeWords, stacked && styles.noticeWordsAlone]}>
          <Ionicons name={NOTICE_ICONS[tone]} size={20} color={color} />
          <Text variant="callout" style={{ flex: 1 }}>
            {children}
          </Text>
        </View>
        {action ? (
          <Button
            title={action.label}
            onPress={action.onPress}
            loading={action.loading}
            variant="secondary"
            size="small"
            testID={action.testID}
            style={styles.noticeAction}
          />
        ) : null}
      </View>
    </View>
  );
}

// ---------- Surfaces ----------

// Every card's content starts 20 in from its edge, the same as a row's text, so stacked cards and
// groups share one left edge. A hero card is roomier top and bottom only.
const CARD_X = Spacing.gutter;
const CARD_Y = Spacing.gutter;
const HERO_Y = Spacing.four;

// A card: the warm surface colour, no border, no shadow. Never put a card inside a card.
// With `onPress` the content is one button; `footer` (a Join button) sits under it as its own
// button, never inside the card's, so screen readers and the web reach both.
export function Card({
  children,
  style,
  hero,
  onPress,
  footer,
  pressedFill,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  // The one big card at the top of a screen: roomier top and bottom.
  hero?: boolean;
  onPress?: () => void;
  footer?: ReactNode;
  // The pressed and hovered fill, for a card that isn't the surface colour.
  pressedFill?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}>) {
  const { hovered, hover } = useHover();
  const [pressed, setPressed] = useState(false);
  const look = [styles.card, hero && styles.hero, style];
  const footerView = footer ? <View style={{ marginTop: Spacing.gutter }}>{footer}</View> : null;
  if (!onPress) {
    return (
      <View style={look} testID={testID}>
        {children}
        {footerView}
      </View>
    );
  }
  const y = hero ? HERO_Y : CARD_Y;
  return (
    <View style={look} testID={testID}>
      {pressed || hovered ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: pressedFill ?? Colors.tint }]} />
      ) : null}
      {/* The pressable area reaches the card's edges, so the padding is part of the target. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        {...hover}
        style={[
          pointer,
          {
            marginHorizontal: -CARD_X,
            paddingHorizontal: CARD_X,
            marginTop: -y,
            paddingTop: y,
            ...(footer ? null : { marginBottom: -y, paddingBottom: y }),
          },
        ]}>
        {children}
      </Pressable>
      {footerView}
    </View>
  );
}

// One card holding a list of rows separated by hairlines.
export function Group({
  children,
  style,
  testID,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; testID?: string }>) {
  return (
    <View style={[styles.group, style]} testID={testID}>
      {children}
    </View>
  );
}

// For FlatList rows that can't sit inside a Group: the first and last rows round the corners.
export function groupedItem(index: number, count: number): ViewStyle {
  return {
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    ...(index === 0 ? { borderTopStartRadius: Radius.large, borderTopEndRadius: Radius.large } : null),
    ...(index === count - 1 ? { borderBottomStartRadius: Radius.large, borderBottomEndRadius: Radius.large } : null),
  };
}

// A hairline on its own, for custom rows.
export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, { marginStart: inset }, style]} />;
}

// A neutral square holding a row's icon.
export function IconTile({ icon, color, style }: { icon: IconName; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.iconTile, style]}>
      <DirIcon name={icon} size={20} color={color ?? Colors.textSecondary} />
    </View>
  );
}

type ListRowProps = {
  title: string;
  subtitle?: ReactNode;
  // An avatar or IconTile on the left.
  leading?: ReactNode;
  // A short status (a pill or a dot and a word). With large text, or a long word, it moves under the title, so the
  // title keeps its width.
  status?: ReactNode;
  trailing?: ReactNode;
  // Shown by default when the row can be pressed.
  chevron?: boolean;
  onPress?: () => void;
  // The last row of a group has no hairline under it.
  last?: boolean;
  compact?: boolean;
  titleTone?: Tone;
  // Lines the title may take; 0 lets it wrap in full (a medical question must never be cut).
  titleLines?: number;
  titleStyle?: StyleProp<TextStyle>;
  // Lines a string subtitle may take (one by default, two with large text); 0 lets it wrap in full.
  subtitleLines?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: ComponentProps<typeof Pressable>['accessibilityState'];
  testID?: string;
};

// An icon by itself at a row's end (the check mark of a chosen row) only shows what the row's own state or words say, so
// screen readers skip it; one with a label of its own is read.
function isDecoration(node: ReactNode): boolean {
  if (!isValidElement(node) || (node.type !== Ionicons && node.type !== DirIcon)) return false;
  return !(node as ReactElement<{ accessibilityLabel?: string }>).props.accessibilityLabel;
}

// Words with something at their end (a status, an amount, a button). It sits beside them while they keep half the
// room, or all they need if that is less, and under them when they wouldn't. The layout decides (the row wraps), so
// nothing is measured. `plain` words hold no end of their own.
type WithEndProps = { words: ReactNode; end: ReactNode; hidden?: boolean; plain?: boolean };
function WithEnd({ words, end, hidden, plain }: WithEndProps) {
  return (
    <View style={styles.rowWrap}>
      <View style={[styles.rowWords, plain && styles.rowWordsPlain]}>{words}</View>
      <View style={styles.rowEnd} aria-hidden={hidden || undefined}>
        {end}
      </View>
    </View>
  );
}

// A row in a Group: leading, title and subtitle, status, trailing, chevron. The hairline under it
// starts where the title starts. With large text the title and subtitle may take two lines. A status or a trailing
// part that would leave the words too little room goes under them.
export function ListRow({
  title,
  subtitle,
  leading,
  status,
  trailing,
  chevron,
  onPress,
  last,
  compact,
  titleTone,
  titleLines = 1,
  titleStyle,
  subtitleLines = 1,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  testID,
}: ListRowProps) {
  const { hovered, hover } = useHover();
  const large = useWindowDimensions().fontScale > 1.15;
  const showChevron = chevron ?? !!onPress;
  let words = (
    <View style={styles.rowText}>
      <Text
        variant="rowTitle"
        tone={titleTone}
        numberOfLines={titleLines === 0 ? undefined : large ? Math.max(titleLines, 2) : titleLines}
        style={titleStyle}>
        {title}
      </Text>
      {typeof subtitle === 'string' ? (
        <Text
          variant="footnote"
          tone="secondary"
          numberOfLines={subtitleLines === 0 ? undefined : large ? Math.max(subtitleLines, 2) : subtitleLines}>
          {subtitle}
        </Text>
      ) : (
        subtitle
      )}
      {status && large ? <View style={styles.rowStatusBelow}>{status}</View> : null}
    </View>
  );
  if (status && !large) words = <WithEnd words={words} end={status} plain />;
  if (trailing)
    words = <WithEnd words={words} end={trailing} hidden={isDecoration(trailing)} plain={!status || large} />;
  const content = (
    <>
      {leading ? <View style={styles.rowLeading}>{leading}</View> : null}
      <View style={[styles.rowBody, { minHeight: compact ? 56 : 64 }, !last && styles.rowLine]}>
        <View style={styles.rowMain}>{words}</View>
        {showChevron ? <DirIcon name="chevron-forward" size={16} color={Colors.textTertiary} /> : null}
      </View>
    </>
  );
  if (!onPress)
    return (
      <View style={styles.row} testID={testID}>
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      testID={testID}
      onPress={onPress}
      {...hover}
      style={({ pressed }) => [styles.row, pointer, (pressed || hovered) && { backgroundColor: Colors.tint }]}>
      {content}
    </Pressable>
  );
}

// A titled block of a page: an uppercase label and maybe one quiet action on the right ("See all ›"),
// always quieter than the label it sits beside. An action that doesn't go anywhere ("Clear") sets
// `chevron: false`.
export function Section({
  title,
  action,
  children,
  style,
}: PropsWithChildren<{
  title: string;
  action?: { label: string; onPress: () => void; accessibilityLabel?: string; testID?: string; chevron?: boolean };
  style?: StyleProp<ViewStyle>;
}>) {
  const { hovered, hover } = useHover();
  return (
    <View style={[{ gap: Spacing.tight }, style]}>
      <View style={styles.sectionHeader}>
        <Text variant="label" tone="secondary" style={{ flex: 1 }} accessibilityRole="header">
          {title}
        </Text>
        {action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel}
            onPress={action.onPress}
            testID={action.testID}
            {...hover}
            style={[styles.sectionAction, pointer]}>
            {({ pressed }) => (
              <>
                <Text
                  variant="footnote"
                  tone={pressed || hovered ? 'primary' : 'secondary'}
                  style={{ ...fontOf('textMedium') }}>
                  {action.label}
                </Text>
                {action.chevron === false ? null : (
                  <DirIcon
                    name="chevron-forward"
                    size={12}
                    color={pressed || hovered ? Colors.text : Colors.textTertiary}
                  />
                )}
              </>
            )}
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

// The top of a tab screen. With an eyebrow (and the Rising V), the icon buttons share the eyebrow's
// line and the big uppercase title has the full width below; without one, the buttons sit beside
// the title. The title takes the lines it needs, the eyebrow two at most.
export function PageHeader({
  eyebrow,
  title,
  brand,
  actions,
  onTitlePress,
  titleAccessibilityLabel,
}: {
  eyebrow?: string;
  title: string;
  // The Rising V before the eyebrow.
  brand?: boolean;
  actions?: ReactNode;
  onTitlePress?: () => void;
  titleAccessibilityLabel?: string;
}) {
  const heading = (
    <Text variant="largeTitle" accessibilityRole="header">
      {title}
    </Text>
  );
  const titleView = onTitlePress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titleAccessibilityLabel}
      onPress={onTitlePress}
      style={[{ alignSelf: 'flex-start' }, pointer]}>
      {heading}
    </Pressable>
  ) : (
    heading
  );
  if (!brand && !eyebrow) {
    return (
      <View style={styles.pageHeaderRow}>
        <View style={{ flex: 1 }}>{titleView}</View>
        {actions ? <View style={styles.pageActionsBeside}>{actions}</View> : null}
      </View>
    );
  }
  return (
    <View style={{ gap: Spacing.one }}>
      <View style={styles.eyebrow}>
        {brand ? <VMark height={14} /> : null}
        <Text variant="label" tone="secondary" numberOfLines={2} style={{ flex: 1 }}>
          {eyebrow ?? ''}
        </Text>
        {actions ? <View style={styles.pageActions}>{actions}</View> : null}
      </View>
      {titleView}
    </View>
  );
}

// A row of round shortcuts, each a tonal circle with an outline icon and a short label under it.
export function Shortcuts({
  items,
}: {
  items: { icon: IconName; label: string; onPress: () => void; accessibilityLabel?: string }[];
}) {
  // Every label is drawn at the size that fits the longest one, so the row reads as one.
  const longest = longestOf(items.map((item) => item.label));
  return (
    <View style={styles.shortcuts}>
      {items.map((item) => (
        <Shortcut key={item.label} {...item} longest={longest} />
      ))}
    </View>
  );
}

function Shortcut({
  icon,
  label,
  longest,
  onPress,
  accessibilityLabel,
}: {
  icon: IconName;
  label: string;
  longest: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { hovered, hover } = useHover();
  const { fontScale } = useWindowDimensions();
  // The label stays whole on one line ("WhatsApp"), a little smaller when the text is large.
  const [width, setWidth] = useState(0);
  const size = fitFont(longest, width, Type.footnote.fontSize ?? 13, fontScale, 'footnote');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      {...hover}
      style={[styles.shortcut, pointer]}>
      {({ pressed }) => (
        <>
          <View style={[styles.shortcutCircle, (pressed || hovered) && { backgroundColor: Colors.tintPressed }]}>
            <DirIcon name={icon} size={22} color={Colors.text} />
          </View>
          <Text
            variant="footnote"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[styles.shortcutLabel, { fontSize: size, lineHeight: Math.round(size * 1.4) }]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

// ---------- Status ----------

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'muted';

function statusColor(tone: StatusTone) {
  if (tone === 'neutral') return Colors.textSecondary;
  // Muted pills are 12 px words on a tint, so they keep the secondary colour to stay above 4.5:1.
  if (tone === 'muted') return Colors.textSecondary;
  return Colors[tone];
}

// A coloured dot and a word: colour is never the only signal.
export function StatusDot({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <View style={styles.statusDotRow}>
      <View style={[styles.dot, { backgroundColor: statusColor(tone) }]} />
      <Text
        variant="footnote"
        tone="secondary"
        style={{ ...fontOf('textMedium'), flexShrink: 1 }}
        numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

// A word on a tinted pill, on two lines where a language needs them. On light themes the word is a deeper shade of its
// colour on a lighter tint, so 12 px text clears 4.5:1 against the pill.
export function StatusPill({ tone, label, testID }: { tone: StatusTone; label: string; testID?: string }) {
  const color = statusColor(tone);
  const neutral = tone === 'neutral' || tone === 'muted';
  const light = Colors.scheme === 'light';
  const ink = neutral || !light ? color : mix(color, BRAND.iron, 0.15);
  const fill = neutral ? Colors.tint : withAlpha(color, light ? 0.1 : 0.14);
  return (
    <View style={[styles.pill, { backgroundColor: fill }]} testID={testID}>
      <Text style={[styles.pillText, { color: ink }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </View>
  );
}

// ---------- Numbers ----------

// A quiet row of numbers separated by hairlines, no cards. Labels are sentence case. With large
// text the numbers go two to a row instead of cutting their labels short.
export function StatStrip({
  items,
}: {
  // `spoken` replaces "value label" for screen readers when the short label needs more words.
  items: {
    value: string | number | null | undefined;
    label: string;
    spoken?: string;
    // The value in the text face: an amount of zero ("R0"), where the display face's square 0 reads as
    // the letter O.
    plain?: boolean;
    onPress?: () => void;
    testID?: string;
  }[];
}) {
  const { fontScale } = useWindowDimensions();
  const grid = fontScale > 1.2 && items.length > 2;
  // A long value ("R12 400", "35–55" in a strip of three, "2 200" in four) makes every number in the
  // strip a little smaller, so none breaks over two lines and they still match. Narrower columns
  // take fewer characters at full size: as many Latin characters as below, fewer of a wider script's (DESIGN 6.4).
  // A number is written as the language writes numbers (its digits and grouping, DESIGN 4.4); text comes as it is.
  const values = items.map((item) => (typeof item.value === 'number' ? fmt().number(item.value) : item.value));
  const count = textTools().count;
  const longest = Math.max(...values.map((value) => count(value ?? '–')));
  const room = grid || items.length <= 2 ? 5 : items.length === 3 ? 4 : 3;
  const over = Math.ceil(Math.round(longest * (charWidth('stat') / charWidth('stat', 'en')) * 100) / 100 - room);
  const size = over <= 0 ? null : over === 1 ? 24 : over === 2 ? 21 : 18;
  // The numbers' line keeps its full height whatever their size, so a strip of dashes (still loading) is as tall as
  // the strip that replaces it, however long its values are. Stat text grows to 1.3 at most.
  const line = (Type.stat.lineHeight ?? 32) * Math.min(fontScale, 1.3);
  return (
    <View style={[styles.statStrip, grid && styles.statGrid]}>
      {items.map((item, i) => {
        const value = values[i];
        const content = (
          <>
            <View style={{ minHeight: line, justifyContent: 'center' }}>
              <Text
                variant="stat"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[
                  Tabular,
                  size ? { fontSize: size, lineHeight: size + 4 } : null,
                  item.plain && { ...fontOf('textSemi') },
                ]}>
                {value ?? '–'}
              </Text>
            </View>
            <Text variant="footnote" tone="secondary" numberOfLines={3} style={{ ...fontOf('textMedium') }}>
              {item.label}
            </Text>
          </>
        );
        const look = [styles.statItem, grid && styles.statItemGrid, (grid ? i % 2 === 1 : i > 0) && styles.statDivider];
        const spoken =
          item.spoken ??
          (value === null || value === undefined
            ? t('shared.blocks.stat.none', { label: item.label })
            : t('shared.blocks.stat.spoken', { value, label: item.label }));
        return item.onPress ? (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={spoken}
            testID={item.testID}
            onPress={item.onPress}
            style={({ pressed }) => [look, pointer, pressed && { backgroundColor: Colors.tint }]}>
            {content}
          </Pressable>
        ) : (
          <View
            key={item.label}
            style={look}
            testID={item.testID}
            accessible
            accessibilityLabel={spoken}>
            {content}
          </View>
        );
      })}
    </View>
  );
}

// A thin bar for progress. Text-coloured unless it is the screen's main number. The fill grows
// with a transform, so no layout runs while it moves.
export function ProgressBar({
  progress,
  color,
  height = 4,
}: {
  // 0 to 1; more than 1 shows a full bar.
  progress: number;
  color?: string;
  height?: number;
}) {
  const reduceMotion = useReducedMotion();
  const [share] = useState(() => new Animated.Value(0));
  // The bar fills from the start edge; a transform's origin never flips by itself.
  const rtl = useRTL();
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  useEffect(() => {
    if (reduceMotion) share.setValue(p);
    else
      Animated.timing(share, {
        toValue: p,
        duration: Duration.enter,
        easing: Ease.standard,
        useNativeDriver: NATIVE_DRIVER,
      }).start();
  }, [p, reduceMotion, share]);
  return (
    <View style={[styles.bar, { height, borderRadius: height / 2 }]}>
      <Animated.View
        style={{
          height,
          borderRadius: height / 2,
          backgroundColor: color ?? Colors.text,
          transformOrigin: rtl ? 'right' : 'left',
          transform: [{ scaleX: share }],
        }}
      />
    </View>
  );
}

// ---------- Motion ----------

// The first appearance of a card or group: up 8 and fade in, once, on mount. Only the first six are
// staggered. With reduced motion it only fades.
export function EnterUp({
  index = 0,
  children,
  style,
}: PropsWithChildren<{ index?: number; style?: StyleProp<ViewStyle> }>) {
  const reduceMotion = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: Duration.enter,
      delay: Math.min(index, 5) * 40,
      easing: Ease.enter,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [index, shown]);
  const rise = shown.interpolate({ inputRange: [0, 1], outputRange: [reduceMotion ? 0 : 8, 0] });
  return (
    <Animated.View style={[{ opacity: shown, transform: [{ translateY: rise }] }, style]}>{children}</Animated.View>
  );
}

// ---------- Loading ----------

// False until `ms` has passed, so fast loads show nothing instead of a flash of skeleton.
export function useDelayed(ms = 300) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return shown;
}

// Every skeleton on screen pulses together from one shared loop, which runs only while one shows.
const pulse = new Animated.Value(1);
const pulsing = { count: 0, loop: null as Animated.CompositeAnimation | null };

function joinPulse() {
  pulsing.count += 1;
  if (pulsing.count > 1) return;
  // Never an "interaction": on the web (no native driver) a loop that counts as one holds back everything that
  // waits for interactions to end, such as a long list rendering its rows past the first screen.
  const half = {
    duration: Duration.pulse / 2,
    easing: Ease.standard,
    useNativeDriver: NATIVE_DRIVER,
    isInteraction: false,
  };
  pulsing.loop = Animated.loop(
    Animated.sequence([
      Animated.timing(pulse, { toValue: 0.55, ...half }),
      Animated.timing(pulse, { toValue: 1, ...half }),
    ]),
  );
  pulsing.loop.start();
}

function leavePulse() {
  pulsing.count -= 1;
  if (pulsing.count > 0) return;
  pulsing.loop?.stop();
  pulsing.loop = null;
  pulse.setValue(1);
}

// A placeholder block that gently pulses while the real thing loads (still with reduced motion).
export function Skeleton({
  width,
  height,
  radius = Radius.small,
  style,
}: {
  width?: ViewStyle['width'];
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) return;
    joinPulse();
    return leavePulse;
  }, [reduceMotion]);
  return (
    <Animated.View
      style={[
        { width: width ?? '100%', height, borderRadius: radius, backgroundColor: Colors.tint },
        { opacity: reduceMotion ? 0.75 : pulse },
        style,
      ]}
    />
  );
}

// Placeholder rows shaped like ListRows, inside a Group. Shaped like the rows they stand in for: `avatar` (a person)
// or `icon` (an IconTile) on the left, `compact` rows, and `oneLine` for rows with a title only. In a sheet or on a
// card, `onCard` gives the group the see-through fill the sheet's own groups have; `inGroup` gives just the rows, as
// the last rows of a Group already there.
export function SkeletonRows({
  count,
  avatar,
  icon,
  compact,
  oneLine,
  onCard,
  inGroup,
  toggle,
}: {
  count: number;
  avatar?: boolean;
  icon?: boolean;
  compact?: boolean;
  oneLine?: boolean;
  onCard?: boolean;
  inGroup?: boolean;
  // Rows that end in a switch: the switch's place, so each row is as tall as the one it stands in for.
  toggle?: boolean;
}) {
  const rows = (
    <View accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          {avatar ? (
            <View style={styles.rowLeading}>
              <Skeleton width={44} height={44} radius={22} />
            </View>
          ) : icon ? (
            <View style={styles.rowLeading}>
              <Skeleton width={36} height={36} radius={10} />
            </View>
          ) : null}
          <View style={[styles.rowBody, { minHeight: compact ? 56 : 64 }, i < count - 1 && styles.rowLine]}>
            <View style={{ flex: 1, gap: Spacing.two }}>
              <Skeleton width="45%" height={12} radius={6} />
              {oneLine ? null : <Skeleton width="70%" height={10} radius={5} />}
            </View>
            {toggle ? (
              <View style={styles.toggleTarget}>
                <Skeleton width={50} height={30} radius={15} />
              </View>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
  if (inGroup) return rows;
  return <Group style={onCard ? { backgroundColor: Colors.tint } : undefined}>{rows}</Group>;
}

// ---------- Empty states ----------

type EmptyStateProps = {
  icon: IconName;
  title: string;
  message: string;
  action?: ReactNode;
  // One row inside a page ("Nothing booked today") instead of a centred block. Its words take the lines they need.
  compact?: boolean;
  testID?: string;
};

// Says what the state is, what will appear, and gives one action.
export function EmptyState({ icon, title, message, action, compact, testID }: EmptyStateProps) {
  if (compact) {
    return (
      <Group testID={testID}>
        <ListRow
          title={title}
          titleLines={0}
          subtitle={message}
          subtitleLines={0}
          leading={<IconTile icon={icon} />}
          trailing={action}
          last
        />
      </Group>
    );
  }
  return (
    <View style={styles.empty} testID={testID}>
      <View style={styles.emptyIcon}>
        <DirIcon name={icon} size={28} color={Colors.textSecondary} />
      </View>
      <Text variant="headline" style={{ textAlign: 'center', marginTop: Spacing.three }}>
        {title}
      </Text>
      <Text variant="callout" tone="secondary" style={styles.emptyMessage}>
        {message}
      </Text>
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

const styles = themed(() => ({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  // Never wider than the button, so a long label wraps inside it.
  buttonInner: {
    maxWidth: '100%',
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  // The part of a one-line button's side padding that a long label takes before it wraps or shrinks. The margins cancel
  // the row's gap.
  buttonGiveStart: {
    flexShrink: 1000,
    marginEnd: -Spacing.two,
  },
  buttonGiveEnd: {
    flexShrink: 1000,
    marginStart: -Spacing.two,
  },
  textLink: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'center',
    paddingHorizontal: Spacing.two,
  },
  // The words line up with the field's end edge; the tap area runs past it.
  textLinkEnd: {
    alignSelf: 'flex-end',
    marginEnd: -Spacing.two,
    marginTop: -Spacing.two,
  },
  iconPlain: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTonal: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 52,
    borderRadius: Radius.medium,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.tint,
    color: Colors.text,
    ...Type.body,
    paddingHorizontal: Spacing.three,
    // The border draws the focus; the browser's own outline would double it.
    ...(WEB ? { outlineWidth: 0 } : null),
  },
  // The same box as `input` without the text styles, for the row that holds an icon and the field.
  inputBox: {
    minHeight: 52,
    borderRadius: Radius.medium,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.tint,
    paddingHorizontal: Spacing.three,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  // The password box ends in the eye button, which brings its own room.
  inputBoxEnd: {
    paddingEnd: 0,
  },
  inputBare: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    color: Colors.text,
    ...Type.body,
    // The box around it draws the focus; the browser's own outline would sit inside it.
    ...(WEB ? { outlineWidth: 0 } : null),
  },
  eye: {
    width: 48,
    alignSelf: 'stretch',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: 44,
    paddingHorizontal: Spacing.tight - 2,
    borderRadius: Radius.medium,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.tint,
  },
  searchInput: {
    flex: 1,
    alignSelf: 'stretch',
    // Lets the box shrink at large text sizes instead of pushing the clear button out.
    minWidth: 0,
    color: Colors.text,
    ...Type.body,
    ...(WEB ? { outlineWidth: 0 } : null),
  },
  // A 44 square over the box's end (its 2 px border included).
  searchClear: {
    width: 44,
    height: 44,
    marginVertical: -2,
    marginEnd: -Spacing.tight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: {
    flexDirection: 'row',
    minHeight: 40,
    padding: SEGMENT_INSET,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
  },
  segmentPill: {
    position: 'absolute',
    top: SEGMENT_INSET,
    bottom: SEGMENT_INSET,
    start: SEGMENT_INSET,
    borderRadius: 10,
  },
  segment: {
    flex: 1,
    minHeight: 34,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  segmentedGrid: {
    flexWrap: 'wrap',
  },
  segmentInGrid: {
    flexBasis: '50%',
    flexGrow: 0,
    minHeight: 40,
  },
  // 44 high for the finger around a 50 x 30 track.
  toggleTarget: {
    minHeight: 44,
    minWidth: 50,
    justifyContent: 'center',
  },
  toggleTrack: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 2,
  },
  toggleKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  notice: {
    paddingVertical: Spacing.tight,
    paddingHorizontal: CARD_X,
    borderRadius: Radius.medium,
  },
  // Starts where the words start; the icon hangs before it, so a button on a line of its own lines up with the words.
  noticeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.tight,
    paddingStart: NOTICE_ICON,
  },
  noticeWords: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: NOTICE_WORDS + NOTICE_ICON,
    minWidth: 0,
    marginStart: -NOTICE_ICON,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  noticeWordsAlone: {
    flexBasis: '100%',
  },
  noticeAction: {
    maxWidth: '100%',
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    paddingHorizontal: CARD_X,
    paddingVertical: CARD_Y,
    overflow: 'hidden',
  },
  hero: {
    paddingVertical: HERO_Y,
  },
  group: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingStart: CARD_X,
  },
  rowLeading: {
    justifyContent: 'center',
    marginEnd: Spacing.tight,
  },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    paddingVertical: 10,
    paddingEnd: CARD_X,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
  },
  rowText: {
    gap: 2,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.tight,
    rowGap: 6,
  },
  // The least the words keep beside what follows them.
  rowWords: {
    flexGrow: 1,
    flexShrink: 1,
    // A phone can't tell that short words need less than half (see `rowWordsPlain`), so it asks for a little less.
    flexBasis: WEB ? '50%' : '46%',
    minWidth: 0,
  },
  // Short words ("Week 1") never push their status under them: they ask for no more than they need.
  rowWordsPlain: WEB ? ({ maxWidth: 'max-content' } as unknown as ViewStyle) : {},
  rowEnd: {
    flexShrink: 1,
    maxWidth: '100%',
    minWidth: 0,
  },
  rowStatusBelow: {
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
  },
  rowLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 22,
  },
  // 44 high for the finger, drawn in the 22 of the header row.
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    marginVertical: -11,
    paddingStart: Spacing.tight,
    paddingEnd: Spacing.two,
    marginEnd: -Spacing.two,
  },
  pageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 40,
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 32,
  },
  // The 44 buttons take only the 32 of the eyebrow line, so the title doesn't move down.
  pageActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginEnd: -10,
    marginVertical: -6,
  },
  pageActionsBeside: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  shortcuts: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  shortcut: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  shortcutCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  shortcutLabel: {
    ...fontOf('textMedium'),
    textAlign: 'center',
  },
  statusDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pill: {
    minHeight: 24,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    ...fontOf('textMedium'),
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  statStrip: {
    flexDirection: 'row',
  },
  statGrid: {
    flexWrap: 'wrap',
    rowGap: Spacing.three,
  },
  statItem: {
    flex: 1,
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
  },
  statItemGrid: {
    flex: 0,
    flexBasis: '50%',
  },
  statDivider: {
    borderStartWidth: StyleSheet.hairlineWidth,
    borderStartColor: Colors.border,
    borderTopStartRadius: 0,
    borderBottomStartRadius: 0,
  },
  bar: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: Colors.track,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.hero,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMessage: {
    textAlign: 'center',
    maxWidth: 320,
    marginTop: Spacing.two,
  },
  emptyAction: {
    minWidth: 200,
    marginTop: Spacing.four,
  },
}));
