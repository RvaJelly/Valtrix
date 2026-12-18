// The fake answers every form of call the apps make, through the apps' own supabase-js (apps/coach/node_modules):
// Auth, the PostgREST builder (select with embeds, every filter the apps use, order, range, count, single and
// maybe-single, insert, update, upsert, delete), row security, RPC, Storage, Functions and Realtime.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { createFake, FAKE_KEY, listen, loadFixtures } from '../fake/server.mjs';
import { ids, people } from '../fixtures/base.mjs';
import { REPO } from '../lib/paths.mjs';

const { createClient } = createRequire(join(REPO, 'apps', 'coach', 'package.json'))('@supabase/supabase-js');

let fake;
let server;
let url;
const client = () => createClient(url, FAKE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
let thandi;

before(async () => {
  const extra = { name: 'test-extra', functions: { echo: (body, ctx) => ({ for: ctx.uid, asked: body }) } };
  fake = createFake({ fixtures: [...(await loadFixtures(['base'])), extra] });
  server = await listen(fake, { port: 0 });
  url = `http://127.0.0.1:${server.address().port}`;
  thandi = client();
  const { error } = await thandi.auth.signInWithPassword({ email: people.thandi, password: 'password' });
  assert.equal(error, null);
});
after(async () => {
  await thandi.removeAllChannels();
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

test('auth: a wrong password, sign-up, the code, resend, recovery, updateUser, refresh, setSession, sign-out', async () => {
  const c = client();
  const wrong = await c.auth.signInWithPassword({ email: people.thandi, password: 'nope' });
  assert.equal(wrong.error?.code, 'invalid_credentials');
  const up = await c.auth.signUp({ email: 'new.person@example.com', password: 'password', options: { data: { full_name: 'Naledi Mahlangu', role: 'client' } } });
  assert.equal(up.error, null);
  assert.equal(up.data.user.email, 'new.person@example.com');
  assert.equal(fake.db.rows('profiles').find((p) => p.id === up.data.user.id)?.full_name, 'Naledi Mahlangu');
  const bad = await c.auth.verifyOtp({ email: 'new.person@example.com', token: '000000', type: 'signup' });
  assert.equal(bad.error?.code, 'otp_expired');
  const good = await c.auth.verifyOtp({ email: 'new.person@example.com', token: '123456', type: 'signup' });
  assert.equal(good.error, null);
  assert.ok(good.data.session.access_token);
  assert.equal((await c.auth.resend({ email: 'new.person@example.com', type: 'signup' })).error, null);
  assert.equal((await c.auth.resetPasswordForEmail('new.person@example.com')).error, null);
  const upd = await c.auth.updateUser({ data: { full_name: 'Naledi M.' } });
  assert.equal(upd.data.user.user_metadata.full_name, 'Naledi M.');
  const fresh = await c.auth.refreshSession();
  assert.equal(fresh.error, null);
  const other = client();
  const set = await other.auth.setSession({ access_token: fresh.data.session.access_token, refresh_token: fresh.data.session.refresh_token });
  assert.equal(set.error, null);
  assert.equal(set.data.user.id, up.data.user.id);
  assert.equal((await other.auth.signOut()).error, null);
  // A recovery link's token_hash.
  const link = await client().auth.verifyOtp({ token_hash: `e2e:${ids.sipho}`, type: 'recovery' });
  assert.equal(link.data.user.id, ids.sipho);
});

test('select with an embed, order and the filters the apps use', async () => {
  const { data, error } = await thandi
    .from('messages')
    .select('id, kind, body, call:calls(id, status, video)')
    .eq('chat_id', ids.linkSipho)
    .order('created_at', { ascending: true });
  assert.equal(error, null);
  assert.equal(data[0].kind, 'call');
  assert.deepEqual(data[0].call, { id: ids.call, status: 'missed', video: false });
  assert.equal(data[1].call, null);

  const q = (b) => b.then((r) => (r.error ? Promise.reject(r.error) : r.data.map((x) => x.id)));
  const sessions = () => thandi.from('sessions').select('id');
  assert.deepEqual(await q(sessions().eq('status', 'no_show')), [ids.sessionNoShow]);
  assert.equal((await q(sessions().neq('status', 'scheduled'))).length, 3);
  assert.deepEqual(await q(sessions().gte('starts_at', '2026-11-16T00:00:00+02:00').lt('starts_at', '2026-11-17T00:00:00+02:00').order('starts_at')), [ids.sessionToday, ids.sessionTodayOnline]);
  assert.deepEqual(await q(sessions().gt('duration_minutes', 50).lte('starts_at', '2026-11-12T23:00:00Z').order('starts_at')), [ids.sessionLastWeek, ids.sessionNoShow]);
  assert.deepEqual(await q(sessions().is('paid_on', null).eq('status', 'completed')), []);
  assert.deepEqual(await q(sessions().not('paid_on', 'is', null)), [ids.sessionLastWeek]);
  assert.deepEqual(await q(sessions().in('id', [ids.sessionToday, ids.sessionJohan])), [ids.sessionToday]);
  assert.deepEqual(await q(sessions().match({ client_id: ids.linkLerato, status: 'cancelled' })), [ids.sessionCancelled]);
  assert.deepEqual(await q(sessions().or(`status.eq.no_show,location.ilike.*zoo*`).order('starts_at')), [ids.sessionLastWeek, ids.sessionNoShow, ids.sessionToday]);
  assert.deepEqual(await q(sessions().filter('status', 'eq', 'cancelled')), [ids.sessionCancelled]);
  assert.deepEqual(await q(sessions().order('starts_at', { ascending: false }).range(1, 2)), [ids.sessionTodayOnline, ids.sessionToday]);
  assert.deepEqual(await q(sessions().order('starts_at').limit(1)), [ids.sessionLastWeek]);
  const thursdays = await q(thandi.from('program_slots').select('id').contains('weekdays', [4]));
  assert.equal(thursdays.length, 1);
  assert.deepEqual(thursdays, await q(thandi.from('program_slots').select('id').eq('workout_id', ids.workoutB)));
  assert.deepEqual(await q(thandi.from('clients').select('id').like('first_name', 'Pi%')), [ids.linkPieter]);
});

test('count, head, single and maybe-single answers', async () => {
  const head = await thandi.from('sessions').select('id', { count: 'exact', head: true }).not('price_cents', 'is', null);
  assert.equal(head.error, null);
  assert.equal(head.count, 6);
  assert.equal(head.data, null);
  const one = await thandi.from('profiles').select('id, business_name').eq('id', ids.thandi).single();
  assert.deepEqual(one.data, { id: ids.thandi, business_name: 'Thandi Fitness' });
  const none = await thandi.from('profiles').select('id').eq('id', ids.thabo).neq('id', ids.thabo).maybeSingle();
  assert.equal(none.error, null);
  assert.equal(none.data, null);
  const notOne = await thandi.from('sessions').select('id').single();
  assert.equal(notOne.error?.code, 'PGRST116');
});

test('row security: a trainer sees her own clients only', async () => {
  const { data } = await thandi.from('clients').select('id, trainer_id');
  assert.ok(data.length >= 5);
  assert.ok(data.every((c) => c.trainer_id === ids.thandi));
  const anon = await client().from('clients').select('id');
  assert.deepEqual(anon.data, []);
});

test('insert, update, upsert and delete, with what they return', async () => {
  const ins = await thandi.from('exercises').insert({ name: 'Wall sit', muscle_group: 'legs', equipment: 'none' }).select('id, name, trainer_id').single();
  assert.equal(ins.error, null);
  assert.equal(ins.data.trainer_id, ids.thandi);
  const upd = await thandi.from('exercises').update({ name: 'Wall sit, 60 s' }).eq('id', ins.data.id).select('name');
  assert.deepEqual(upd.data, [{ name: 'Wall sit, 60 s' }]);
  const sipho = client();
  await sipho.auth.signInWithPassword({ email: people.sipho, password: 'password' });
  const first = await sipho.from('body_weights').upsert({ day: '2026-11-16', weight_kg: 77.8 }, { onConflict: 'user_id,day' }).select('weight_kg');
  assert.equal(first.error, null);
  const rows = fake.db.rows('body_weights').filter((w) => w.user_id === ids.sipho && w.day === '2026-11-16');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].weight_kg, 77.8);
  const del = await thandi.from('exercises').delete().eq('id', ins.data.id);
  assert.equal(del.error, null);
  assert.equal(fake.db.rows('exercises').some((e) => e.id === ins.data.id), false);
  const dup = await thandi.from('exercises').insert({ id: ids.exerciseOwn, name: 'Again' });
  assert.equal(dup.error?.code, '23505');
});

test('RPC: a fixture function answers with the function’s keys; an unknown function is PGRST202', async () => {
  const { data, error } = await thandi.rpc('clients_overview_v2', { p_today: '2026-11-16' });
  assert.equal(error, null);
  assert.deepEqual(data.map((r) => r.first_name), ['Lerato', 'Pieter', 'Sipho', 'ليلى']);
  const sipho = data.find((r) => r.client_id === ids.linkSipho);
  assert.equal(sipho.sessions_done, 1);
  assert.equal(sipho.program_name, 'Strong in 4 weeks');
  assert.equal(sipho.health, 'missing');
  const missing = await thandi.rpc('no_such_function');
  assert.equal(missing.error?.code, 'PGRST202');
});

test('RPC: a single text or uuid answer goes out as JSON, as PostgREST writes it, and supabase-js reads it', async () => {
  const code = await thandi.rpc('invite_code', { p_client: ids.linkPieter });
  assert.equal(code.error, null);
  assert.equal(code.data, 'K7QM2XJ9');
  const raw = await fetch(`${url}/rest/v1/rpc/invite_code`, {
    method: 'POST',
    headers: { apikey: FAKE_KEY, authorization: `Bearer ${(await thandi.auth.getSession()).data.session.access_token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_client: ids.linkPieter }),
  });
  assert.match(raw.headers.get('content-type') ?? '', /^application\/json/);
  assert.equal(await raw.text(), '"K7QM2XJ9"');
  // Every base function that answers one text (the terms version) or a computed state (signup_check) does the same.
  for (const [fn, args] of [['current_terms_version', {}], ['signup_check', { p_install: 'e2e', p_hardware: 'e2e' }]]) {
    const { data, error } = await thandi.rpc(fn, args);
    assert.equal(error, null, fn);
    assert.equal(typeof data, 'string', fn);
  }
});

test('storage: public and signed addresses, upload, download, list and remove', async () => {
  const pub = thandi.storage.from('posts').getPublicUrl(`${ids.thandi}/story.png`);
  const res = await fetch(pub.data.publicUrl);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  const signed = await thandi.storage.from('posts').createSignedUrl(`${ids.thandi}/reel.mp4`, 60);
  assert.equal(signed.error, null);
  assert.equal((await fetch(signed.data.signedUrl)).headers.get('content-type'), 'video/webm');
  const many = await thandi.storage.from('posts').createSignedUrls([`${ids.thandi}/reel.mp4`, `${ids.johan}/reel.mp4`], 60);
  assert.equal(many.data.length, 2);
  const up = await thandi.storage.from('avatars').upload(`${ids.thandi}/me.png`, Buffer.from('png'), { contentType: 'image/png', upsert: true });
  assert.equal(up.error, null);
  const down = await thandi.storage.from('avatars').download(`${ids.thandi}/me.png`);
  assert.equal(await down.data.text(), 'png');
  const list = await thandi.storage.from('avatars').list(ids.thandi);
  assert.deepEqual(list.data.map((f) => f.name), ['me.png']);
  assert.equal((await thandi.storage.from('avatars').remove([`${ids.thandi}/me.png`])).error, null);
  assert.deepEqual((await thandi.storage.from('avatars').list(ids.thandi)).data, []);
});

test('functions: a fixture handler answers with the caller; base answers turn-credentials; others are not found', async () => {
  const echo = await thandi.functions.invoke('echo', { body: { call: ids.call } });
  assert.equal(echo.error, null);
  assert.deepEqual(echo.data, { for: ids.thandi, asked: { call: ids.call } });
  const turn = await thandi.functions.invoke('turn-credentials', { body: { call: ids.call } });
  assert.equal(turn.error, null);
  assert.deepEqual(turn.data, { iceServers: [] });
  const none = await thandi.functions.invoke('send-push', { body: {} });
  assert.equal(none.error?.context?.status, 404);
});

test('realtime: a private inbox channel reaches SUBSCRIBED and gets a broadcast', async () => {
  const { data } = await thandi.auth.getSession();
  await thandi.realtime.setAuth(data.session.access_token);
  const got = [];
  const status = await new Promise((resolve) => {
    thandi
      .channel(`inbox:${ids.thandi}`, { config: { private: true } })
      .on('broadcast', { event: 'message' }, (m) => got.push(m.payload))
      .subscribe((s) => {
        if (s !== 'CLOSED') resolve(s);
      });
  });
  assert.equal(status, 'SUBSCRIBED');
  fake.realtime.broadcast(`inbox:${ids.thandi}`, 'message', { chat_id: ids.linkSipho });
  for (let i = 0; i < 50 && !got.length; i += 1) await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(got, [{ chat_id: ids.linkSipho }]);
  // Someone else's inbox is refused.
  const refused = await new Promise((resolve) => {
    thandi.channel(`inbox:${ids.johan}`, { config: { private: true } }).subscribe((s) => {
      if (s !== 'SUBSCRIBED') resolve(s);
    });
  });
  assert.equal(refused, 'CHANNEL_ERROR');
});
