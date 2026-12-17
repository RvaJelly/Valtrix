import { plainError } from '@/lib/errors';
import { inEnglish } from '@/lib/format';
import { supabase } from '@/lib/supabase';

// The Owner centre's calls, identical in both apps. Every owner_* database function starts by checking
// that the caller is the Voltrix owner, so these only ever work for Ryan's account. Suspending, lifting,
// signing out, removing and deleting go through the owner-actions Edge Function, which also ends logins
// and removes files (things the database can't do itself).

export const NOT_READY = 'That isn’t ready yet. Try again later.';
export const OWNER_ONLY = 'Only the Voltrix owner can do that.';

// A refusal with the server's own sentence and code: '42501' (not the owner), 'mfa' (authenticator app
// first), 'P0002' (gone), a voltrix_ marker, or a database code.
export class OwnerError extends Error {
  code: string | null;
  constructor(message: string, code: string | null) {
    super(message);
    this.code = code;
  }
}

// The database's straight apostrophes as the app's own ’ (for words the owner or the database wrote).
export const curly = (text: string) => text.replace(/'/g, '’');

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    if (error.code === 'PGRST202') throw new OwnerError(NOT_READY, 'missing');
    const hint = (error as { hint?: string | null }).hint;
    throw new OwnerError(inEnglish(() => plainError(error)), hint === 'mfa' ? 'mfa' : (error.code ?? null));
  }
  return data as T;
}

// ---------- Types ----------

export type Plan = 'owner' | 'free' | 'paying' | 'trial' | 'lapsed' | 'none';

export type OwnerNumbers = {
  trainers: number;
  clients: number;
  client_records: number;
  new_7d: number;
  new_30d: number;
  trial: number;
  free: number;
  paying: number;
  lapsed: number;
  active_7d: number;
  active_30d: number;
  reels_7d: number;
  stories_live: number;
  comments_7d: number;
  open_reports: number;
  urgent_reports: number;
  suspended: number;
  blocked: number;
  announcements_live: number;
  maintenance: boolean;
  as_of: string;
};

export type PeopleFilter =
  | 'all'
  | 'trainers'
  | 'clients'
  | 'suspended'
  | 'reported'
  | 'trial'
  | 'free'
  | 'paying'
  | 'hidden'
  | 'verified'
  | 'new';

export type PersonRow = {
  id: string;
  name: string | null;
  business_name: string | null;
  email: string | null;
  role: 'trainer' | 'client';
  is_owner: boolean;
  avatar_url: string | null;
  joined_at: string;
  last_active_at: string | null;
  status: 'active' | 'suspended';
  suspended_until: string | null;
  plan: Plan | null;
  trial_ends_at: string | null;
  hidden: boolean;
  verified: boolean;
  open_reports: number;
  link_count: number;
};

export type Ban = {
  id: string;
  until: string | null;
  permanent: boolean;
  reason_code: string;
  reason: string;
  note: string | null;
  serious: boolean;
  since: string;
  auth_banned_at: string | null;
  sessions_ended_at: string | null;
  finished: boolean;
};

export type DeviceRow = {
  id: string;
  app: 'coach' | 'client';
  platform: 'android' | 'ios' | 'web';
  model: string | null;
  os_version: string | null;
  build: number | null;
  app_version: string | null;
  first_seen_at: string;
  last_seen_at: string;
  blocked: boolean;
  shared_with: number;
};

export type Person = {
  id: string;
  name: string | null;
  full_name: string | null;
  business_name: string | null;
  email: string | null;
  email_confirmed: boolean;
  role: 'trainer' | 'client';
  is_owner: boolean;
  avatar_url: string | null;
  joined_at: string;
  last_active_at: string | null;
  signed_in_sessions: number;
  status: 'active' | 'suspended';
  ban: Ban | null;
  plan: Plan | null;
  trial_ends_at: string | null;
  free_access: boolean;
  subscription_status: string | null;
  subscription_expires_at: string | null;
  trainer: {
    city: string | null;
    bio: string | null;
    specialties: string[] | null;
    years_experience: number | null;
    accepting_clients: boolean;
    clients: number;
    hidden: boolean;
    hidden_reason: string | null;
    verified: boolean;
    verified_at: string | null;
    verified_checks: string[] | null;
    verified_note: string | null;
    trial_ended_by_owner: boolean;
    free_access_ends_on: string | null;
  } | null;
  trainer_count: number;
  warning: { sent_at: string; notice_until: string | null } | null;
  devices: DeviceRow[];
  content: { reels: number; stories_live: number; comments: number };
  reports_against: {
    id: string;
    target_kind: string;
    reasons: string[];
    count: number;
    status: string;
    last_at: string;
  }[];
  reports_made: number;
  bans: {
    id: string;
    since: string;
    until: string | null;
    reason_code: string;
    reason: string;
    lifted_at: string | null;
  }[];
  blocks: {
    id: string;
    kind: 'email' | 'phone' | 'device';
    hint: string | null;
    until: string | null;
    created_at: string;
  }[];
  notices: { id: string; kind: string; title: string; created_at: string; seen_at: string | null }[];
};

