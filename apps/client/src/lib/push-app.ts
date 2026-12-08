// Phone notifications: what differs in Voltrix (lib/push.ts and the settings page are shared). The constants hold
// catalogue keys (shared/notify.json), never words: whoever shows one looks it up in the language on screen
// (design-worldwide 1.6), and the app's name comes from APP through the messages' {app, select}.
import type { IconName } from '@/components/ui';
import type { Key } from '@/i18n';
import type { Choices, PushData } from '@/lib/push-rules';

export const APP: PushData['app'] = 'client';

// The names people see in the phone's own settings for this app.
export const CHANNEL_NAMES = {
  messages: 'shared.notify.channel.messages',
  calls: 'shared.notify.channel.calls',
  missed: 'shared.notify.channel.missed',
  bookings: 'shared.notify.channel.sessions',
  updates: 'shared.notify.channel.updates',
  quiet: 'shared.notify.channel.quiet',
} as const satisfies Record<string, Key>;

export const SWITCHES: {
  key: keyof Pick<Choices, 'messages' | 'calls' | 'bookings' | 'updates'>;
  title: Key;
  subtitle: Key;
}[] = [
  { key: 'messages', title: 'shared.notify.choice.messages.title', subtitle: 'shared.notify.choice.messages.client' },
  { key: 'calls', title: 'shared.notify.choice.calls.title', subtitle: 'shared.notify.choice.calls.client' },
  { key: 'bookings', title: 'shared.notify.choice.sessions.title', subtitle: 'shared.notify.choice.sessions.client' },
  { key: 'updates', title: 'shared.notify.choice.updates.title', subtitle: 'shared.notify.choice.updates.client' },
];

// The moments Voltrix may ask (see mayAsk in push-rules.ts), each with its own title.
export type AskMoment = 'message' | 'joined' | 'requested' | 'booked' | 'asked';
export const ASK_TITLES: Record<AskMoment, Key> = {
  message: 'shared.notify.ask.client.message',
  joined: 'shared.notify.ask.client.joined',
  requested: 'shared.notify.ask.client.requested',
  booked: 'shared.notify.ask.client.booked',
  asked: 'shared.notify.ask.client.asked',
};
// The sheet under the title: what comes through, in three rows (its intro names the app from APP).
export const ASK_SHEET: { rows: { icon: IconName; title: Key; subtitle: Key }[] } = {
  rows: [
    {
      icon: 'chatbubble-outline',
      title: 'shared.notify.ask.messages.title',
      subtitle: 'shared.notify.ask.messages.client',
    },
    {
      icon: 'calendar-outline',
      title: 'shared.notify.ask.sessions.title',
      subtitle: 'shared.notify.ask.sessions.client',
    },
    {
      icon: 'notifications-outline',
      title: 'shared.notify.ask.updates.title',
      subtitle: 'shared.notify.ask.updates.client',
    },
  ],
};
