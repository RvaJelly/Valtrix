import { Tabs } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type ColorValue, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LtrOnly } from '@/components/dir';
import { Logo } from '@/components/logo';
import { fitFont, Text } from '@/components/ui';
import { Colors, fontOf, Layout, themed, Type } from '@/constants/theme';
import { t } from '@/i18n';
import { useFresh } from '@/lib/app-active';
import { useChat, useChatEvents } from '@/lib/chat-live';
import { steadyNow } from '@/lib/fresh-rule';
import { Ionicons } from '@/lib/ionicons';
import { useTabsShown } from '@/lib/nav';
import { homeCounts, refreshWaitingCount, useWaitingCount } from '@/lib/requests';
import { useTabsCovered } from '@/lib/screen-fresh';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Outline icons, filled for the open tab. In the bottom bar a short slanted orange bar (the angle
// of the V's rising stroke) sits inside the bar above the open tab's icon; in the sidebar the
// tinted pill marks the open tab. The tab bar draws the open tab's icon on top of the other one and
// fades between them, so the bar only shows on the open tab. The bar is part of the brand's V, so it
// slants the same way in every language (in an LtrOnly, DESIGN 5.4).
function tabIcon(name: IconName, sidebar: boolean) {
  return function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return (
      <View style={styles.icon}>
        {focused && !sidebar ? (
          <LtrOnly style={StyleSheet.absoluteFill} pointerEvents="none">
            <View style={styles.indicator} />
          </LtrOnly>
        ) : null}
        <Ionicons name={focused ? name : (`${name}-outline` as IconName)} size={24} color={color} />
      </View>
    );
  };
}

// Our own label, so it keeps the app's font, stops growing at 130 % text size (iPhone shows the
// large-content viewer instead, as its own tab bars do) and never loses its descenders.
// `size` keeps the longest label ("Programs", "Calendar") whole in a narrow bar with large text.
function tabLabel(sidebar: boolean, size: number) {
  return function TabLabel({
    color,
    position,
    children,
  }: {
    focused: boolean;
    color: ColorValue;
    position: 'beside-icon' | 'below-icon';
    children: string;
  }) {
    const beside = position === 'beside-icon';
    return (
      <Text
        variant="tab"
        numberOfLines={1}
        allowFontScaling={Platform.OS !== 'ios'}
        style={[sidebar ? styles.labelSidebar : beside ? styles.labelBeside : { fontSize: size }, { color }]}>
        {children}
      </Text>
    );
  };
}

// The small round count on a tab: the number, "99+" past 99 (coach.frame.tab.badge).
const BADGE_MAX = 99;
// The tab bar draws the count as a Text placed by its end edge inside the icon's 31 px wrapper (React Navigation's
// TabBarIcon), and a box placed by one edge alone can be no wider than its wrapper lets it, in CSS and Yoga alike:
// "99+" fits, a translation at the message's max ("[99+ ]" in en-XA) is cut short. The wrapper is drawn wider, with
// margins that give the room back, so the icon stays where it is and the count, anchored where it was, grows to its
// words.
const ICON_WRAP = 31;
const ICON_ROOM = 64;
const ICON_GROW = (ICON_ROOM - ICON_WRAP) / 2;
function badge(count: number) {
  return t('coach.frame.tab.badge', { shown: count > BADGE_MAX ? 'more' : 'all', count: Math.min(count, BADGE_MAX) });
}

// The bar's content: 4 above the item, then the item (5 + icon 28 + label 15 + 5).
const BAR_CONTENT = 57;

// The bar's count by the shared rule. It waits a moment first: a screen that loads the requests at the same
// moment (the Calendar, on coming back to the app) starts its load, and the count waits for that one instead of
// asking twice.
async function countWaiting() {
  const since = steadyNow();
  await new Promise((resolve) => setTimeout(resolve, 0));
  return homeCounts() || refreshWaitingCount(since);
}

