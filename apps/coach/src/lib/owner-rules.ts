// The Owner centre's rules, identical in both apps (src/lib/owner-rules.ts). Pure: no React, no Supabase,
// no clock of its own (every function is given "today"), so final/test/owner-rules.test.ts checks it under
// Node. The screens read their reasons, labels, suggested sentences, notice dates and lengths from here.

export type ReasonCode =
  | 'spam'
  | 'nudity'
  | 'sexual'
  | 'violence'
  | 'hate'
  | 'bullying'
  | 'harassment'
  | 'scam'
  | 'impersonation'
  | 'underage'
  | 'child_safety'
  | 'privacy'
  | 'copyright'
  | 'safety'
  | 'terms'
  | 'legal'
  | 'other';

export type Reason = {
  code: ReasonCode;
  // The chip in the Suspend, Warn and Remove sheets.
  label: string;
  // The Terms (section "Closing or suspending an account") allow suspending at once, without a warning first.
  immediate: boolean;
  // Offered in the Remove sheet too.
  content: boolean;
  // Suggested words the person reads on the suspended screen (the owner can change them). Empty: the owner writes.
  suspended: string;
  // Suggested words for a warning (10 to 600 characters in the database). Empty: the owner writes.
  warning: string;
  // Suggested words for a removal ("Why: ..."). Empty: the owner writes.
  removed: string;
};

// In the order the chips show: the ones the Terms let Voltrix act on at once first.
export const REASONS: readonly Reason[] = [
  {
    code: 'child_safety',
    label: 'Child safety',
    immediate: true,
    content: true,
    suspended: 'Your account was used for content that puts children at risk.',
    warning: '',
    removed: 'It put children at risk.',
  },
  {
    code: 'sexual',
    label: 'Intimate images without consent',
    immediate: true,
    content: true,
    suspended: "Your account shared intimate images without the person's consent.",
    warning: '',
    removed: "It shared an intimate image without the person's consent.",
  },
  {
    code: 'violence',
    label: 'Violence or threats',
    immediate: true,
    content: true,
    suspended: 'Your account was used to threaten or encourage violence.',
    warning: '',
    removed: 'It threatened or encouraged violence.',
  },
  {
    code: 'hate',
    label: 'Hate',
    immediate: true,
    content: true,
    suspended: 'Your account was used to attack people for who they are.',
    warning: '',
    removed: 'It attacked people for who they are.',
  },
  {
    code: 'harassment',
    label: 'Harassment or stalking',
    immediate: true,
    content: true,
    suspended: 'Your account was used to harass someone.',
    warning: '',
    removed: 'It harassed someone.',
  },
  {
    code: 'scam',
    label: 'Scam or fraud',
    immediate: true,
    content: true,
    suspended: 'Your account was used to try to take money or details from people.',
    warning: '',
    removed: 'It tried to take money or details from people.',
  },
  {
    code: 'privacy',
    label: 'Misusing personal information',
    immediate: true,
    content: true,
    suspended: "Your account misused someone's personal or health information.",
    warning: '',
    removed: "It shared someone's personal information without their permission.",
  },
  {
    code: 'impersonation',
    label: 'Pretending to be someone',
    immediate: true,
    content: true,
    suspended: 'Your account pretended to be someone else.',
    warning: '',
    removed: 'It pretended to be someone else.',
  },
  {
    code: 'underage',
    label: 'Under 18',
    immediate: true,
    content: false,
    suspended: 'Voltrix accounts are for people 18 and older.',
    warning: '',
    removed: '',
  },
  {
    code: 'safety',
    label: 'Keeping people safe',
    immediate: true,
    content: true,
    suspended: 'We paused your account to keep people safe while we look into a report.',
    warning: '',
    removed: 'It put people at risk.',
  },
  {
    code: 'legal',
    label: 'The law requires it',
    immediate: true,
    content: true,
    suspended: 'We suspended your account because the law requires it.',
    warning: '',
    removed: 'The law requires us to remove it.',
  },
  {
    code: 'spam',
    label: 'Spam',
    immediate: false,
    content: true,
    suspended: 'Your account was used to send spam.',
    warning: 'Please stop posting adverts and the same message over and over.',
    removed: 'It was spam.',
  },
  {
    code: 'nudity',
    label: 'Nudity or sexual content',
    immediate: false,
    content: true,
    suspended: 'Your posts broke the Community Rules on nudity and sexual content.',
    warning: "Please don't post nudity or sexual content. It isn't allowed on Voltrix.",
    removed: "Nudity and sexual content aren't allowed on Voltrix.",
  },
  {
    code: 'bullying',
    label: 'Bullying',
    immediate: false,
    content: true,
    suspended: 'Your account was used to bully people.',
    warning: 'Please stop the comments and messages that put people down.',
    removed: 'It put someone down.',
  },
  {
    code: 'copyright',
    label: 'Copyright',
    immediate: false,
    content: true,
    suspended: 'Your account posted work that belongs to someone else.',
    warning: 'Please only post photos, videos and music you own or may use.',
    removed: 'It used work that belongs to someone else.',
  },
  {
    code: 'terms',
    label: 'Breaking the Terms',
    immediate: false,
    content: true,
    suspended: 'Your account broke the Voltrix Terms.',
    warning: 'Please follow the Voltrix Terms and Community Rules.',
    removed: 'It broke the Community Rules.',
  },
  {
    code: 'other',
    label: 'Something else',
    immediate: false,
    content: true,
    suspended: '',
    warning: '',
    removed: '',
  },
];

