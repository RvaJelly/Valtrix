// Phone notifications for Voltrix and Voltrix Coach (see send.ts and the round 4 migration).
//
// The database calls this with its private cron key (pg_net after a change, and a job every
// minute), so the function is deployed without Supabase's login check (verify_jwt = false in
// supabase/config.toml) and checks that key instead. FCM_SERVICE_ACCOUNT is an Edge Function secret
// that Ryan adds in the Supabase dashboard; until then the function sends nothing.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { handle } from './send.ts';

const env = {
  rest: `${Deno.env.get('SUPABASE_URL')!}/rest/v1`,
  key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  serviceAccount: Deno.env.get('FCM_SERVICE_ACCOUNT') ?? null,
};

Deno.serve((req) => handle(req, env));
