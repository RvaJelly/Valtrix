// Voltrix's Settings page (app/(app)/settings/index.tsx), top to bottom: one line per row or part. The page draws
// this list; a feature adds or changes its own line here, never the page. Rows next to each other with the same
// section share one rounded group. A line kept for a planned feature (`planned`) shows nothing until that feature
// replaces it. Keep a blank line between lines, so two features never change neighbouring lines.
//
// Three kinds of line:
//   * a row: an icon, a title and a subtitle, opening a page (`href`) or doing something (`action`);
//   * a part (`part`): a component that draws itself, in its own group;
//   * a block (`block`): drawn by the Settings page itself, because it needs the page's own state.
// `show` hides a line when it answers false. A row's subtitle is words, or worked out from the context. Titles and
// subtitles are read when the page draws (getters), so they are in the language on screen.
//
// Lines that change later, each by its own package: R7 turns Notifications into Reminders and may add WhatsApp (its
// placeholder). R4's email change lives on the Account and password page, and D1's health data under Privacy, not
// here.
import type { ComponentType } from 'react';
import type { Href } from 'expo-router';

import { OwnerCentreRow } from '@/components/owner-entry';
import type { IconName } from '@/components/ui';
import { t, useI18n } from '@/i18n';
import { useAuth, type Profile } from '@/lib/auth';
import type { HealthForm } from '@/lib/health';
import { useHealthPrefs } from '@/lib/health/prefs';
import { settingsLine, type PushStatus } from '@/lib/push-rules';
import { leadLabel } from '@/lib/reminders';
import type { Settings } from '@/lib/settings';

// What the rows read: what the Settings page gathers each time it draws, and the rows' own state (useRowState below).
export type SettingsContext = PageState & RowState;

// Gathered by the Settings page.
type PageState = {
  settings: Settings;
  profile: Profile | null;
  email: string;
  // The Voltrix owner's account.
  owner: boolean;
  // Messages from Voltrix not seen yet.
  unseen: number;
  push: PushStatus | null;
  // The health form and whether the calendar link is on: undefined until known, and left undefined on an older
  // database or when they can't be loaded.
  health: HealthForm | null | undefined;
  calendarOn: boolean | undefined;
  signOut: () => void;
};

// State a row needs that the page doesn't gather, each read from its own hook: a package adds one line here, such as
// WP0b's current language for its Language row, and its row reads it from the context, so the Settings page never
// changes. The page calls this once each time it draws, so every hook here runs each time, in the same order.
export function useRowState() {
  return {
    // Whether the account details are still on their first load (a slow start with no copy on the phone).
    profileStatus: useAuth().profileStatus,
    // The app language's own name, for the Language row (design-worldwide §2.3).
    language: useI18n().language.own,
    // Whether this phone counts steps from Health Connect, for the Health row (lib/health/settings-row.ts, PLAN H1).
    healthPrefs: useHealthPrefs(),
  };
}
type RowState = ReturnType<typeof useRowState>;

type Base = { id: string; section: string; show?: (c: SettingsContext) => boolean };
export type SettingsRow = Base & {
  icon: IconName;
  title: string;
  subtitle?: string | ((c: SettingsContext) => string | undefined);
  href?: Href;
  action?: (c: SettingsContext) => void;
  testID?: string;
  badge?: (c: SettingsContext) => number;
  chevron?: boolean;
};
type SettingsPart = Base & { part: ComponentType };
export type SettingsBlockId = 'profile-retry' | 'profile' | 'trainers' | 'code-sheet' | 'footer';
type SettingsBlock = Base & { id: SettingsBlockId; block: true };
type Planned = { id: string; planned: string };
export type SettingsEntry = SettingsRow | SettingsPart | SettingsBlock | Planned;