export const reason = (code: string): Reason | undefined => REASONS.find((r) => r.code === code);
export const contentReasons = (): Reason[] => REASONS.filter((r) => r.content);

// Report reasons people choose (report_content and report_person accept exactly these), with the words
// the report sheets and the inbox show. The first four are urgent: the sheets group them under "Someone may
// be in danger", the inbox shows them first, and the owner's open app is told at once.
export const REPORT_REASONS: readonly {
  code: string;
  label: string;
  urgent: boolean;
  content: boolean;
  person: boolean;
}[] = [
  { code: 'child_safety', label: 'A child at risk', urgent: true, content: true, person: true },
  {
    code: 'intimate_image',
    label: 'An intimate image shared without consent',
    urgent: true,
    content: true,
    person: true,
  },
  { code: 'threat', label: 'A threat of violence', urgent: true, content: true, person: true },
  { code: 'self_harm', label: 'Self-harm or suicide', urgent: true, content: true, person: true },
  { code: 'nudity', label: 'Nudity or sexual content', urgent: false, content: true, person: false },
  { code: 'hate', label: 'Hate', urgent: false, content: true, person: false },
  { code: 'harassment', label: 'Harassment or stalking', urgent: false, content: true, person: true },
  { code: 'false_claims', label: 'False and damaging claims', urgent: false, content: true, person: true },
  { code: 'copyright', label: 'Copyright or music', urgent: false, content: true, person: true },
  { code: 'dangerous', label: 'A dangerous challenge or substance', urgent: false, content: true, person: true },
  { code: 'impersonation', label: 'Pretending to be someone', urgent: false, content: true, person: true },
  { code: 'scam', label: 'A scam', urgent: false, content: true, person: true },
  { code: 'underage', label: 'Under 18', urgent: false, content: true, person: true },
  { code: 'spam', label: 'Spam', urgent: false, content: true, person: true },
  { code: 'inappropriate', label: 'Inappropriate behaviour', urgent: false, content: false, person: true },
  { code: 'other', label: 'Something else', urgent: false, content: true, person: true },
];

// Reasons that reach the inbox from older builds and the database itself.
const INBOX_EXTRA: Record<string, string> = {
  violence: 'Violence',
  bullying: 'Bullying',
  blocked_device: 'Signed in on a blocked phone',
  blocked_email: 'Signed in with a blocked email address',
};

