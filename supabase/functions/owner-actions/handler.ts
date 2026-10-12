// The owner's actions that the database can't finish on its own: banning an account at sign-in
// (GoTrue), ending its logins, and removing files and rows. Owner centre in Voltrix Coach and Voltrix
// calls it: supabase.functions.invoke('owner-actions', { body: { action: 'ban', ... } }).
//
// Who may call: Supabase checks the login before the code runs (verify_jwt = true in
// supabase/config.toml). Then owner_whoami(), asked with the caller's own login, must say this is the
// owner (and, when the owner turned it on, signed in with the authenticator app). Every decision is
// made by an owner_* database function called with the caller's login, so the database checks the
// owner again, refuses owner accounts as targets, and writes the activity log. Only after that does
// this code use the service role key, for GoTrue, Storage and deleting rows. The key never leaves
// this code: no reply carries it, and nothing it fetches is passed back as is.
//
// No Deno globals here, so the same file runs under Node for tests (index.ts is the Deno entry).

// url: SUPABASE_URL; anonKey: the publishable (anon) key; serviceKey: the secret (service role) key.
export type Env = { url: string; anonKey: string; serviceKey: string };
type Fetch = typeof fetch;
type Json = Record<string, unknown>;
type DbError = { code: string; message: string; details?: string | null; hint?: string | null };
type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: DbError };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Buckets a person's own files live in, under a folder named with their id.
const OWN_BUCKETS = ['posts', 'avatars', 'workout-videos', 'progress-photos'];
const HOLD = 'moderation-hold';
// The database's own refusals before any request (public.check_request): code P0001, the marker in
// details. These two mean the caller's login can't be used any more.
const LOGIN_ENDED = ['voltrix_suspended', 'voltrix_signed_out'];

export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: Json): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

// A new-style secret key (sb_secret_...) goes in apikey only; the older service role JWT in both.
function serviceHeaders(env: Env): Record<string, string> {
  const h: Record<string, string> = { apikey: env.serviceKey, 'Content-Type': 'application/json' };
  if (!env.serviceKey.startsWith('sb_')) h.Authorization = `Bearer ${env.serviceKey}`;
  return h;
}

