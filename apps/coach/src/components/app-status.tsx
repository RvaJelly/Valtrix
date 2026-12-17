import { StatusDot, StatusPill, type StatusTone } from '@/components/ui';
import { t, type Key } from '@/i18n';
import { APP_STATUS_LABELS, type AppStatus } from '@/lib/clients';

const TONES: Record<AppStatus, StatusTone> = {
  joined: 'success',
  invited: 'neutral',
  not_on_app: 'muted',
  declined: 'danger',
  left: 'danger',
  gone: 'danger',
};

// The short words for lists, where the client page's longer ones don't fit.
const SHORT: Record<AppStatus, Key> = {
  joined: 'coach.clients.appStatus.joined',
  invited: 'coach.clients.appStatus.short.invited',
  not_on_app: 'coach.clients.appStatus.short.notOnApp',
  declined: 'coach.clients.appStatus.declined',
  left: 'coach.clients.appStatus.left',
  gone: 'coach.clients.appStatus.left',
};

// Where a client is with the Voltrix app, in plain words: "Invite waiting", "Joined"... as a dot and
// a word. `short` is for list rows. `size` is kept for older callers; the look is the same.
export function AppStatusLabel({ status, short }: { status: AppStatus; short?: boolean; size?: number }) {
  return <StatusDot tone={TONES[status]} label={short ? t(SHORT[status]) : APP_STATUS_LABELS[status]} />;
}

// The same status as a pill, for the client page's header.
export function AppStatusPill({ status }: { status: AppStatus }) {
  return <StatusPill tone={TONES[status]} label={APP_STATUS_LABELS[status]} />;
}
