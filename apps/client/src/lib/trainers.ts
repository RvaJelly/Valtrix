import { collator, type TextTables } from '@/i18n/generated/core/index';
import tables from '@/i18n/generated/data/text-tables.json';
import { formatPrefs, locale, t, type Key } from '@/i18n/runtime';
import { unitText } from '@/lib/format';
import type { Coords } from '@/lib/location';
import { isPhone } from '@/lib/phone';
import { callRpc } from '@/lib/rpc';
import { supabase } from '@/lib/supabase';
import { PAGE_DAYS, readWeek, type WeekPage } from '@/lib/trainer-week';

// A trainer the signed-in client is linked to (they accepted the trainer's invite).
// 'archived' means the trainer archived them: nothing is shared until the trainer makes
// them active again.
export type Trainer = {
  client_id: string;
  trainer_id: string;
  trainer_name: string | null;
  business_name: string | null;
  client_status: 'active' | 'paused' | 'archived';
  trainer_avatar: string | null;
  joined_at: string | null;
};

// A trainer who added the client's email in Voltrix Coach and is waiting for a yes or no, or
// whose invite code the person entered.
export type Invite = {
  client_id: string;
  trainer_id: string;
  trainer_name: string | null;
  business_name: string | null;
  trainer_avatar: string | null;
  invited_at: string;
  // Only from an invite code: the first name the trainer gave the person they invited, so
  // someone who got a code meant for another person sees it isn't theirs.
  client_first_name?: string | null;
};

// A trainer's public profile, as every client can see it.
export type PublicTrainer = {
  id: string;
  full_name: string | null;
  business_name: string | null;
  avatar_url: string | null;
  specialties: string[];
  bio: string | null;
  city: string | null;
  years_experience: number | null;
};

// Every trainer on Voltrix with an active plan.
export async function listTrainers() {
  const { data, error } = await supabase.rpc('list_trainers');
  if (error) throw error;
  return (data ?? []) as PublicTrainer[];
}

// How far each trainer who shared a location is from the client, in km, by trainer id.
// The server works it out, so clients never see where a trainer is.
export async function trainerDistances({ latitude, longitude }: Coords) {
  const { data, error } = await supabase.rpc('trainer_distances', { p_lat: latitude, p_lng: longitude });
  if (error) throw error;
  const rows = (data ?? []) as { id: string; distance_km: number | string }[];
  return new Map(rows.map((r) => [r.id, Number(r.distance_km)]));
}

const KM_PER_MILE = 1.609344;

// How far away a trainer is: 'Under 1 km away', '12 km away'; in miles for someone who weighs in pounds
// (design-worldwide 4.4: distance follows the weight unit).
export function distanceLabel(km: number, unit: 'kg' | 'lb' = 'kg') {
  return t('client.trainers.distance', distanceParts(km, unit));
}

// The parts of a distance for a sentence that says it: under (less than one) or over, and the distance with its
// unit ('1 km', '12 km', '7 mi'). Sentences that name the distance among other facts word "Under … away" themselves.
export function distanceParts(km: number, unit: 'kg' | 'lb' = 'kg'): { size: 'under' | 'over'; distance: string } {
  const miles = unit === 'lb';
  const amount = miles ? km / KM_PER_MILE : km;
  const under = amount < 1;
  return {
    size: under ? 'under' : 'over',
    distance: unitText(under ? 1 : Math.round(amount), miles ? 'mile' : 'kilometer'),
  };
}

// '1 year', '8 years': how long someone has been a trainer.
export function yearsLabel(years: number) {
  return t('client.trainers.years', { years });
}

// The order of names in the app language (DESIGN 4.9, 7.7), the core's cached collator.
function nameOrder() {
  return collator(locale(), undefined, tables as unknown as TextTables);
}

// Specialties a trainer picks for their profile, saved as these English words (design-worldwide 7.7), shown by
// their key in the reader's language; a value this build doesn't know shows as it was saved.
const SPECIALTY_KEYS: Record<string, Key> = {
  'Weight loss': 'content.specialties.weightLoss',
  Strength: 'content.specialties.strength',
  'Muscle gain': 'content.specialties.muscleGain',
  Bodybuilding: 'content.specialties.bodybuilding',
  HIIT: 'content.specialties.hiit',
  'Cardio and endurance': 'content.specialties.cardioAndEndurance',
  Running: 'content.specialties.running',
  Mobility: 'content.specialties.mobility',
  'Injury rehab': 'content.specialties.injuryRehab',
  'Sports performance': 'content.specialties.sportsPerformance',
  Nutrition: 'content.specialties.nutrition',
  'Pre and postnatal': 'content.specialties.preAndPostnatal',
  Seniors: 'content.specialties.seniors',
  Boxing: 'content.specialties.boxing',
  CrossFit: 'content.specialties.crossFit',
  Yoga: 'content.specialties.yoga',
  Pilates: 'content.specialties.pilates',
  'Online coaching': 'content.specialties.onlineCoaching',
};