export type ContentKind = 'reels' | 'stories' | 'comments';

export type ContentItem = {
  id: string;
  kind?: 'reel' | 'story';
  media_path?: string | null;
  media_type?: 'image' | 'video' | null;
  caption?: string | null;
  post_id?: string;
  body?: string;
  hidden: boolean;
  created_at: string;
  expires_at?: string | null;
};

export type ReportTarget = 'post' | 'comment' | 'person' | 'photo' | 'profile';
export type ReportStatus = 'open' | 'removed' | 'banned' | 'no_action';

export type ReportSnapshot = {
  kind?: 'reel' | 'story';
  media_type?: 'image' | 'video' | null;
  media_path?: string | null;
  caption?: string | null;
  body?: string | null;
  post_id?: string;
  author?: string | null;
  name?: string | null;
  role?: string | null;
  business_name?: string | null;
  created_at?: string;
};

export type ReportRow = {
  id: string;
  target_kind: ReportTarget;
  target_id: string;
  subject_id: string | null;
  subject_name: string | null;
  subject_status: 'gone' | 'suspended' | 'active';
  snapshot: ReportSnapshot;
  reasons: string[];
  report_count: number;
  status: ReportStatus;
  first_at: string;
  last_at: string;
  decided_at: string | null;
  decision_note: string | null;
  target_exists: boolean;
  target_hidden: boolean;
  urgent: boolean;
};

export type Report = Omit<ReportRow, 'subject_name' | 'subject_status' | 'target_exists' | 'target_hidden'> & {
  items: { reason: string; note: string | null; created_at: string; reporter_id: string | null; reporter: string }[];
  subject_label: string | null;
  // Whether what was reported is still there, and hidden (missing from a server before these came).
  target_exists?: boolean;
  target_hidden?: boolean;
};

export type BlockRow = {
  id: string;
  kind: 'email' | 'phone' | 'device';
  hint: string | null;
  reason: string | null;
  until: string | null;
  active: boolean;
  created_at: string;
  person_id: string | null;
  person_label: string | null;
  ban_id: string | null;
};

export type Audience = 'everyone' | 'coach' | 'client';

export type Announcement = {
  id: string;
  audience: Audience;
  title: string;
  body: string;
  starts_at: string;
  ends_at: string;
  stopped_at: string | null;
  created_at: string;
  state: 'live' | 'scheduled' | 'ended';
};

export type BuildKey = 'coach_android' | 'coach_ios' | 'client_android' | 'client_ios';

export type AppControls = {
  maintenance: boolean;
  maintenance_message: string | null;
  maintenance_until: string | null;
  min_coach_android: number;
  min_client_android: number;
  min_coach_ios: number;
  min_client_ios: number;
  block_unknown_builds: boolean;
  owner_requires_mfa: boolean;
  appeal_contact: string | null;
  update_url_coach: string | null;
  update_url_client: string | null;
  updated_at: string | null;
  updated_by: string | null;
  latest_builds: Partial<Record<BuildKey, number>>;
  builds_30d: Partial<Record<BuildKey, Record<string, number>>>;
  unknown_build_people_7d: number;
  aal: string;
  // Release B+1 (20261016210000_email_codes.sql); a database from before has neither.
  email_mode?: 'link' | 'both' | 'code';
  early_access?: boolean;
};

export type AuditRow = {
  id: number;
  at: string;
  actor_kind: 'owner' | 'database' | 'system' | string;
  actor_name: string;
  action: string;
  target_kind: string | null;
  target_id: string | null;
  target_label: string | null;
  reason: string | null;
  details: Record<string, unknown> | null;
};

// ---------- Reading ----------

export const ownerWhoami = () =>
  call<{ user_id: string | null; owner: boolean; mfa_required: boolean; aal: string; ok: boolean }>('owner_whoami');

