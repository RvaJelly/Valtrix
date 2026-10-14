// Phone notifications for Voltrix and Voltrix Coach (see send.ts and the round 4 migration).
//
// The database calls this with its private cron key (pg_net after a change, and a job every
// minute), so the function is deployed without Supabase's login check (verify_jwt = false in
// supabase/config.toml) and checks that key instead. FCM_SERVICE_ACCOUNT (Android, through Firebase)
// and APNS_KEY_P8, APNS_KEY_ID and APNS_TEAM_ID (iPhone, straight to Apple, apns.ts) are Edge Function
// secrets that Ryan adds in the Supabase dashboard; until then the function sends nothing to that kind
// of phone.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { handle } from './send.ts';

const env = {
  rest: `${Deno.env.get('SUPABASE_URL')!}/rest/v1`,
  key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  serviceAccount: Deno.env.get('FCM_SERVICE_ACCOUNT') ?? null,
  apnsKey: Deno.env.get('APNS_KEY_P8') ?? null,
  apnsKeyId: Deno.env.get('APNS_KEY_ID') ?? null,
  apnsTeamId: Deno.env.get('APNS_TEAM_ID') ?? null,
};

Deno.serve((req) => handle(req, env));