// A saved specialty in the reader's language, or as it was saved when this build doesn't know it.
export function specialtyName(stored: string): string {
  return Object.hasOwn(SPECIALTY_KEYS, stored) ? t(SPECIALTY_KEYS[stored]) : stored;
}

export type TrainerSort = 'default' | 'nearest' | 'experience';

// Missing numbers go last.
function ascending(a: number | null | undefined, b: number | null | undefined) {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  return a - b;
}

// Trainers in the chosen order, A to Z for ties. A to Z goes by the name on each card,
// which is the business name for trainers who left their own name out.
export function sortTrainers<T extends PublicTrainer>(
  trainers: T[],
  sort: TrainerSort,
  distances?: Map<string, number> | null,
): T[] {
  const order = nameOrder();
  const byName = [...trainers].sort((a, b) => order.compare(displayName(a), displayName(b)));
  if (sort === 'experience') {
    return byName.sort((a, b) =>
      ascending(
        a.years_experience == null ? null : -a.years_experience,
        b.years_experience == null ? null : -b.years_experience,
      ),
    );
  }
  if (sort === 'nearest' && distances) {
    return byName.sort((a, b) => ascending(distances.get(a.id), distances.get(b.id)));
  }
  return byName;
}

// Trainers type their own town, so "cape town " and "Cape Town" must match.
function tidyTown(city: string | null | undefined) {
  return city?.trim().replace(/\s+/g, ' ') ?? '';
}

export function townKey(city: string | null | undefined) {
  return tidyTown(city).toLowerCase();
}

export type Town = { key: string; name: string; count: number };

// The towns trainers are in, the busiest first. Each is spelled the way most of its
// trainers spell it, with capitals added if nobody used any.
export function trainerTowns(trainers: PublicTrainer[]): Town[] {
  const spellings = new Map<string, Map<string, number>>();
  for (const one of trainers) {
    const name = tidyTown(one.city);
    if (!name) continue;
    const forTown = spellings.get(name.toLowerCase()) ?? new Map<string, number>();
    forTown.set(name, (forTown.get(name) ?? 0) + 1);
    spellings.set(name.toLowerCase(), forTown);
  }
  const hasCapitals = (s: string) => s !== s.toLowerCase();
  const order = nameOrder();
  return [...spellings]
    .map(([key, forTown]) => {
      const [best] = [...forTown.keys()].sort(
        (a, b) =>
          forTown.get(b)! - forTown.get(a)! || Number(hasCapitals(b)) - Number(hasCapitals(a)) || order.compare(a, b),
      );
      const name = hasCapitals(best)
        ? best
        : best
            .split(' ')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
      return { key, name, count: [...forTown.values()].reduce((sum, n) => sum + n, 0) };
    })
    .sort((a, b) => b.count - a.count || order.compare(a.name, b.name));
}

// The name on a trainer's card and page: their own name, else their business, else "Trainer" (a title on its own).
export function displayName(who: { full_name: string | null; business_name: string | null }) {
  return who.full_name || who.business_name || t('client.trainers.unnamed');
}

// A trainer's name for a sentence: in full (fullNameOf) or the first name (firstNameOf), else their business name, else ''
// for a trainer with neither. The sentence then words the no-name case itself ({person} unknown).
export function fullNameOf(who: { full_name: string | null; business_name: string | null }) {
  return who.full_name?.trim() || who.business_name?.trim() || '';
}

export function firstNameOf(who: { full_name: string | null; business_name: string | null }) {
  return who.full_name?.trim().split(/\s+/)[0] || who.business_name?.trim() || '';
}

// The trainers the client accepted. Ones who archived the client are left out, unless
// withArchived (Settings lists them too, so the client can leave them).
export async function loadTrainers(withArchived = false) {
  const { data, error } = await supabase.rpc('my_trainers_v2');
  if (error) throw error;
  const list = (data ?? []) as Trainer[];
  return withArchived ? list : list.filter((row) => row.client_status !== 'archived');
}

// Trainers waiting for the client to accept or decline, newest first. Nobody is linked
// (or sees anything of the client's) until the client accepts.
export async function loadInvites() {
  const { data, error } = await supabase.rpc('my_invites');
  if (error) throw error;
  return (data ?? []) as Invite[];
}

export async function acceptInvite(clientId: string) {
  const { error } = await supabase.rpc('accept_trainer_invite', { p_client: clientId });
  if (error) throw error;
}

// How many invites it declined: 0 when there was nothing left to decline (withdrawn,
// archived, or answered on another phone).
export async function declineInvite(clientId: string) {
  const { data, error } = await supabase.rpc('decline_trainer_invite', { p_client: clientId });
  if (error) throw error;
  return (data as number | null) ?? 0;
}

// Unlinks the client from the trainer. The trainer keeps their own notes.
export async function leaveTrainer(clientId: string) {
  const { error } = await supabase.rpc('leave_trainer', { p_client: clientId });
  if (error) throw error;
}

