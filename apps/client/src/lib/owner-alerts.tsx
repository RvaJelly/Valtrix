import { router } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useToast } from '@/components/toast';
import { useAccountStatus } from '@/lib/account-status';
import { useChatEvents } from '@/lib/chat-live';
import { haptic } from '@/lib/haptics';
import { ownerNumbers, ownerReport, type OwnerNumbers } from '@/lib/owner';
import { reportLabel } from '@/lib/owner-rules';

// The owner's badge (open and urgent reports) for the Settings and Home rows, kept fresh while the app is
// open: a new report arrives on the owner's inbox channel ('owner'), and an urgent one also shows a toast
// with Open. On a phone that's closed the alert comes later, as a notification, from a small migration on top
// of round 4 (owner design 12.3); until then it reaches the owner only while an app is open. Identical in
// both apps.

type OwnerAlerts = {
  open: number;
  urgent: number;
  numbers: OwnerNumbers | null;
  refresh: () => Promise<void>;
};

const OwnerAlertsContext = createContext<OwnerAlerts>({
  open: 0,
  urgent: 0,
  numbers: null,
  refresh: async () => {},
});

export function OwnerAlertsProvider({ children }: PropsWithChildren) {
  const { owner } = useAccountStatus();
  const toast = useToast();
  const [numbers, setNumbers] = useState<OwnerNumbers | null>(null);

  const refresh = useCallback(async () => {
    if (!owner) return;
    await ownerNumbers().then(
      (latest) => setNumbers(latest),
      () => {},
    );
  }, [owner]);

  useEffect(() => {
    if (!owner) return;
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [owner, refresh]);

  useChatEvents((event) => {
    if (!owner || event.type !== 'owner') return;
    refresh();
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
      .then((words) => toast(words, { action: { label: 'Open', onPress: () => router.push(`/owner/report/${id}`) } }));
  });

  // Someone who stops being the owner (or signs out) keeps no counts.
  const shown = owner ? numbers : null;
  const value = useMemo(
    () => ({ open: shown?.open_reports ?? 0, urgent: shown?.urgent_reports ?? 0, numbers: shown, refresh }),
    [shown, refresh],
  );
  return <OwnerAlertsContext value={value}>{children}</OwnerAlertsContext>;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function useOwnerAlerts() {
  return use(OwnerAlertsContext);
}
