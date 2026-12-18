/// <reference types="node" />
// The server's stand-in words in chat and calls (design-worldwide 7.8; server-texts.md section 6): src/lib/stand-ins.ts
// recognises the words the database writes where it has no name, in the fields it writes them in, read from the
// migrations themselves; each gives the key of the app's own words; and no sentence of shared/chat.json that is about
// the other person puts a name inside it unless it is a real one, so a stand-in never lands inside a translated
// sentence. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { t } from '@/i18n/runtime';
import { isReelPreview, isSessionStandIn, noNameKey, whoIs, type Who } from '@/lib/stand-ins';

const ROOT = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');
const KEYS = new Set(en.keys as readonly string[]);
// A message by its key and arguments, without isolation marks, for keys read from the catalogue.
const say = t.plain as unknown as (key: string, args?: Record<string, unknown>) => string;

// The body of `create function public.<name>` in a migration, up to its closing `$$;`.
function functionBody(sql: string, name: string): string {
  const start = sql.indexOf(`create function public.${name}(`);
  assert.ok(start >= 0, `public.${name} is in the migration`);
  const open = sql.indexOf('$$', start);
  const close = sql.indexOf('$$;', open + 2);
  return sql.slice(open + 2, close);
}

// The last string of every coalesce(...) in a body: what the database writes when every name before it is empty.
function coalesceDefaults(body: string): string[] {
  const out: string[] = [];
  for (let at = body.indexOf('coalesce('); at >= 0; at = body.indexOf('coalesce(', at + 1)) {
    let depth = 0;
    let end = at + 'coalesce'.length;
    for (; end < body.length; end++) {
      if (body[end] === '(') depth++;
      else if (body[end] === ')' && --depth === 0) break;
    }
    const strings = [...body.slice(at, end + 1).matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
    if (strings.length) out.push(strings[strings.length - 1]);
  }
  return out;
}

const CHATS_SQL = read('supabase/migrations/20261008150000_chat_and_calls.sql');
// The name fields design-worldwide 7.8 names: my_chats.other_name, and call_payload's caller_name and callee_name.
const NAME_FIELDS = {
  my_chats: coalesceDefaults(functionBody(CHATS_SQL, 'my_chats')),
  call_payload: coalesceDefaults(functionBody(CHATS_SQL, 'call_payload')),
};

test('the stand-ins the server writes in the name fields of chats and calls', () => {
  assert.deepEqual([...new Set(NAME_FIELDS.my_chats)].sort(), ['Client', 'Your trainer']);
  // caller_name and callee_name, each with a trainer's and a client's.
  assert.equal(NAME_FIELDS.call_payload.length, 4);
  assert.deepEqual([...new Set(NAME_FIELDS.call_payload)].sort(), ['Client', 'Your trainer']);
  for (const word of [...NAME_FIELDS.my_chats, ...NAME_FIELDS.call_payload]) {
    // The error map knows them too, so a refusal that names one gives its no-name sentence.
    assert.ok(errorMap.standIns.includes(word), `${word} is one of the error map's stand-ins`);
  }
});

test('whoIs: each stand-in, a real name and no name', () => {
  assert.equal(whoIs('Your trainer'), 'trainer');
  assert.equal(whoIs('Client'), 'client');
  assert.equal(whoIs(' Your trainer '), 'trainer');
  for (const none of ['', '   ', null, undefined]) assert.equal(whoIs(none), 'unknown');
  for (const name of ['Thandi Mokoena', 'Clientele Fitness', 'your trainer Sam', 'Trainer', '🎬 Reel']) {
    assert.equal(whoIs(name), 'named', name);
  }
});

test('noNameKey: the app words each stand-in itself, and the keys are in the catalogue', () => {
  const expected: Record<Who, string | null> = {
    trainer: 'shared.chat.person.yourTrainer',
    client: 'shared.chat.person.client',
    named: null,
    unknown: null,
  };
  for (const [who, key] of Object.entries(expected) as [Who, string | null][]) {
    assert.equal(noNameKey(who), key, who);
    if (key) assert.ok(KEYS.has(key), `${key} is a key`);
  }
  // In English the app's words are the server's, so English stays as it was.
  for (const word of new Set([...NAME_FIELDS.my_chats, ...NAME_FIELDS.call_payload])) {
    const key = noNameKey(whoIs(word));
    assert.ok(key, word);
    assert.equal(say(key), word);
  }
});

test('isReelPreview: the text the database writes for a shared reel', () => {
  const sql = read('supabase/migrations/20261008190000_comments_shares_story_likes.sql');
  const written = /new\.body := '((?:[^']|'')*)';/.exec(sql);
  assert.ok(written, 'the trigger that writes the text of a shared reel');
  const body = written[1].replace(/''/g, "'");
  assert.ok(errorMap.standIns.includes(body), 'the error map knows it as a stand-in');
  assert.equal(isReelPreview('text', body), true);
  assert.equal(isReelPreview('image', body), false);
  assert.equal(isReelPreview('call', body), false);
  for (const other of ['Reel', '🎬 Reel!', '', null, undefined]) assert.equal(isReelPreview('text', other), false);
  // The Chats list words it itself, in English as the database wrote it.
  assert.equal(say('shared.chat.preview.reel'), body);
});