export const SETTINGS_ROWS: readonly SettingsEntry[] = [
  // The account details didn't load: Try again. Not while they are still loading.
  { id: 'profile-retry', section: 'profile', block: true, show: (c) => !c.profile && c.profileStatus !== 'loading' },

  { id: 'profile', section: 'profile', block: true },

  // My trainers, with Join a trainer with a code.
  { id: 'trainers', section: 'trainers', block: true },

  {
    id: 'health',
    section: 'general',
    icon: 'medkit-outline',
    get title() {
      return t('client.settings.rows.health.title');
    },
    subtitle: (c) =>
      c.health
        ? t('client.settings.rows.health.signed', { date: new Date(c.health.signed_at) })
        : t('client.settings.rows.health.notFilled'),
    href: '/health',
    testID: 'settings-health',
    show: (c) => c.health !== undefined,
  },

  {
    id: 'calendar',
    section: 'general',
    icon: 'link-outline',
    get title() {
      return t('client.settings.rows.calendar.title');
    },
    // A trainer's link is the one in Voltrix Coach. Nothing until the profile says which.
    subtitle: (c) =>
      !c.profile
        ? undefined
        : c.profile.role === 'trainer'
          ? t('client.settings.rows.calendar.inCoach')
          : c.calendarOn
            ? t('client.settings.rows.calendar.on')
            : t('client.settings.rows.calendar.off'),
    href: '/settings/calendar',
    testID: 'settings-calendar',
    show: (c) => c.calendarOn !== undefined,
  },

  {
    id: 'notifications',
    section: 'general',
    icon: 'notifications-outline',
    get title() {
      return t('client.settings.rows.notifications');
    },
    subtitle: (c) => settingsLine(c.push, c.settings.reminder ? leadLabel(c.settings.reminder) : null),
    href: '/settings/notifications',
  },

  // i18n-ignore: a note for developers, never shown
  { id: 'whatsapp', planned: 'R7: WhatsApp, if it gets a row here; design-reach §1.9 reaches it from Reminders' },

  {
    id: 'messages',
    section: 'general',
    icon: 'mail-outline',
    get title() {
      return t('client.settings.rows.messages.title');
    },
    subtitle: (c) =>
      c.unseen
        ? t('client.settings.rows.messages.unseen', { count: c.unseen })
        : t('client.settings.rows.messages.subtitle'),
    href: '/settings/messages',
    testID: 'settings-messages',
    badge: (c) => c.unseen,
  },

  {
    id: 'units',
    section: 'general',
    icon: 'barbell-outline',
    get title() {
      return t('client.settings.rows.units.title');
    },
    subtitle: (c) =>
      t('client.settings.rows.units.subtitle', { weights: c.settings.units, lengths: c.settings.lengths }),
    href: '/settings/units',
  },

  {
    id: 'language',
    section: 'general',
    icon: 'language-outline',
    // Read when the page draws, in the language on screen (design-worldwide §2.3).
    get title() {
      return t('language.settings.row');
    },
    // The language on screen, by its own name.
    subtitle: (c) => c.language,
    href: '/settings/language',
    testID: 'settings-language',
  },

  {
    id: 'appearance',
    section: 'general',
    icon: 'contrast-outline',
    get title() {
      return t('client.settings.rows.appearance.title');
    },
    subtitle: (c) =>
      t('client.settings.rows.appearance.subtitle', { theme: c.settings.appearance, accent: c.settings.accent }),
    href: '/settings/appearance',
  },

  {
    id: 'privacy',
    section: 'general',
    icon: 'hand-left-outline',
    get title() {
      return t('client.settings.rows.privacy.title');
    },
    get subtitle() {
      return t('client.settings.rows.privacy.subtitle');
    },
    href: '/settings/privacy',
  },

  {
    id: 'account',
    section: 'general',
    icon: 'key-outline',
    get title() {
      return t('client.settings.rows.account.title');
    },
    subtitle: (c) => c.email || t('client.settings.rows.account.subtitle'),
    href: '/settings/account',
  },

  {
    id: 'help',
    section: 'general',
    icon: 'help-circle-outline',
    get title() {
      return t('client.settings.rows.help.title');
    },
    get subtitle() {
      return t('client.settings.rows.help.subtitle');
    },
    href: '/settings/help',
  },

  { id: 'owner', section: 'owner', part: OwnerCentreRow, show: (c) => c.owner },

  {
    id: 'sign-out',
    section: 'sign-out',
    icon: 'log-out-outline',
    get title() {
      return t('client.settings.rows.signOut');
    },
    action: (c) => c.signOut(),
    chevron: false,
  },

  // The sheet Join a trainer with a code opens: not a row, it shows nothing until opened.
  { id: 'code-sheet', section: 'footer', block: true },

  // Delete account (a client's own account, or the owner's), or for a trainer where to delete theirs.
  { id: 'footer', section: 'footer', block: true },
];

// A row's subtitle for this context.
export const subtitleOf = (row: SettingsRow, c: SettingsContext) =>
  typeof row.subtitle === 'function' ? row.subtitle(c) : row.subtitle;

export type SettingsItem =
  | { kind: 'group'; section: string; rows: SettingsRow[] }
  | { kind: 'part'; id: string; part: ComponentType }
  | { kind: 'block'; id: SettingsBlockId };

// The page, top to bottom: the lines shown for this context, rows next to each other in the same section put
// together in one group; planned lines are left out.
export function settingsLayout(c: SettingsContext, entries: readonly SettingsEntry[] = SETTINGS_ROWS): SettingsItem[] {
  const items: SettingsItem[] = [];
  for (const entry of entries) {
    if ('planned' in entry || (entry.show && !entry.show(c))) continue;
    if ('part' in entry) items.push({ kind: 'part', id: entry.id, part: entry.part });
    else if ('block' in entry) items.push({ kind: 'block', id: entry.id });
    else {
      const last = items.at(-1);
      if (last?.kind === 'group' && last.section === entry.section) last.rows.push(entry);
      else items.push({ kind: 'group', section: entry.section, rows: [entry] });
    }
  }
  return items;
}
