import { router } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useToast } from '@/components/toast';
import { useAccountStatus } from '@/lib/account-status';
import { useChatEvents } from '@/lib/chat-live';
import { haptic } from '@/lib/haptics';
import { ownerNumbers, ownerReport } from '@/lib/owner';
import { reportLabel } from '@/lib/owner-rules';
import { supabase } from '@/lib/supabase';

// The owner's badge (open and urgent reports) for the Settings and Home rows, kept fresh while the app is
// open: a new report arrives on the owner's inbox channel ('owner'), and an urgent one also shows a toast
// with Open. On a phone that's closed the alert comes later, as a notification, from a small migration on top
// of round 4 (owner design 12.3); until then it reaches the owner only while an app is open. Identical in
// both apps.

type OwnerAlerts = {
  open: number;
  urgent: number;
  refresh: () => Promise<void>;
};

const OwnerAlertsContext = createContext<OwnerAlerts>({
  open: 0,
  urgent: 0,
  refresh: async () => {},
});

type Badge = { open: number; urgent: number };
type BadgeAnswer = { open_reports?: number | string | null; urgent_reports?: number | string | null } | null;

// A database without owner_badge() yet (no such function) gives the two numbers from the whole Numbers report,
// as before, for as long as the app stays open.
let badgeOnly = true;

async function loadBadge(): Promise<Badge> {
  if (badgeOnly) {
    // Only the two numbers the badge shows, counted for the owner alone.
    const { data, error } = await supabase.rpc('owner_badge');
    if (!error && (data as BadgeAnswer)?.open_reports != null) return toBadge(data as BadgeAnswer);
    if (error && error.code !== 'PGRST202') throw error;
    if (error) badgeOnly = false;
  }
  return toBadge(await ownerNumbers());
}

const toBadge = (n: BadgeAnswer): Badge => ({
  open: Number(n?.open_reports ?? 0),
  urgent: Number(n?.urgent_reports ?? 0),
});

export function OwnerAlertsProvider({ children }: PropsWithChildren) {
  const { owner } = useAccountStatus();
  const toast = useToast();
  const [badge, setBadge] = useState<Badge | null>(null);
  // One request at a time, answered in order. While the first count is on its way, in the second after it went
  // out, an ask shares it: that's Settings or Home's row appearing as the app starts, and nothing can have been
  // handled yet. Any other ask while a request is on its way (back from the Owner centre, or a new report) gets
  // one more request after it, so what changed always shows.
  const busy = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const sentBefore = useRef(false);
  const firstSentAt = useRef<number | null>(null);

  const ask = useCallback(
    (newReport: boolean) => {
      if (!owner) return Promise.resolve();
      if (busy.current) {
        const starting = firstSentAt.current !== null && Date.now() - firstSentAt.current < 1000;
        if (newReport || !starting) again.current = true;
        return busy.current;
      }
      if (!sentBefore.current) firstSentAt.current = Date.now();
      sentBefore.current = true;
      const run = async () => {
        do {
          again.current = false;
          await loadBadge().then(setBadge, () => {});
        } while (again.current);
      };
      busy.current = run().finally(() => {
        busy.current = null;
        firstSentAt.current = null;
      });
      return busy.current;
    },
    [owner],
  );
  const refresh = useCallback(() => ask(false), [ask]);

  useEffect(() => {
    if (!owner) return;
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      sub.remove();
      // Someone signing in as the owner after this starts afresh.
      sentBefore.current = false;
    };
  }, [owner, refresh]);

  useChatEvents((event) => {
    if (!owner || event.type !== 'owner') return;
    ask(true);
    if (!event.urgent || !event.report_id) return;
    const id = event.report_id;
    haptic.warning();
    ownerReport(id)
      .then(
        (report) => {
          const urgentReason = report.reasons.find((r) =>
            ['child_safety', 'intimate_image', 'threat', 'self_harm'].includes(r),
          );
          return urgentReason ? `Urgent report: ${lowerFirst(reportLabel(urgentReason))}` : 'Urgent report';
        },
        () => 'Urgent report',
      )
      .then((words) =>
        toast(words, { ltr: true, action: { label: 'Open', onPress: () => router.push(`/owner/report/${id}`) } }),
      );
  });

  // Someone who stops being the owner (or signs out) keeps no counts.
  const shown = owner ? badge : null;
  const value = useMemo(() => ({ open: shown?.open ?? 0, urgent: shown?.urgent ?? 0, refresh }), [shown, refresh]);
  return <OwnerAlertsContext value={value}>{children}</OwnerAlertsContext>;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function useOwnerAlerts() {
  return use(OwnerAlertsContext);
}