// The name on an invite or a trainer row: the trainer's own name, else their business.
export function trainerTitle(who: { trainer_name: string | null; business_name: string | null }) {
  return who.trainer_name || who.business_name || t('client.booking.trainer.unnamed');
}

// ---------- Asking a trainer to train you ----------

// Whether the signed-in person can ask this trainer now, and why not (the database decides):
// unconfirmed (email not confirmed), self, unavailable, not_taking, has_trainer, waiting (a request to
// someone else is waiting), declined (this trainer said no in the last 30 days), limit (3 today).
export type RequestState = {
  can_ask: boolean;
  why: 'unconfirmed' | 'self' | 'unavailable' | 'not_taking' | 'has_trainer' | 'waiting' | 'declined' | 'limit' | null;
  request: { id: string; status: string; created_at: string; answered_at: string | null } | null;
  waiting_with: string | null;
  ask_again_on: string | null;
};

export type MyPersonRequest = {
  id: string;
  trainer_id: string;
  trainer_name: string | null;
  business_name: string | null;
  trainer_avatar: string | null;
  note: string | null;
  status: string;
  created_at: string;
  answered_at: string | null;
};

// Null on an older database, where the profile keeps round 2's share-your-email flow.
export async function loadRequestState(trainerId: string): Promise<RequestState | null> {
  const answer = await callRpc<RequestState | null>('trainer_request_state', { p_trainer: trainerId });
  if (answer.missing || !answer.data) return null;
  const d = answer.data;
  return {
    can_ask: !!d.can_ask,
    why: d.why ?? null,
    request: d.request ?? null,
    waiting_with: d.waiting_with ?? null,
    ask_again_on: d.ask_again_on ? String(d.ask_again_on).slice(0, 10) : null,
  };
}

// Sends the request. Pressing Send under the words of what the trainer will see is the person's
// agreement, recorded with it. Returns the request's id.
export async function askTrainer(trainerId: string, note: string | null, phone: string | null): Promise<string> {
  const { data, error } = await supabase.rpc('ask_trainer', {
    p_trainer: trainerId,
    p_note: note,
    p_phone: phone,
    p_consent: true,
  });
  if (error) throw error;
  return data as string;
}

// True when it was withdrawn now; false when the trainer had answered it already.
export async function withdrawAsk(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('withdraw_request', { p_request: id });
  if (error) throw error;
  return data === true;
}

// The person's requests to trainers, waiting or from the last 30 days, newest first. Null on an older
// database.
export async function loadMyAsks(): Promise<MyPersonRequest[] | null> {
  const answer = await callRpc<MyPersonRequest[] | null>('my_training_requests');
  if (answer.missing) return null;
  return answer.data ?? [];
}

export type ListedTrainer = PublicTrainer & { accepting_clients: boolean };

// The Trainers list with whether each is taking new clients. Empty for anyone who has a trainer. Null
// on an older database (the caller falls back to listTrainers).
export async function listTrainersV2(): Promise<ListedTrainer[] | null> {
  const answer = await callRpc<ListedTrainer[] | null>('list_trainers_v2');
  if (answer.missing) return null;
  return (answer.data ?? []).map((row) => ({ ...row, accepting_clients: row.accepting_clients !== false }));
}

// The Trainers list as the signed-in person may see it, with whether each takes new clients: no trainer
// a block hides, and nobody for someone who has a trainer. An older database answers round 2's list,
// where everyone takes clients.
export async function listTrainersForMe(): Promise<ListedTrainer[]> {
  const listed = await listTrainersV2();
  if (listed) return listed;
  return (await listTrainers()).map((row) => ({ ...row, accepting_clients: true }));
}

// ---------- A trainer's week ----------

// The database's answer when the person may not see a trainer's week (the trainer turned it off, is in
// ghost mode, blocked them, or isn't there: it never says which), and an older database without it.
const WEEK_HIDDEN = ['42501', 'PGRST202', '42883'];

// A trainer's free and booked times for 7 of their days from `from` (their today when left out). Null when
// the person may not see them or the database is older, so the section hides; other problems are thrown.
export async function loadTrainerWeek(trainerId: string, from?: string): Promise<WeekPage | null> {
  const { data, error } = await supabase.rpc('trainer_week', {
    p_trainer: trainerId,
    p_from: from ?? null,
    p_days: PAGE_DAYS,
  });
  if (error) {
    if (WEEK_HIDDEN.includes(error.code)) return null;
    throw error;
  }
  return readWeek(data);
}

// Whether a typed number can be a phone number (lib/phone.ts): read with the person's format region as the country of
// a number written without its country code, so South Africa's 10 digits from 0 (082 555 0303) in South Africa, and
// any number with its country code anywhere.
export function isPhoneNumber(phone: string): boolean {
  return isPhone(phone, formatPrefs().region);
}
