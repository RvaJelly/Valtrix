// Records push_render()'s answers for every case of push-render-scenario.sql (docs/worldwide/PLAN.md V1).
//
//   node supabase/tests/golden/push-render.mjs           push-render.json: on the migrations before Release C's push
//                                                         file (20261203110000_release_c_push_calendar.sql), so it
//                                                         holds what today's SQL sends; recorded once, before that file
//   node supabase/tests/golden/push-render.mjs --i18n    push-render-i18n.json: on every migration, the same answers
//                                                         with the i18n object that file adds, for send-push's tests
//                                                         (supabase/functions/send-push/localize.test.ts)
//   node supabase/tests/golden/push-render.mjs --check   exits 1 when a fresh recording of either differs from its file
//
// release-c-push-calendar.sql compares push_render() after the push file with both: push-render.json for `data`
// byte for byte and the rest of each answer, push-render-i18n.json for the whole answer, so the answers send-push's
// tests word are the database's own. Each case is one line: { "case": its name, "result": push_render()'s answer
// without the outbox id }.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDatabase } from '../run.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
// The last migration before the push file: the golden rows are today's words, never the new function's.
const BEFORE = '20261203100000';
const FILES = { before: join(HERE, 'push-render.json'), i18n: join(HERE, 'push-render-i18n.json') };

export async function record(which) {
  const db = await startDatabase(which === 'before' ? { until: BEFORE } : {});
  try {
    const input = [
      '\\set ON_ERROR_STOP 1',
      'begin;',
      '\\i supabase/tests/golden/push-render-scenario.sql',
      "select 'case ' || json_build_object('case', c.name, 'result', public.push_render(c.id) - 'id')::text",
      '  from pg_temp.push_case c order by c.ord;',
      'rollback;',
      '',
    ].join('\n');
    const r = await db.psql(input, { args: ['-A', '-t', '-f', '-'] });
    if (r.code !== 0) throw new Error(`the scenario stopped:\n${r.stderr.trim()}`);
    const rows = r.stdout
      .split('\n')
      .filter((l) => l.startsWith('case '))
      .map((l) => JSON.stringify(JSON.parse(l.slice('case '.length))));
    if (rows.length === 0) throw new Error('the scenario made no case');
    if (which === 'i18n' && !rows.some((l) => l.includes('"i18n"'))) {
      throw new Error('push_render() adds no i18n object: is 20261203110000_release_c_push_calendar.sql there?');
    }
    return `[\n${rows.join(',\n')}\n]\n`;
  } finally {
    await db.stop();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  const which = check ? ['before', 'i18n'] : [process.argv.includes('--i18n') ? 'i18n' : 'before'];
  let differ = false;
  for (const w of which) {
    const text = await record(w);
    const name = FILES[w].slice(HERE.length + 1);
    if (check) {
      const same = readFileSync(FILES[w], 'utf8') === text;
      differ ||= !same;
      console.log(same ? `${name}: the same` : `${name}: differs from a fresh recording`);
    } else {
      writeFileSync(FILES[w], text);
      console.log(`${name}: ${text.split('\n').length - 3} cases`);
    }
  }
  process.exit(differ ? 1 : 0);
}