export const ownerNumbers = () => call<OwnerNumbers>('owner_numbers');

export const ownerPeople = (o: {
  search?: string | null;
  filter?: PeopleFilter;
  after?: { joined_at: string; id: string } | null;
}) =>
  call<PersonRow[]>('owner_people', {
    p_search: o.search?.trim() || null,
    p_filter: o.filter ?? 'all',
    p_limit: 50,
    p_before_at: o.after?.joined_at ?? null,
    p_before_id: o.after?.id ?? null,
  });

export const ownerPerson = (id: string) => call<Person>('owner_person', { p_person: id });

export const ownerPersonContent = (id: string, kind: ContentKind, before?: string | null) =>
  call<ContentItem[]>('owner_person_content', { p_person: id, p_kind: kind, p_before: before ?? null });

// `subject`: only the reports about one person, all of them rather than those among the newest 50.
export const ownerReports = (status: 'open' | 'done', before?: string | null, subject?: string | null) =>
  call<ReportRow[]>('owner_reports', {
    p_status: status,
    p_before: before ?? null,
    p_limit: 50,
    ...(subject ? { p_subject: subject } : {}),
  });

export const ownerReport = (id: string) => call<Report>('owner_report', { p_report: id });

export const ownerBlocklist = (kind?: 'email' | 'phone' | 'device' | null, search?: string | null) =>
  call<BlockRow[]>('owner_blocklist', { p_kind: kind ?? null, p_search: search?.trim() || null });

export const ownerAnnouncements = () => call<Announcement[]>('owner_announcements');

export const ownerAppControls = () => call<AppControls>('owner_app_controls');

export const ownerAuditList = (before?: number | null, target?: string | null) =>
  call<AuditRow[]>('owner_audit_list', { p_before: before ?? null, p_limit: 50, p_target: target ?? null });

export const ownerAuditVerify = () =>
  call<{ ok: boolean; rows: number; seal?: string | null; first_bad_id: number | null }>('owner_audit_verify');

// ---------- Changing ----------

export const ownerBlock = (kind: 'email' | 'phone', value: string, reason: string | null, until: string | null) =>
  call<{ id: string; hint: string; accounts: { id: string; label: string }[] }>('owner_block', {
    p_kind: kind,
    p_value: value.trim(),
    p_reason: reason?.trim() || null,
    p_until: until,
  });

export const ownerBlockDevice = (device: string, reason: string | null, until: string | null) =>
  call<{ blocked: number; other_accounts: number }>('owner_block_device', {
    p_device: device,
    p_reason: reason?.trim() || null,
    p_until: until,
  });

export const ownerUnblock = (block: string, note?: string | null) =>
  call<{ id: string; was_blocked: boolean; rows?: number }>('owner_unblock', { p_block: block, p_note: note ?? null });

export const ownerDismissReport = (report: string, note?: string | null) =>
  call<{ id: string; status: string }>('owner_dismiss_report', { p_report: report, p_note: note?.trim() || null });

export type ProfileField = 'full_name' | 'business_name' | 'bio' | 'specialties';

export const ownerClearProfileText = (person: string, fields: ProfileField[], code: string, reason: string) =>
  call<unknown>('owner_clear_profile_text', {
    p_person: person,
    p_fields: fields,
    p_reason_code: code,
    p_reason: reason.trim(),
  });

export const ownerSendNotice = (person: string, title: string, body: string) =>
  call<{ notice_id: string }>('owner_send_notice', { p_person: person, p_title: title.trim(), p_body: body.trim() });

export const ownerWarn = (person: string, message: string, noticeUntil: string | null) =>
  call<{ notice_id: string; notice_until: string | null }>('owner_warn', {
    p_person: person,
    p_message: message.trim(),
    p_notice_until: noticeUntil,
  });

export const ownerSetHidden = (trainer: string, hidden: boolean, reason?: string | null) =>
  call<unknown>('owner_set_hidden', { p_trainer: trainer, p_hidden: hidden, p_reason: reason?.trim() || null });

export type Check = 'id' | 'qualification' | 'registration' | 'insurance' | 'first_aid';

export const ownerSetVerified = (trainer: string, verified: boolean, checks: Check[] | null, note?: string | null) =>
  call<unknown>('owner_set_verified', {
    p_trainer: trainer,
    p_verified: verified,
    p_checks: checks,
    p_note: note?.trim() || null,
  });

