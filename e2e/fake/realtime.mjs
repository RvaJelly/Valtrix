// The Realtime socket of the fake (DESIGN 12.1): Phoenix join, heartbeat, broadcast and presence for the apps'
// private channels (`inbox:<user>`, `chat:<chat>`, `call:<call>`), speaking realtime-js 2.117.3's protocol
// (vsn 2.0.0: JSON arrays [join_ref, ref, topic, event, payload], and binary user broadcasts from the client; vsn
// 1.0.0: JSON objects). It answers `phx_join` with `phx_reply` status `ok` when the token's person may use the
// channel, as the database's `can_use_channel()` decides, answers heartbeats, takes `access_token`, and sends only
// the broadcasts and presence a fixture asks for (`realtime` in a fixture module) or a suite sends with
// `fake.realtime.broadcast()`.
//
// It is transport-free: `connect({ url, send, close })` returns `{ message(data), closed() }`. The fake's HTTP server
// (fake/server.mjs `listen`) and the browser route (Playwright's `routeWebSocket`) both plug in here.
import { chatRole } from './policies.mjs';

function topicMatches(pattern, topic) {
  if (pattern === topic) return true;
  if (pattern.endsWith('*')) return topic.startsWith(pattern.slice(0, -1));
  return false;
}

// Decodes a binary user broadcast from realtime-js (kind 3: userBroadcastPush).
function decodeBinary(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kind = view.getUint8(0);
  if (kind !== 3) return null;
  const lens = [1, 2, 3, 4, 5].map((i) => view.getUint8(i));
  const encoding = view.getUint8(6);
  const dec = new TextDecoder();
  let at = 7;
  const take = (n) => {
    const s = dec.decode(bytes.slice(at, at + n));
    at += n;
    return s;
  };
  const joinRef = take(lens[0]);
  const ref = take(lens[1]);
  const topic = take(lens[2]);
  const userEvent = take(lens[3]);
  const meta = take(lens[4]);
  const rest = bytes.slice(at);
  const payload = encoding === 1 ? JSON.parse(dec.decode(rest) || 'null') : rest;
  return {
    join_ref: joinRef || null,
    ref: ref || null,
    topic,
    event: 'broadcast',
    payload: { type: 'broadcast', event: userEvent, payload, ...(meta ? JSON.parse(meta) : {}) },
  };
}