export default function TabLayout() {
  const { unread } = useChat();
  useTabsShown();
  useTabsCovered();
  // Requests waiting for an answer, on the Home tab, right while another tab is open too. Every load of the
  // requests sets it, so the bar counts only when none did: while Home shows, Home counts them (on start, on
  // coming back to the app, after news); otherwise the bar counts on start, on coming back to the app (by the
  // shared rule) and after news that no screen loaded them for.
  const waiting = useWaitingCount();
  useFresh(countWaiting, { maxAge: 30, kinds: ['news'] });
  // News: when the first of a burst came, and a count once the screens have had their second to load them.
  const [news, setNews] = useState(0);
  const newsFrom = useRef<number | null>(null);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => {
      const since = newsFrom.current ?? steadyNow();
      newsFrom.current = null;
      refreshWaitingCount(since);
    }, 1500);
    return () => clearTimeout(timer);
  }, [news]);
  useChatEvents((event) => {
    if (event.type !== 'news') return;
    newsFrom.current ??= steadyNow();
    setNews((n) => n + 1);
  });
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  // On a wide window (a PC browser) the tabs move to a sidebar on the start side (the right in right to left).
  const sidebar = width >= Layout.wide;
  const icon = (name: IconName) => tabIcon(name, sidebar);
  // Labels grow up to 130 % with the phone's text size (not on iPhone), and the bar grows with them.
  const labelGrow = Platform.OS === 'ios' ? 0 : Math.ceil(15 * (Math.min(fontScale, 1.3) - 1));
  // The five tabs of the phone's bar (Reels is in the sidebar only) share the bar's width; each label keeps a little
  // room either side, and every label is drawn at the size that fits the longest translated one (design-worldwide 6.4).
  const labels = {
    home: t('coach.frame.tab.home'),
    clients: t('coach.frame.tab.clients'),
    programs: t('coach.frame.tab.programs'),
    calendar: t('coach.frame.tab.calendar'),
    chat: t('coach.frame.tab.chat'),
  };
  const labelSize = Math.min(
    ...Object.values(labels).map((label) =>
      fitFont(label, width / 5 - 10, Type.tab.fontSize ?? 11, Platform.OS === 'ios' ? 1 : fontScale),
    ),
  );
  // The web and phones without a home indicator get a little room under the labels.
  const bottom = insets.bottom > 0 ? insets.bottom : 7;
  // The sidebar's line is on its end side, against the screens: on the right in English, on the left in a
  // right-to-left language, where the sidebar sits on the right. The tab bar draws its own line on a fixed side on
  // the web (the right, for a sidebar on the start side), so that one is kept clear and this one drawn instead.
  const bar: ViewStyle = sidebar
    ? {
        width: Layout.sidebar,
        minWidth: Layout.sidebar,
        paddingTop: 96,
        backgroundColor: Colors.background,
        borderColor: 'transparent',
        borderEndWidth: StyleSheet.hairlineWidth,
        borderEndColor: Colors.border,
      }
    : {
        height: BAR_CONTENT + labelGrow + bottom,
        paddingTop: 4,
        paddingBottom: bottom,
        backgroundColor: Colors.background,
        borderTopColor: Colors.border,
        borderTopWidth: StyleSheet.hairlineWidth,
        elevation: 0,
        shadowOpacity: 0,
      };
  // The Reels tab shows full-screen video, so the bar goes dark there.
  const darkBar = {
    tabBarStyle: [bar, { backgroundColor: '#000000' }, sidebar ? null : { borderColor: 'rgba(255,255,255,0.08)' }],
    tabBarActiveTintColor: '#FFFFFF',
    tabBarInactiveTintColor: 'rgba(255,255,255,0.6)',
    tabBarActiveBackgroundColor: 'rgba(255,255,255,0.08)',
  };
  return (
    <Tabs
      screenOptions={{
        // Every tab draws its own page header.
        headerShown: false,
        sceneStyle: { backgroundColor: Colors.background },
        tabBarActiveTintColor: Colors.text,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: bar,
        tabBarLabel: tabLabel(sidebar, labelSize),
        tabBarIconStyle: { width: ICON_ROOM, marginHorizontal: -ICON_GROW },
        tabBarBadgeStyle: {
          backgroundColor: Colors.text,
          color: Colors.background,
          ...fontOf('textSemi'),
          fontSize: 11,
          ...(sidebar ? { top: -4, end: -12 + ICON_GROW } : { end: -3 + ICON_GROW }),
        },
        ...(sidebar
          ? {
              tabBarPosition: 'left',
              tabBarLabelPosition: 'beside-icon',
              tabBarBackground: () => (
                <View style={styles.sidebarBrand}>
                  <Logo style={{ width: 120 }} />
                </View>
              ),
              tabBarActiveBackgroundColor: Colors.tint,
              tabBarItemStyle: { marginVertical: 2 },
            }
          : null),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: labels.home,
          tabBarIcon: icon('home'),
          tabBarBadge: waiting ? badge(waiting) : undefined,
          tabBarAccessibilityLabel: waiting ? t('coach.frame.tab.homeWaiting', { count: waiting }) : undefined,
        }}
      />
      <Tabs.Screen name="clients" options={{ title: labels.clients, tabBarIcon: icon('people') }} />
      <Tabs.Screen name="programs" options={{ title: labels.programs, tabBarIcon: icon('barbell') }} />
      <Tabs.Screen name="calendar" options={{ title: labels.calendar, tabBarIcon: icon('calendar-clear') }} />
      <Tabs.Screen
        name="messages"
        options={{
          title: labels.chat,
          tabBarIcon: icon('chatbubbles'),
          tabBarBadge: unread ? badge(unread) : undefined,
        }}
      />
      {/* On a phone Reels opens from the Home shortcuts, so the bar keeps five tabs; the sidebar
          has room for it. */}
      <Tabs.Screen
        name="reels"
        options={{
          href: sidebar ? undefined : null,
          title: t('coach.frame.tab.reels'),
          tabBarIcon: icon('play-circle'),
          sceneStyle: { backgroundColor: '#000000' },
          ...darkBar,
        }}
      />
    </Tabs>
  );
}

const styles = themed(() => ({
  icon: {
    width: 24,
    height: 24,
  },
  // 3 under the bar's top hairline and clear of the icon; inside an LtrOnly, so the start is the left.
  indicator: {
    position: 'absolute',
    width: 16,
    height: 3,
    top: -8,
    start: 4,
    borderRadius: 1,
    // Light themes use the deeper ink, so yellow or teal still reads against white.
    backgroundColor: Colors.accentText,
    transform: [{ skewX: '-16deg' }],
  },
  labelBeside: {
    fontSize: 13,
    lineHeight: 18,
    marginStart: 8,
  },
  labelSidebar: {
    ...fontOf('textMedium'),
    fontSize: 15,
    lineHeight: 20,
    marginStart: 12,
  },
  sidebarBrand: {
    paddingTop: 32,
    paddingStart: 20,
  },
}));