export const ownerEndTrial = (trainer: string, reason: string) =>
  call<unknown>('owner_end_trial', { p_trainer: trainer, p_reason: reason.trim() });

export const ownerSetFreeAccess = (trainer: string, on: boolean, reason?: string | null) =>
  call<unknown>('owner_set_free_access', { p_trainer: trainer, p_on: on, p_reason: reason?.trim() || null });

// `on` is the day free access ends ('YYYY-MM-DD'); null cancels a planned end.
export const ownerEndFreeAccess = (trainer: string, on: string | null, reason?: string | null) =>
  call<unknown>('owner_end_free_access', { p_trainer: trainer, p_on: on, p_reason: reason?.trim() || null });

export const ownerSaveAnnouncement = (a: {
  id?: string | null;
  audience: Audience;
  title: string;
  body: string;
  starts_at: string;
  ends_at: string;
}) =>
  call<{ id: string }>('owner_save_announcement', {
    p_id: a.id ?? null,
    p_audience: a.audience,
    p_title: a.title.trim(),
    p_body: a.body.trim(),
    p_starts_at: a.starts_at,
    p_ends_at: a.ends_at,
  });

export const ownerStopAnnouncement = (id: string) =>
  call<{ id: string; stopped: boolean }>('owner_stop_announcement', { p_id: id });

// A message's translations (design-worldwide 7.6, decision 20): { '<language>': { title, body } }, which the people
// whose account is in that language see instead of the English. An object replaces them all (a language left out is
// removed, {} removes every one); null changes nothing and only reads them. Answers what is stored.
export const ownerSaveAnnouncementTranslations = (
  id: string,
  translations: Record<string, { title: string; body: string }> | null,
) =>
  call<{ id: string; translations: Record<string, { title: string; body: string }> }>(
    'owner_save_announcement_translations',
    { p_id: id, p_translations: translations },
  );

export const ownerSetAppControls = (changes: Partial<AppControls>) =>
  call<AppControls>('owner_set_app_controls', { p_changes: changes });

// The two switches of release B+1 have their own functions (owner_set_app_controls refuses keys it doesn't know).
export const ownerSetEmailMode = (mode: 'link' | 'both' | 'code') =>
  call<AppControls>('owner_set_email_mode', { p_mode: mode });

export const ownerSetEarlyAccess = (on: boolean) => call<AppControls>('owner_set_early_access', { p_on: on });

// ---------- The Edge Function ----------

export type OwnerActionName =
  | 'ban'
  | 'unban'
  | 'resync'
  | 'end_sessions'
  | 'remove_post'
  | 'remove_comment'
  | 'remove_photo'
  | 'delete_account';

export type OwnerReply<T> = {
  ok: true;
  action: string;
  result?: T;
  pending: string[];
  sessions_ended?: number;
  files?: number;
  deleted?: boolean;
};

export async function ownerAction<T = unknown>(
  action: OwnerActionName,
  body: Record<string, unknown>,
): Promise<OwnerReply<T>> {
  const { data, error } = await supabase.functions.invoke('owner-actions', { body: { action, ...body } });
  if (error) {
    // A refusal carries the server's own sentence and code ('mfa', '42501', a voltrix_ marker).
    // Anything else is the library's own English ("Edge Function returned a non-2xx status code"), never shown:
    // a function that isn't there yet (404) isn't ready, and the rest is the connection or a passing fault.
    const context = (error as { context?: { status?: number; json?: () => Promise<unknown> } }).context;
    const reply = (await context?.json?.().catch(() => null)) as { error?: string; code?: string } | null;
    const words = reply?.error ? curly(reply.error) : context?.status === 404 ? NOT_READY : inEnglish(() => plainError(null));
    throw new OwnerError(words, reply?.code ?? null);
  }
  const answer = data as OwnerReply<T> | null;
  if (!answer || answer.ok !== true) throw new OwnerError(inEnglish(() => plainError(null)), null);
  return { ...answer, pending: answer.pending ?? [] };
}

// ---------- Small shared words ----------

// "te•••@gmail.com", as the database shows a blocked address.
export function maskEmail(email: string | null | undefined): string | null {
  if (!email || !email.includes('@')) return null;
  const [name, domain] = email.trim().toLowerCase().split('@');
  return `${name.slice(0, 2)}•••@${domain}`;
}

// The first name, for sentences like "Tess gets 10 business days".
export function firstName(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first || 'They';
}
