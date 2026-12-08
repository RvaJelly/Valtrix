// Records push_render()'s answers for every case of push-render-scenario.sql in push-render.json, on the
// migrations before Release C's push file (20261203110000_release_c_push_calendar.sql), so the file holds what
// today's SQL sends. docs/worldwide/PLAN.md V1: release-c-push-calendar.sql compares push_render() after that file
// with these rows (`data` byte for byte, the rest of the answer the same, `i18n` added).
//
//   node supabase/tests/golden/push-render.mjs           writes push-render.json
//   node supabase/tests/golden/push-render.mjs --check   exits 1 when a fresh recording differs from the file
//
// Each case is one line: { "case": its name, "result": push_render()'s answer without the outbox id }.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDatabase } from '../run.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'push-render.json');
// The last migration before the push file: the golden rows are today's words, never the new function's.
const BEFORE = '20261203100000';

export async function record() {
  const db = await startDatabase({ until: BEFORE });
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
    return `[\n${rows.join(',\n')}\n]\n`;
  } finally {
    await db.stop();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const text = await record();
  if (process.argv.includes('--check')) {
    const same = readFileSync(OUT, 'utf8') === text;
    console.log(same ? 'push-render.json: the same' : 'push-render.json: differs from a fresh recording');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(OUT, text);
  console.log(`push-render.json: ${text.split('\n').length - 3} cases`);
}
