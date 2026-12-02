// Ready-made fake behaviours for screen states that need the server to answer differently from the fixtures'
// rows: a request that never reaches the server, a database older than the app. A state passes one as `hooks`;
// several combine with `combine()`.
import { RestError } from '../fake/postgrest.mjs';

// Requests whose method and path match are dropped as if the connection had failed.
export function unreachable(match) {
  return { abort: (method, path) => match(method, path) };
}

// The signed-in person's profile can't be loaded (no signal when the app opened): connecting.tsx.
export const profileUnreachable = {
  ...unreachable((method, path) => method === 'GET' && path.startsWith('/rest/v1/profiles')),
  expectConsole: [/Failed to load resource: net::ERR_FAILED/],
};

// A database without some columns yet: selecting any of them answers 42703, as PostgreSQL does.
export function missingColumns(table, columns) {
  return {
    table(req) {
      if (req.table !== table) return;
      const select = req.params.get('select') ?? '';
      const hit = columns.find((c) => new RegExp(`(^|[,(:])${c}([,)]|$)`).test(select.replace(/\s/g, '')));
      if (hit) throw new RestError(400, { code: '42703', message: `column ${table}.${hit} does not exist` });
    },
    expectConsole: [/status of 400/],
  };
}

// A database from before Voltrix Coach's round 3 (no country, currency ... columns on profiles): update-pending.tsx.
export const olderDatabase = missingColumns('profiles', [
  'country',
  'currency',
  'session_price_cents',
  'time_zone',
  'accepting_clients',
  'charge_no_shows',
  'terms_version',
  'terms_accepted_at',
]);

export function combine(...list) {
  const out = { expectConsole: [] };
  for (const h of list) {
    for (const [k, v] of Object.entries(h)) {
      if (k === 'expectConsole') out.expectConsole.push(...v);
      else if (typeof v === 'function' && out[k]) {
        const prev = out[k];
        out[k] = (...args) => prev(...args) || v(...args);
      } else out[k] = v;
    }
  }
  return out;
}