export function reportLabel(code: string): string {
  return REPORT_REASONS.find((r) => r.code === code)?.label ?? INBOX_EXTRA[code] ?? 'Something else';
}

export const isUrgent = (codes: readonly string[]): boolean =>
  codes.some((c) => REPORT_REASONS.some((r) => r.code === c && r.urgent));

// The reason the Suspend and Remove sheets start with when opened from a report: the most serious one the
// reports point to (the order of REASONS). Self-harm is never a reason to suspend someone (they may need
// help), and a sign-in on a blocked phone or email has no reason of its own, so both fall back to "Something
// else" and the owner chooses.
export const FROM_REPORT: Readonly<Record<string, ReasonCode | null>> = {
  child_safety: 'child_safety',
  intimate_image: 'sexual',
  threat: 'violence',
  violence: 'violence',
  self_harm: null,
  nudity: 'nudity',
  hate: 'hate',
  harassment: 'harassment',
  bullying: 'bullying',
  false_claims: 'terms',
  copyright: 'copyright',
  dangerous: 'safety',
  impersonation: 'impersonation',
  scam: 'scam',
  underage: 'underage',
  spam: 'spam',
  inappropriate: 'terms',
  other: null,
  blocked_device: null,
  blocked_email: null,
};

export function reasonFromReports(codes: readonly string[]): ReasonCode {
  const found = codes.map((c) => FROM_REPORT[c] ?? null).filter((c): c is ReasonCode => c !== null);
  if (found.length === 0) return 'other';
  return found.sort((a, b) => REASONS.findIndex((r) => r.code === a) - REASONS.findIndex((r) => r.code === b))[0];
}

// ---------- Days ----------
// Days are 'YYYY-MM-DD' strings in South Africa's calendar (the Terms count South African business days).

const pad = (n: number) => String(n).padStart(2, '0');
const toDay = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fromDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const addDays = (day: string, n: number): string => {
  const d = fromDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
};

// Easter Sunday (Gregorian), for Good Friday and Family Day.
function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

const FIXED = ['01-01', '03-21', '04-27', '05-01', '06-16', '08-09', '09-24', '12-16', '12-25', '12-26'];

// South Africa's public holidays in a year (Public Holidays Act 36 of 1994): the fixed days, Good Friday,
// Family Day, and the Monday after a holiday that falls on a Sunday. Days the President declares later
// (such as election days) aren't known in advance; the owner can move a notice date later by hand.
export function publicHolidays(year: number): Set<string> {
  const days = new Set<string>();
  for (const md of FIXED) {
    const day = `${year}-${md}`;
    days.add(day);
    if (fromDay(day).getUTCDay() === 0) days.add(addDays(day, 1));
  }
  const sunday = easter(year);
  days.add(addDays(sunday, -2));
  days.add(addDays(sunday, 1));
  return days;
}

export function isBusinessDay(day: string): boolean {
  const weekday = fromDay(day).getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !publicHolidays(Number(day.slice(0, 4))).has(day);
}

// The day after the n-th business day after `today`: the first day a suspension may follow a warning.
export function afterBusinessDays(today: string, n: number): string {
  let day = today;
  let counted = 0;
  while (counted < n) {
    day = addDays(day, 1);
    if (isBusinessDay(day)) counted += 1;
  }
  return addDays(day, 1);
}

// The Terms give "normally 10 business days" to put things right. A paying trainer gets 20 (CPA reg 44(3)(l):
// reasonable notice before ending a paid service; the Terms addition in design section 11.4).
export const noticeBusinessDays = (paying: boolean): number => (paying ? 20 : 10);

// ---------- The Suspend sheet's path ----------

export type SuspendPath =
  | { kind: 'suspend'; why: 'immediate' | 'serious' | 'warning_ran_out' }
  | { kind: 'warn'; noticeDay: string; businessDays: number };

