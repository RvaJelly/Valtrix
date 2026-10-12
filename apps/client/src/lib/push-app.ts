// Phone notifications: what differs in Voltrix (lib/push.ts and the settings page are shared).
import type { IconName } from '@/components/ui';
import type { Choices, PushData } from '@/lib/push-rules';

export const APP: PushData['app'] = 'client';
export const APP_NAME = 'Voltrix';

// The names people see in the phone's own settings for this app.
export const CHANNEL_NAMES = {
  messages: 'Messages',
  calls: 'Calls',
  missed: 'Missed calls',
  bookings: 'Sessions',
  updates: 'Updates',
  quiet: 'Quiet hours',
} as const;

export const SWITCHES: {
  key: keyof Pick<Choices, 'messages' | 'calls' | 'bookings' | 'updates'>;
  title: string;
  subtitle: string;
}[] = [
  { key: 'messages', title: 'Messages', subtitle: 'When your trainer writes to you' },
  { key: 'calls', title: 'Calls', subtitle: 'Rings when your trainer calls, and tells you about missed calls' },
  {
    key: 'bookings',
    title: 'Sessions',
    subtitle: 'Sessions booked, moved or cancelled, answers to your bookings, and new packs',
  },
  {
    key: 'updates',
    title: 'Updates',
    subtitle: 'Plan changes, check-in replies, invites and answers to requests to train',
  },
];

// The moments Voltrix may ask (see mayAsk in push-rules.ts), each with its own title.
export type AskMoment = 'message' | 'joined' | 'requested' | 'booked' | 'asked';
export const ASK_TITLES: Record<AskMoment, string> = {
  message: 'Get your trainer’s replies',
  joined: 'Hear from your trainer',
  requested: 'Know when your trainer answers',
  booked: 'Know if your session changes',
  asked: 'Know when they answer',
};
// The sheet under the title: what comes through, in three rows.
export const ASK_SHEET: { intro: string; rows: { icon: IconName; title: string; subtitle: string }[] } = {
  intro: 'Voltrix can tell you, even when the app is closed.',
  rows: [
    { icon: 'chatbubble-outline', title: 'Messages and calls', subtitle: 'When your trainer writes or calls' },
    { icon: 'calendar-outline', title: 'Sessions', subtitle: 'Booked, moved, answered or cancelled' },
    { icon: 'notifications-outline', title: 'Updates', subtitle: 'Plan changes, check-in replies, invites' },
  ],
};
