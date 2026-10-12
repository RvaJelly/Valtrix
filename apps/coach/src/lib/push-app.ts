// Phone notifications: what differs in Voltrix Coach (lib/push.ts and the settings page are shared).
import type { IconName } from '@/components/ui';
import type { Choices, PushData } from '@/lib/push-rules';

export const APP: PushData['app'] = 'coach';
export const APP_NAME = 'Voltrix Coach';

// The names people see in the phone's own settings for this app.
export const CHANNEL_NAMES = {
  messages: 'Messages',
  calls: 'Calls',
  missed: 'Missed calls',
  bookings: 'Bookings',
  updates: 'Updates',
  quiet: 'Quiet hours',
} as const;

export const SWITCHES: {
  key: keyof Pick<Choices, 'messages' | 'calls' | 'bookings' | 'updates'>;
  title: string;
  subtitle: string;
}[] = [
  { key: 'messages', title: 'Messages', subtitle: 'When a client writes to you' },
  { key: 'calls', title: 'Calls', subtitle: 'Rings when a client calls, and tells you about missed calls' },
  { key: 'bookings', title: 'Bookings', subtitle: 'Bookings, requests and cancellations' },
  { key: 'updates', title: 'Updates', subtitle: 'Check-ins, health forms, and clients joining or leaving' },
];

// The moments Voltrix Coach may ask (see mayAsk in push-rules.ts), each with its own title.
export type AskMoment = 'message' | 'invite' | 'booking' | 'answered';
export const ASK_TITLES: Record<AskMoment, string> = {
  message: 'Get replies straight away',
  invite: 'Know when they join',
  booking: 'Know when clients book',
  answered: 'Know when clients need you',
};
// The sheet under the title: what comes through, in three rows.
export const ASK_SHEET: { intro: string; rows: { icon: IconName; title: string; subtitle: string }[] } = {
  intro: 'Voltrix Coach can tell you, even when the app is closed.',
  rows: [
    { icon: 'chatbubble-outline', title: 'Messages and calls', subtitle: 'The moment a client writes or calls' },
    {
      icon: 'calendar-outline',
      title: 'Bookings and requests',
      subtitle: 'New bookings, cancellations, requests to train',
    },
    { icon: 'notifications-outline', title: 'Updates', subtitle: 'Health forms, check-ins, clients joining' },
  ],
};