// What the Suspend sheet offers for a reason. Suspending at once only when the Terms allow it: a reason
// on their list, a breach the owner marks serious or repeated, or a warning whose date has passed.
// Otherwise the sheet offers "Send a warning" with the notice date filled in.
export function suspendPath(
  code: ReasonCode,
  o: { today: string; serious: boolean; paying: boolean; warningUntil?: string | null },
): SuspendPath {
  if (reason(code)?.immediate) return { kind: 'suspend', why: 'immediate' };
  if (o.serious) return { kind: 'suspend', why: 'serious' };
  if (o.warningUntil && o.warningUntil <= o.today) return { kind: 'suspend', why: 'warning_ran_out' };
  const businessDays = noticeBusinessDays(o.paying);
  return { kind: 'warn', noticeDay: afterBusinessDays(o.today, businessDays), businessDays };
}

// ---------- Lengths ----------

export type Length = '1d' | '7d' | '30d' | 'lifted' | 'date';

// Child safety and under-18 accounts are closed until lifted (the Terms: "close the account permanently";
// under 18: "we close it"). Everything else starts at 7 days.
export const defaultLength = (code: ReasonCode): Length =>
  code === 'child_safety' || code === 'underage' ? 'lifted' : '7d';

// The start of the day after `day` ('YYYY-MM-DD') on this phone's clock, as ISO: a day the owner picks lasts
// to its end where the owner is.
export function endOfDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d + 1).toISOString();
}

// The end to send as `until` (ISO), or null for "until you lift it". `date` is a day the owner picked: the
// suspension ends when that day ends on the owner's phone.
export function untilFor(length: Length, nowMs: number, date?: string | null): string | null {
  const hour = 3600 * 1000;
  switch (length) {
    case '1d':
      return new Date(nowMs + 24 * hour).toISOString();
    case '7d':
      return new Date(nowMs + 7 * 24 * hour).toISOString();
    case '30d':
      return new Date(nowMs + 30 * 24 * hour).toISOString();
    case 'lifted':
      return null;
    case 'date':
      if (!date) throw new Error('Pick a day.');
      return endOfDay(date);
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDay = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

// The Suspend button's words.
export function suspendButton(length: Length, changing: boolean, date?: string | null): string {
  if (changing) return 'Save change';
  switch (length) {
    case '1d':
      return 'Suspend for 1 day';
    case '7d':
      return 'Suspend for 7 days';
    case '30d':
      return 'Suspend for 30 days';
    case 'lifted':
      return 'Suspend until you lift it';
    case 'date':
      return date ? `Suspend until ${shortDay(date)}` : 'Suspend';
  }
}

// ---------- Free access ----------

// Ending free access: at least 30 days after the trainer is told (the Terms, section "Free or discounted
// access"). The database checks 30 days in the trainer's own time zone; 31 from the owner's today is always
// enough, whatever the two time zones.
export const FREE_ACCESS_NOTICE_DAYS = 31;
export const freeAccessEarliestEnd = (today: string): string => addDays(today, FREE_ACCESS_NOTICE_DAYS);

// ---------- Face ID windows ----------

// Asked when the Owner centre opens (unless confirmed in the last 5 minutes) and before each serious action
// (unless confirmed in the last 2 minutes). Deleting an account always asks.
export const OPEN_WINDOW_MS = 5 * 60 * 1000;
export const ACTION_WINDOW_MS = 2 * 60 * 1000;
export function needsConfirm(
  kind: 'open' | 'action' | 'delete',
  lastConfirmedMs: number | null,
  nowMs: number,
): boolean {
  if (kind === 'delete' || lastConfirmedMs === null) return true;
  return nowMs - lastConfirmedMs > (kind === 'open' ? OPEN_WINDOW_MS : ACTION_WINDOW_MS);
}

// How long the Undo button stays after a suspension.
export const UNDO_MS = 8000;