export function createRealtime(fake) {
  const sockets = new Set();
  const log = [];

  // Who may use a channel (public.can_use_channel, chat_and_calls.sql:530-560): the person's own inbox, a chat
  // they are in, a call they are in.
  function mayUse(topic, uid) {
    if (!uid) return false;
    const [kind, id] = topic.replace(/^realtime:/, '').split(':');
    if (kind === 'inbox') return id === uid;
    if (kind === 'chat') return chatRole(id, { uid, db: fake.db }) !== null;
    if (kind === 'call') {
      return fake.db.rows('calls').some((c) => c.id === id && (c.caller_id === uid || c.callee_id === uid));
    }
    return false;
  }

  function connect({ url, send, close }) {
    const u = new URL(url, 'ws://127.0.0.1');
    const vsn = u.searchParams.get('vsn') ?? '1.0.0';
    const socket = { vsn, channels: new Map(), token: null, closed: false, send, close };
    sockets.add(socket);
    log.push({ type: 'open', url: u.pathname + u.search });

    function out(msg) {
      if (socket.closed) return;
      const text =
        socket.vsn === '2.0.0'
          ? JSON.stringify([msg.join_ref ?? null, msg.ref ?? null, msg.topic, msg.event, msg.payload])
          : JSON.stringify(msg);
      socket.send(text);
    }
    socket.out = out;

    function reply(msg, status, response = {}) {
      out({ join_ref: msg.join_ref, ref: msg.ref, topic: msg.topic, event: 'phx_reply', payload: { status, response } });
    }

    function uidOf(token) {
      return fake.auth.userForToken(token)?.id ?? null;
    }

    function message(data) {
      let msg;
      if (typeof data === 'string') {
        const parsed = JSON.parse(data);
        msg = Array.isArray(parsed)
          ? { join_ref: parsed[0], ref: parsed[1], topic: parsed[2], event: parsed[3], payload: parsed[4] }
          : parsed;
      } else {
        msg = decodeBinary(data);
        if (!msg) return;
      }
      const { topic, event, payload } = msg;
      if (topic === 'phoenix' && event === 'heartbeat') {
        reply(msg, 'ok');
        return;
      }
      const name = topic.replace(/^realtime:/, '');
      if (event === 'phx_join') {
        const config = payload?.config ?? {};
        const token = payload?.access_token ?? socket.token;
        if (token) socket.token = token;
        const uid = uidOf(socket.token);
        const isPrivate = config.private === true;
        if (isPrivate && !mayUse(name, uid)) {
          log.push({ type: 'refused', topic: name, uid });
          reply(msg, 'error', {
            reason: `Unauthorized: You do not have permissions to read from this Channel topic: ${name}`,
          });
          return;
        }
        const changes = (config.postgres_changes ?? []).map((c, i) => ({ ...c, id: 1000 + i }));
        socket.channels.set(topic, { name, joinRef: msg.join_ref, config, uid });
        log.push({ type: 'joined', topic: name, uid });
        reply(msg, 'ok', { postgres_changes: changes });
        if (config.presence?.enabled) {
          out({ join_ref: msg.join_ref, ref: null, topic, event: 'presence_state', payload: {} });
        }
        for (const f of fake.fixtures.realtime) {
          for (const [pattern, spec] of Object.entries(f)) {
            if (!topicMatches(pattern, name)) continue;
            const sends = typeof spec.join === 'function' ? spec.join({ topic: name, uid, now: fake.now }) : [];
            for (const s of sends ?? []) {
              if (s.presence) {
                out({ join_ref: msg.join_ref, ref: null, topic, event: 'presence_state', payload: s.presence });
              } else {
                out({
                  join_ref: msg.join_ref,
                  ref: null,
                  topic,
                  event: 'broadcast',
                  payload: { type: 'broadcast', event: s.event, payload: s.payload },
                });
              }
            }
          }
        }
        return;
      }
      if (event === 'phx_leave') {
        socket.channels.delete(topic);
        log.push({ type: 'left', topic: name });
        reply(msg, 'ok');
        return;
      }
      if (event === 'access_token') {
        socket.token = payload?.access_token ?? socket.token;
        return;
      }
      if (event === 'broadcast') {
        const channel = socket.channels.get(topic);
        log.push({ type: 'broadcast', topic: name, event: payload?.event, payload: payload?.payload });
        if (channel?.config?.broadcast?.ack && msg.ref) reply(msg, 'ok');
        for (const other of sockets) {
          if (other.closed) continue;
          const ch = other.channels.get(topic);
          if (!ch || (other === socket && !channel?.config?.broadcast?.self)) continue;
          other.out({ join_ref: ch.joinRef, ref: null, topic, event: 'broadcast', payload });
        }
        return;
      }
      if (event === 'presence') {
        log.push({ type: 'presence', topic: name, payload });
        if (msg.ref) reply(msg, 'ok');
        return;
      }
      if (msg.ref) reply(msg, 'ok');
    }

    function closed() {
      socket.closed = true;
      sockets.delete(socket);
      log.push({ type: 'close' });
    }

    return { message, closed };
  }

  // Sends a broadcast to every socket that joined `topic` (without the `realtime:` prefix).
  function broadcast(topic, event, payload) {
    let sent = 0;
    for (const s of sockets) {
      const ch = s.channels.get(`realtime:${topic}`);
      if (!ch) continue;
      s.out({
        join_ref: ch.joinRef,
        ref: null,
        topic: `realtime:${topic}`,
        event: 'broadcast',
        payload: { type: 'broadcast', event, payload },
      });
      sent += 1;
    }
    return sent;
  }

  // The topics joined right now, and by whom.
  function joined() {
    const out = [];
    for (const s of sockets) for (const ch of s.channels.values()) out.push({ topic: ch.name, uid: ch.uid });
    return out;
  }

  return { connect, broadcast, joined, log };
}
