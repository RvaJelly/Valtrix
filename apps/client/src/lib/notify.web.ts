import { router } from 'expo-router';

import { onLanguageChange } from '@/i18n';
import { refreshReminders, type Reminder } from '@/lib/reminders';

// Browsers can only show reminders while the app is open in a tab.
let timers: ReturnType<typeof setTimeout>[] = [];

// After a change of language the reminders already set are set again, so each shows in the new language (as
// lib/notify.ts does on phones). With none set (signed out, or the browser not allowed to show them) there is
// nothing to set again, and nothing is asked of the server.
onLanguageChange(() => {
  if (timers.length > 0) refreshReminders().catch(() => {});
});
// Browsers cap timers at about 24.8 days.
const MAX_DELAY = 2 ** 31 - 1;

function supported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

// Whether reminders can show in this browser: 'granted'; 'ask' when it can still ask; 'blocked' otherwise.
export async function permissionState(): Promise<'granted' | 'ask' | 'blocked'> {
  if (!supported()) return 'blocked';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.permission === 'denied' ? 'blocked' : 'ask';
}

// Only from a button the person pressed: browsers quietly hide a question nobody asked for.
export async function askPermission() {
  if (!supported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

export async function replaceReminders(reminders: Reminder[]) {
  timers.forEach(clearTimeout);
  timers = [];
  if (!supported() || Notification.permission !== 'granted') return;
  for (const r of reminders) {
    const delay = r.at.getTime() - Date.now();
    if (delay <= 0 || delay > MAX_DELAY) continue;
    timers.push(
      setTimeout(() => {
        const note = new Notification(r.title, {
          body: r.body,
          tag: r.sessionId,
        });
        note.onclick = () => {
          window.focus();
          router.navigate({ pathname: '/plan', params: { view: 'sessions' } });
        };
      }, delay),
    );
  }
}

// A browser can't alert from a locked phone, and the tab shows "Rest over" itself.
export async function scheduleRestAlert(_at: Date): Promise<string | null> {
  return null;
}

export async function cancelRestAlert(_id: string | null): Promise<void> {}

export function useOpenFromReminder() {}