test('isSessionStandIn: the name series_clashes writes for a session with no client and no title', () => {
  // The inner coalesce(c.last_name, '') of the client's name gives '', which is no stand-in.
  const written = coalesceDefaults(
    functionBody(read('supabase/migrations/20261011120000_round3.sql'), 'series_clashes'),
  ).filter((word) => word !== '');
  assert.deepEqual(written, ['Session'], 'the clash name is the client, else the title, else the stand-in');
  assert.ok(errorMap.standIns.includes(written[0]), 'the error map knows it as a stand-in');
  assert.equal(isSessionStandIn(written[0]), true);
  assert.equal(isSessionStandIn(' Session '), true);
  for (const name of ['Sipho Ndlovu', 'Session with Sam', 'session plan', 'Busy', '', null, undefined]) {
    assert.equal(isSessionStandIn(name), false, String(name));
  }
});

// Every message of shared/chat.json that selects on who the other person is.
type Entry = { text: string; args?: Record<string, unknown> };
const CATALOGUE = JSON.parse(read('i18n/en/shared/chat.json')) as Record<string, Entry>;
const ABOUT_THEM = Object.entries(CATALOGUE).filter(([, e]) => {
  const who = e.args?.who as { code?: string[] } | undefined;
  return Array.isArray(who?.code);
});

test('sentences about the other person take who, never a stand-in inside them', () => {
  assert.ok(ABOUT_THEM.length >= 9, 'the chat and call sentences about the other person');
  for (const [id, entry] of ABOUT_THEM) {
    const key = `shared.chat.${id}`;
    assert.ok(KEYS.has(key), key);
    assert.deepEqual((entry.args!.who as { code: string[] }).code, ['named', 'trainer', 'client', 'unknown'], key);
    // A real name is said.
    assert.ok(say(key, { who: 'named', name: 'Thandi' }).includes('Thandi'), `${key} says a real name`);
    // With no name, whatever the server wrote in the name field stays out of the sentence.
    for (const who of ['trainer', 'client', 'unknown'] as const) {
      for (const name of ['Your trainer', 'Client', 'NAME-FIELD', '']) {
        const said = say(key, { who, name });
        assert.ok(!said.includes('NAME-FIELD'), `${key} (${who}) leaves the name field out: ${said}`);
        if (name) {
          const at = said.indexOf(name);
          // An English stand-in may start the sentence (the branch's own words, "Your trainer declined."), never
          // sit inside it.
          assert.ok(at <= 0, `${key} (${who}) has no ${name} inside: ${said}`);
        }
      }
    }
    // The no-name branches are their own words: the trainer's and the client's differ from each other.
    assert.notEqual(say(key, { who: 'trainer', name: '' }), say(key, { who: 'client', name: '' }), key);
  }
});

test('a row of the Chats list says a stand-in in its own words, the same English as the server’s', () => {
  const row = (who: Who, name: string, unread: number) =>
    say('shared.chat.list.row', { who, name, preview: 'Say hi', unread });
  assert.equal(row('named', 'Thandi Mokoena', 0), 'Thandi Mokoena. Say hi');
  assert.equal(row('named', 'Thandi Mokoena', 3), 'Thandi Mokoena. Say hi. 3 unread');
  assert.equal(row('trainer', '', 1), 'Your trainer. Say hi. 1 unread');
  assert.equal(row('client', '', 0), 'Client. Say hi');
  assert.equal(row('unknown', '', 2), 'Say hi. 2 unread');
  // Whatever the server wrote in the name field stays out of a stand-in's row.
  assert.equal(row('trainer', 'NAME-FIELD', 0), 'Your trainer. Say hi');
});