function callerHeaders(env: Env, auth: string): Record<string, string> {
  return { apikey: env.anonKey, Authorization: auth, 'Content-Type': 'application/json' };
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function asDbError(status: number, body: unknown): DbError {
  if (body && typeof body === 'object') {
    const b = body as Json;
    const message = String(b.message ?? b.msg ?? b.error_description ?? b.error ?? `HTTP ${status}`);
    return {
      code: String(b.code ?? b.error_code ?? status),
      message,
      details: typeof b.details === 'string' ? b.details : null,
      hint: (b.hint as string | null) ?? null,
    };
  }
  return { code: String(status), message: typeof body === 'string' && body ? body.slice(0, 300) : `HTTP ${status}` };
}

async function rpc<T>(
  env: Env,
  fetchFn: Fetch,
  name: string,
  args: Json,
  headers: Record<string, string>,
): Promise<Result<T>> {
  try {
    const res = await fetchFn(`${env.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args),
    });
    const body = await readJson(res);
    if (!res.ok) return { ok: false, status: res.status, error: asDbError(res.status, body) };
    return { ok: true, data: body as T };
  } catch (e) {
    return { ok: false, status: 503, error: { code: 'network', message: String(e) } };
  }
}

// GoTrue's admin API: ban for N hours ('876000h' is for good) or lift ('none').
async function setAuthBan(env: Env, fetchFn: Fetch, person: string, duration: string): Promise<boolean> {
  try {
    const res = await fetchFn(`${env.url}/auth/v1/admin/users/${person}`, {
      method: 'PUT',
      headers: serviceHeaders(env),
      body: JSON.stringify({ ban_duration: duration }),
    });
    // 404: the account is already gone, so there is nothing left to ban.
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

// Round 4's push phones (public.push_devices): once someone is signed out everywhere or suspended,
// their phones stop getting notifications (round 4 forgets a phone only when its session row is gone,
// and ending a session keeps the row). 404: round 4 isn't deployed, so there is nothing to forget.
async function forgetPushPhones(env: Env, fetchFn: Fetch, person: string): Promise<boolean> {
  try {
    const res = await fetchFn(`${env.url}/rest/v1/push_devices?person_id=eq.${person}`, {
      method: 'DELETE',
      headers: { ...serviceHeaders(env), Prefer: 'return=minimal' },
    });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

async function deleteAuthUser(env: Env, fetchFn: Fetch, person: string): Promise<boolean> {
  try {
    const res = await fetchFn(`${env.url}/auth/v1/admin/users/${person}`, {
      method: 'DELETE',
      headers: serviceHeaders(env),
      body: JSON.stringify({ should_soft_delete: false }),
    });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

// Every file under a folder (and one level of sub-folders), as full paths.
async function listFolder(
  env: Env,
  fetchFn: Fetch,
  bucket: string,
  folder: string,
  depth = 0,
): Promise<string[] | null> {
  const paths: string[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    let entries: { name: string; id: string | null }[];
    try {
      const res = await fetchFn(`${env.url}/storage/v1/object/list/${bucket}`, {
        method: 'POST',
        headers: serviceHeaders(env),
        body: JSON.stringify({ prefix: folder, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
      });
      if (!res.ok) return res.status === 404 ? paths : null;
      entries = ((await readJson(res)) as { name: string; id: string | null }[]) ?? [];
    } catch {
      return null;
    }
    for (const e of entries) {
      const full = `${folder}/${e.name}`;
      if (e.id === null && depth < 1) {
        const inner = await listFolder(env, fetchFn, bucket, full, depth + 1);
        if (inner === null) return null;
        paths.push(...inner);
      } else if (e.id !== null) {
        paths.push(full);
      }
    }
    if (entries.length < 1000) break;
  }
  return paths;
}

async function removeFiles(env: Env, fetchFn: Fetch, bucket: string, paths: string[]): Promise<boolean> {
  for (let i = 0; i < paths.length; i += 1000) {
    try {
      const res = await fetchFn(`${env.url}/storage/v1/object/${bucket}`, {
        method: 'DELETE',
        headers: serviceHeaders(env),
        body: JSON.stringify({ prefixes: paths.slice(i, i + 1000) }),
      });
      if (!res.ok && res.status !== 404) return false;
    } catch {
      return false;
    }
  }
  return true;
}

async function copyToHold(env: Env, fetchFn: Fetch, bucket: string, path: string, key: string): Promise<boolean> {
  try {
    const res = await fetchFn(`${env.url}/storage/v1/object/copy`, {
      method: 'POST',
      headers: serviceHeaders(env),
      body: JSON.stringify({ bucketId: bucket, sourceKey: path, destinationBucket: HOLD, destinationKey: key }),
    });
    // 409: already copied by an earlier try.
    return res.ok || res.status === 409;
  } catch {
    return false;
  }
}

// Deletes rows matching column = value (an id checked by UUID above), with the service role.
async function deleteRows(env: Env, fetchFn: Fetch, table: string, column: string, value: string): Promise<boolean> {
  try {
    const res = await fetchFn(`${env.url}/rest/v1/${table}?${column}=eq.${value}`, {
      method: 'DELETE',
      headers: { ...serviceHeaders(env), Prefer: 'return=minimal' },
    });
    return res.ok;
  } catch {
    return false;
  }
}

// What the app shows for a refused database step: the database's own sentence (they are written for
// people), with a status the app can act on.
function refused(r: { status: number; error: DbError }): Response {
  const code = r.error.code;
  const marker = r.error.details?.startsWith('voltrix_') ? r.error.details : null;
  const status = marker
    ? r.status
    : code === '42501'
      ? 403
      : code === 'P0002'
        ? 404
        : code === 'network'
          ? 503
          : r.status >= 500
            ? 502
            : 400;
  return reply(status, { ok: false, error: r.error.message, code: marker ?? code, hint: r.error.hint ?? null });
}

function uuidArg(body: Json, key: string): string | null {
  const v = body[key];
  return typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null;
}

function str(body: Json, key: string): string | null {
  const v = body[key];
  return typeof v === 'string' ? v : null;
}

export async function handle(req: Request, env: Env, fetchFn: Fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'Use POST.' });
  const auth = req.headers.get('Authorization') ?? '';
  if (!/^Bearer \S+$/.test(auth)) return reply(401, { ok: false, error: 'Sign in first.' });

  let body: Json;
  try {
    body = (await req.json()) as Json;
  } catch {
    return reply(400, { ok: false, error: 'Send a JSON body.' });
  }
  if (!body || typeof body !== 'object') return reply(400, { ok: false, error: 'Send a JSON body.' });
  const action = str(body, 'action');

  const caller = callerHeaders(env, auth);
  const service = serviceHeaders(env);
  const who = await rpc<{ ok: boolean; owner: boolean; mfa_required: boolean; user_id: string }>(
    env,
    fetchFn,
    'owner_whoami',
    {},
    caller,
  );
  if (!who.ok) {
    // The database's check before every request: this account is suspended or this login was ended.
    // (An owner is never suspended, so this is an old login of someone else, or a stolen one.)
    if (who.error.code === 'P0001' && LOGIN_ENDED.includes(who.error.details ?? '')) {
      return reply(401, { ok: false, error: 'Sign in again.', code: who.error.details });
    }
    return refused(who);
  }
  if (!who.data.ok) {
    if (who.data.owner && who.data.mfa_required) {
      return reply(403, { ok: false, error: "Confirm it's you with your authenticator app first.", code: 'mfa' });
    }
    return reply(403, { ok: false, error: 'Only the Voltrix owner can do that.', code: '42501' });
  }
  const me = who.data.user_id;
  const pending: string[] = [];
  const log = (what: string, kind: string | null, id: string | null, details: Json) =>
    rpc(
      env,
      fetchFn,
      'owner_log',
      { p_actor: me, p_action: what, p_target_kind: kind, p_target_id: id, p_reason: null, p_details: details },
      service,
    );

  // Ends every login of the account: GoTrue won't renew them and the database refuses them at once.
  // Their phones stop getting notifications too.
  const endSessions = async (person: string) => {
    const r = await rpc<number>(env, fetchFn, 'owner_end_sessions', { p_person: person }, service);
    if (!r.ok) pending.push('sessions');
    if (!(await forgetPushPhones(env, fetchFn, person))) pending.push('push_phones');
    return r.ok ? r.data : 0;
  };

  switch (action) {
    case 'ban': {
      const person = uuidArg(body, 'person');
      if (!person) return reply(400, { ok: false, error: 'Choose who to suspend.' });
      const r = await rpc<{ ban_id: string; hours: number; until: string | null }>(
        env,
        fetchFn,
        'owner_ban',
        {
          p_person: person,
          p_until: str(body, 'until'),
          p_reason_code: str(body, 'reason_code'),
          p_reason: str(body, 'reason'),
          p_note: str(body, 'note'),
          p_block_devices: body.block_devices !== false,
          p_block_email: body.block_email !== false,
          // Suspending a paying trainer without notice first is only for a serious or repeated breach (the
          // Terms' section on suspending accounts); the app makes the owner say so, and the database records it.
          p_serious: body.serious === true,
        },
        caller,
      );
      if (!r.ok) return refused(r);
      if (await setAuthBan(env, fetchFn, person, `${r.data.hours}h`)) {
        await rpc(env, fetchFn, 'owner_ban_synced', { p_ban: r.data.ban_id, p_step: 'auth_banned' }, service);
      } else {
        pending.push('auth_ban');
      }
      const sessions = await endSessions(person);
      return reply(200, { ok: true, action, result: r.data, sessions_ended: sessions, pending });
    }

    case 'unban': {
      const person = uuidArg(body, 'person');
      if (!person) return reply(400, { ok: false, error: 'Choose whose suspension to lift.' });
      const r = await rpc<{ ban_id?: string; was_suspended: boolean }>(
        env,
        fetchFn,
        'owner_unban',
        { p_person: person, p_note: str(body, 'note') },
        caller,
      );
      if (!r.ok) return refused(r);
      if (await setAuthBan(env, fetchFn, person, 'none')) {
        if (r.data.ban_id)
          await rpc(env, fetchFn, 'owner_ban_synced', { p_ban: r.data.ban_id, p_step: 'auth_lifted' }, service);
      } else {
        pending.push('auth_lift');
      }
      return reply(200, { ok: true, action, result: r.data, pending });
    }

    case 'resync': {
      // "Try again" after a step above didn't finish: makes GoTrue match the database.
      const person = uuidArg(body, 'person');
      if (!person) return reply(400, { ok: false, error: 'Choose who.' });
      const r = await rpc<{ active: boolean; ban_id?: string; hours?: number }>(
        env,
        fetchFn,
        'owner_ban_resync',
        { p_person: person },
        caller,
      );
      if (!r.ok) return refused(r);
      if (r.data.active) {
        if (await setAuthBan(env, fetchFn, person, `${r.data.hours}h`)) {
          await rpc(env, fetchFn, 'owner_ban_synced', { p_ban: r.data.ban_id, p_step: 'auth_banned' }, service);
        } else {
          pending.push('auth_ban');
        }
        await endSessions(person);
      } else if (!(await setAuthBan(env, fetchFn, person, 'none'))) {
        pending.push('auth_lift');
      }
      return reply(200, { ok: true, action, result: r.data, pending });
    }

    case 'end_sessions': {
      const person = uuidArg(body, 'person');
      if (!person) return reply(400, { ok: false, error: 'Choose who to sign out.' });
      const r = await rpc(env, fetchFn, 'owner_sign_out', { p_person: person, p_reason: str(body, 'reason') }, caller);
      if (!r.ok) return refused(r);
      const sessions = await endSessions(person);
      await log('sessions_ended', 'person', person, { sessions });
      return reply(200, { ok: true, action, sessions_ended: sessions, pending });
    }

    case 'remove_post': {
      const post = uuidArg(body, 'post');
      if (!post) return reply(400, { ok: false, error: 'Choose what to remove.' });
      const r = await rpc<{ media_path: string | null; keep_copy: boolean; kind: string; again: boolean }>(
        env,
        fetchFn,
        'owner_remove_post',
        {
          p_post: post,
          p_reason_code: str(body, 'reason_code'),
          p_reason: str(body, 'reason'),
          p_keep_copy: body.keep_copy === true,
        },
        caller,
      );
      if (!r.ok) return refused(r);
      const path = r.data.media_path;
      // A copy for the police first; without it the post stays hidden and nothing is deleted.
      if (r.data.keep_copy && path) {
        if (!(await copyToHold(env, fetchFn, 'posts', path, `${post}/${path.split('/').pop()}`))) {
          pending.push('hold_copy');
          return reply(200, { ok: true, action, result: r.data, pending });
        }
      }
      if (!(await deleteRows(env, fetchFn, 'posts', 'id', post))) pending.push('row');
      else if (path && !(await removeFiles(env, fetchFn, 'posts', [path]))) pending.push('file');
      await log('removed_files', 'post', post, { kind: r.data.kind, kept_copy: r.data.keep_copy, pending });
      return reply(200, { ok: true, action, result: r.data, pending });
    }

    case 'remove_comment': {
      const comment = uuidArg(body, 'comment');
      if (!comment) return reply(400, { ok: false, error: 'Choose what to remove.' });
      const r = await rpc(
        env,
        fetchFn,
        'owner_remove_comment',
        { p_comment: comment, p_reason_code: str(body, 'reason_code'), p_reason: str(body, 'reason') },
        caller,
      );
      if (!r.ok) return refused(r);
      if (!(await deleteRows(env, fetchFn, 'post_comments', 'id', comment))) pending.push('row');
      return reply(200, { ok: true, action, result: r.data, pending });
    }

    case 'remove_photo': {
      const person = uuidArg(body, 'person');
      if (!person) return reply(400, { ok: false, error: 'Choose whose photo to remove.' });
      const r = await rpc<{ folder: string }>(
        env,
        fetchFn,
        'owner_remove_photo',
        { p_person: person, p_reason_code: str(body, 'reason_code'), p_reason: str(body, 'reason') },
        caller,
      );
      if (!r.ok) return refused(r);
      const files = await listFolder(env, fetchFn, 'avatars', r.data.folder);
      if (files === null || !(await removeFiles(env, fetchFn, 'avatars', files))) pending.push('files');
      return reply(200, { ok: true, action, result: r.data, files: files?.length ?? 0, pending });
    }

    case 'delete_account': {
      const person = uuidArg(body, 'person');
      if (!person) return reply(400, { ok: false, error: 'Choose whose account to delete.' });
      const r = await rpc<{ role: string }>(
        env,
        fetchFn,
        'owner_delete_account',
        { p_person: person, p_reason: str(body, 'reason') },
        caller,
      );
      if (!r.ok) return refused(r);
      // Files first (paths only; nobody looks at them), then the trainer's workouts (a workout that
      // uses their own exercise would stop the account going, as in delete_my_account), then the
      // account. If a step fails the account stays, nothing after it runs, and asking again finishes
      // the job.
      let removed = 0;
      for (const bucket of OWN_BUCKETS) {
        const files = await listFolder(env, fetchFn, bucket, person);
        if (files === null || !(await removeFiles(env, fetchFn, bucket, files))) pending.push(`files:${bucket}`);
        else removed += files.length;
      }
      const chat = await rpc<{ media_path: string }[]>(
        env,
        fetchFn,
        'owner_chat_files_of',
        { p_person: person },
        service,
      );
      const chatPaths = chat.ok ? chat.data.map((m) => m.media_path) : null;
      if (chatPaths === null || !(await removeFiles(env, fetchFn, 'chat', chatPaths))) pending.push('files:chat');
      else removed += chatPaths.length;
      if (pending.length) return reply(200, { ok: true, action, deleted: false, files: removed, pending });
      if (!(await deleteRows(env, fetchFn, 'workouts', 'trainer_id', person))) {
        pending.push('workouts');
        return reply(200, { ok: true, action, deleted: false, files: removed, pending });
      }
      if (!(await deleteAuthUser(env, fetchFn, person))) {
        pending.push('account');
        return reply(200, { ok: true, action, deleted: false, files: removed, pending });
      }
      await log('account_deleted', 'person', person, { role: r.data.role, files: removed });
      return reply(200, { ok: true, action, deleted: true, files: removed, pending });
    }

    default:
      return reply(400, { ok: false, error: 'Unknown action.' });
  }
}
